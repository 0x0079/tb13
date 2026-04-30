import { ANIMATIONS, type AnimationId } from "../animations";
import { useStudio } from "../store";
import type { CameraPreset } from "../types";

const ENV_PRESETS = ["studio", "city", "sunset", "warehouse", "dawn", "night", "park"] as const;
const CAMERA_OPTIONS: { id: CameraPreset; label: string }[] = [
  { id: "iso", label: "Iso" },
  { id: "front", label: "Front" },
  { id: "free", label: "Free" },
];

export function SettingsPanel() {
  const animation = useStudio((s) => s.animation);
  const speed = useStudio((s) => s.animSpeed);
  const setAnimation = useStudio((s) => s.setAnimation);
  const setSpeed = useStudio((s) => s.setAnimSpeed);
  const bg = useStudio((s) => s.background);
  const setBg = useStudio((s) => s.setBackground);
  const transparent = useStudio((s) => s.transparentBg);
  const setTransparent = useStudio((s) => s.setTransparentBg);
  const cam = useStudio((s) => s.cameraPreset);
  const setCam = useStudio((s) => s.setCameraPreset);
  const env = useStudio((s) => s.envPreset);
  const setEnv = useStudio((s) => s.setEnvPreset);

  return (
    <div className="medal-section">
      <div className="medal-section-title">Animation</div>
      <div className="medal-row">
        <select value={animation} onChange={(e) => setAnimation(e.target.value as AnimationId)}>
          {ANIMATIONS.map((a) => (
            <option key={a.id} value={a.id}>
              {a.label}
            </option>
          ))}
        </select>
      </div>
      <div className="medal-row">
        <label className="medal-label">Speed</label>
        <input
          type="range"
          min={0}
          max={3}
          step={0.05}
          value={speed}
          onChange={(e) => setSpeed(parseFloat(e.target.value))}
        />
        <span className="medal-value">{speed.toFixed(2)}</span>
      </div>

      <div className="medal-section-title">Scene</div>
      <div className="medal-row">
        <label className="medal-label">Camera</label>
        <div className="medal-pills">
          {CAMERA_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              className={`medal-pill ${cam === opt.id ? "is-active" : ""}`}
              onClick={() => setCam(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
      <div className="medal-row">
        <label className="medal-label">Env</label>
        <select value={env} onChange={(e) => setEnv(e.target.value)}>
          {ENV_PRESETS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>
      <div className="medal-row">
        <label className="medal-label">Background</label>
        <input type="color" value={bg} onChange={(e) => setBg(e.target.value)} disabled={transparent} />
        <label className="medal-checkbox">
          <input
            type="checkbox"
            checked={transparent}
            onChange={(e) => setTransparent(e.target.checked)}
          />
          Transparent
        </label>
      </div>
    </div>
  );
}
