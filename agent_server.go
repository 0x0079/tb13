package main

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"sync"
	"time"

	"github.com/wailsapp/wails/v3/pkg/application"
)

const agentPort = 3777

type AgentServer struct {
	win *application.WebviewWindow

	mu              sync.Mutex
	pendingRequests map[string]chan agentResponse
}

type agentRequest struct {
	ID      string          `json:"id"`
	Command string          `json:"command"`
	Args    json.RawMessage `json:"args"`
}

type agentResponse struct {
	ID      string `json:"id"`
	Success bool   `json:"success"`
	Result  string `json:"result"`
	Error   string `json:"error,omitempty"`
}

func NewAgentServer() *AgentServer {
	return &AgentServer{
		pendingRequests: make(map[string]chan agentResponse),
	}
}

func (s *AgentServer) SetWindow(win *application.WebviewWindow) {
	s.win = win
}

func (s *AgentServer) emitEvent(name string, data ...any) bool {
	if s.win == nil {
		return false
	}
	// EmitEvent may silently fail if the webview isn't ready yet,
	// but it won't panic — it returns false.
	return s.win.EmitEvent(name, data...)
}

// HandleFrontendResponse is called from the TB13Service when the frontend
// sends back a result for an agent command.
func (s *AgentServer) HandleFrontendResponse(resp agentResponse) {
	s.mu.Lock()
	ch, ok := s.pendingRequests[resp.ID]
	if ok {
		delete(s.pendingRequests, resp.ID)
	}
	s.mu.Unlock()

	if ok {
		ch <- resp
	}
}

func (s *AgentServer) Start() {
	mux := http.NewServeMux()

	mux.HandleFunc("/screenshot", s.handleScreenshot)
	mux.HandleFunc("/command", s.handleCommand)
	mux.HandleFunc("/status", s.handleStatus)
	mux.HandleFunc("/animation", s.handleAnimation)

	addr := fmt.Sprintf("127.0.0.1:%d", agentPort)
	server := &http.Server{
		Addr:         addr,
		Handler:      mux,
		ReadTimeout:  5 * time.Second,
		WriteTimeout: 30 * time.Second,
	}

	log.Printf("[Agent] HTTP API listening on http://%s", addr)
	go func() {
		if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Printf("[Agent] server error: %v", err)
		}
	}()
}

// POST /command
// Body: {"id": "optional-unique-id", "command": "resizeTo", "args": [64, 64]}
// The command is forwarded to the frontend via Wails event "agent:command".
// The response is collected via "agent:response" event from the frontend.
func (s *AgentServer) handleCommand(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "use POST", http.StatusMethodNotAllowed)
		return
	}

	var req agentRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid JSON: "+err.Error(), http.StatusBadRequest)
		return
	}
	if req.ID == "" {
		req.ID = fmt.Sprintf("cmd-%d", time.Now().UnixNano())
	}

	// Register a pending response channel
	ch := make(chan agentResponse, 1)
	s.mu.Lock()
	s.pendingRequests[req.ID] = ch
	s.mu.Unlock()

	// Emit the command to the frontend.
	// EmitEvent serializes to JSON internally, so we must pass args as
	// raw values (not json.RawMessage which would get double-encoded).
	eventData := map[string]interface{}{
		"id":      req.ID,
		"command": req.Command,
	}
	if len(req.Args) > 0 {
		var parsedArgs []interface{}
		if err := json.Unmarshal(req.Args, &parsedArgs); err == nil {
			eventData["args"] = parsedArgs
		}
	}
	if !s.emitEvent("agent:command", eventData) && s.win == nil {
		s.mu.Lock()
		delete(s.pendingRequests, req.ID)
		s.mu.Unlock()
		http.Error(w, "window not ready", http.StatusServiceUnavailable)
		return
	}

	// Wait for the frontend to respond (with timeout)
	select {
	case resp := <-ch:
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(resp)
	case <-time.After(15 * time.Second):
		s.mu.Lock()
		delete(s.pendingRequests, req.ID)
		s.mu.Unlock()
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusGatewayTimeout)
		json.NewEncoder(w).Encode(agentResponse{
			ID:      req.ID,
			Success: false,
			Error:   "timeout waiting for frontend response",
		})
	}
}

