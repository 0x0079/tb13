import { useEffect, useRef } from "react";
import * as THREE from "three";
import { SceneCanvas } from "./SceneCanvas";
import { LayerPanel } from "./panels/LayerPanel";
import { SettingsPanel } from "./panels/SettingsPanel";
import { ExportPanel } from "./panels/ExportPanel";
import { useStudio } from "./store";
import { pixelsToLayers } from "./pixels-to-paths";

export interface MedalStudioProps {
  pixels: Uint8ClampedArray;
  width: number;
  height: number;
  /** Editor's default palette — kept for parity with future palette-driven features. */
  palette?: string[];
  onClose: () => void;
}

export function MedalStudio({ pixels, width, height, onClose }: MedalStudioProps) {
  const init = useStudio((s) => s.init);
  const layerCount = useStudio((s) => s.layers.length);
  const groupRef = useRef<THREE.Group | null>(null);

  useEffect(() => {
    const inputs = pixelsToLayers(pixels, width, height, { scale: 0.1 });
    init(inputs);
  }, [pixels, width, height, init]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="medal-modal" role="dialog" aria-label="Medal Studio">
      <div className="medal-modal-bar">
        <span className="medal-title">MEDAL STUDIO</span>
        <span className="medal-meta">
          {layerCount} colour layer{layerCount === 1 ? "" : "s"} · {width}×{height}px
        </span>
        <button className="medal-close" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>

      <div className="medal-body">
        <div className="medal-canvas">
          <SceneCanvas rootRef={groupRef} />
          <div className="medal-hint">Drag to orbit · Scroll to zoom · Cmd/Ctrl+click rows to multi-select</div>
        </div>

        <aside className="medal-side">
          <div className="medal-section">
            <div className="medal-section-title">Layers</div>
            <LayerPanel />
          </div>
          <SettingsPanel />
          <ExportPanel groupRef={groupRef} />
        </aside>
      </div>
    </div>
  );
}