// POST /screenshot
// Returns a PNG screenshot of the canvas plus the current editor state as JSON.
// The frontend listens for "agent:screenshot-request" and responds with a PNG.
func (s *AgentServer) handleScreenshot(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost && r.Method != http.MethodGet {
		http.Error(w, "use GET or POST", http.StatusMethodNotAllowed)
		return
	}

	reqID := fmt.Sprintf("snap-%d", time.Now().UnixNano())

	ch := make(chan agentResponse, 1)
	s.mu.Lock()
	s.pendingRequests[reqID] = ch
	s.mu.Unlock()

	s.emitEvent("agent:screenshot-request", map[string]string{"id": reqID})

	select {
	case resp := <-ch:
		w.Header().Set("Content-Type", resp.Result)
		if resp.Result == "application/json" {
			w.Write([]byte(resp.Error))
			return
		}
		w.Header().Set("Content-Type", "image/png")
		w.Header().Set("X-Frame-Count", resp.Error)
		w.Write([]byte(resp.Result))
	case <-time.After(10 * time.Second):
		s.mu.Lock()
		delete(s.pendingRequests, reqID)
		s.mu.Unlock()
		http.Error(w, "timeout", http.StatusGatewayTimeout)
	}
}

// POST /animation
// Body: the JSON structure defined in doc/use.md (palette, frames, fps, loop).
// Parses the animation in Go, emits "agent:load-animation" to the frontend,
// then waits for the frontend to confirm loading.
func (s *AgentServer) handleAnimation(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "use POST", http.StatusMethodNotAllowed)
		return
	}

	var payload AnimationPayload
	if err := json.NewDecoder(r.Body).Decode(&payload); err != nil {
		http.Error(w, "invalid JSON: "+err.Error(), http.StatusBadRequest)
		return
	}

	meta, framesJSON, err := ParseAnimation(&payload)
	if err != nil {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(agentResponse{
			ID:      "anim-" + fmt.Sprintf("%d", time.Now().UnixNano()),
			Success: false,
			Error:   err.Error(),
		})
		return
	}

	reqID := fmt.Sprintf("anim-%d", time.Now().UnixNano())

	ch := make(chan agentResponse, 1)
	s.mu.Lock()
	s.pendingRequests[reqID] = ch
	s.mu.Unlock()

	eventData := map[string]interface{}{
		"id":      reqID,
		"width":   meta.Width,
		"height":  meta.Height,
		"fps":     meta.FPS,
		"loop":    meta.Loop,
		"palette": meta.Palette,
		"frames":  json.RawMessage(framesJSON),
	}
	if !s.emitEvent("agent:load-animation", eventData) && s.win == nil {
		s.mu.Lock()
		delete(s.pendingRequests, reqID)
		s.mu.Unlock()
		http.Error(w, "window not ready", http.StatusServiceUnavailable)
		return
	}

	select {
	case resp := <-ch:
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(resp)
	case <-time.After(30 * time.Second):
		s.mu.Lock()
		delete(s.pendingRequests, reqID)
		s.mu.Unlock()
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusGatewayTimeout)
		json.NewEncoder(w).Encode(agentResponse{
			ID:      reqID,
			Success: false,
			Error:   "timeout waiting for frontend to load animation",
		})
	}
}

// GET /status
func (s *AgentServer) handleStatus(w http.ResponseWriter, r *http.Request) {
	reqID := fmt.Sprintf("status-%d", time.Now().UnixNano())

	ch := make(chan agentResponse, 1)
	s.mu.Lock()
	s.pendingRequests[reqID] = ch
	s.mu.Unlock()

	if !s.emitEvent("agent:status-request", map[string]string{"id": reqID}) && s.win == nil {
		s.mu.Lock()
		delete(s.pendingRequests, reqID)
		s.mu.Unlock()
		http.Error(w, "window not ready", http.StatusServiceUnavailable)
		return
	}

	select {
	case resp := <-ch:
		w.Header().Set("Content-Type", "application/json")
		w.Write([]byte(resp.Result))
	case <-time.After(5 * time.Second):
		s.mu.Lock()
		delete(s.pendingRequests, reqID)
		s.mu.Unlock()
		http.Error(w, "timeout", http.StatusGatewayTimeout)
	}
}
