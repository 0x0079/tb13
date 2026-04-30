import { MATERIAL_PRESETS, type MaterialId } from "../materials";
import { useStudio } from "../store";

export function LayerPanel() {
  const layers = useStudio((s) => s.layers);
  const selected = useStudio((s) => s.selectedIds);
  const select = useStudio((s) => s.selectLayer);
  const patch = useStudio((s) => s.patchLayer);
  const patchSelected = useStudio((s) => s.patchSelected);

  if (layers.length === 0) {
    return <div className="medal-empty">No colours detected. Draw something first.</div>;
  }

  return (
    <div className="layer-list">
      {layers.map((layer) => {
        const isSelected = selected.has(layer.id);
        return (
          <div
            key={layer.id}
            className={`layer-row ${isSelected ? "is-selected" : ""}`}
            onClick={(e) => select(layer.id, e.metaKey || e.ctrlKey)}
          >
            <div className="layer-header">
              <span className="layer-swatch" style={{ background: layer.colorOverride ?? layer.hex }} />
              <span className="layer-hex">{layer.colorOverride ?? layer.hex}</span>
              <span className="layer-pixels">{layer.pixelCount}px</span>
              <button
                className={`layer-toggle ${layer.visible ? "is-on" : ""}`}
                onClick={(e) => {
                  e.stopPropagation();
                  patch(layer.id, { visible: !layer.visible });
                }}
                title="Toggle visibility"
              >
                {layer.visible ? "ON" : "OFF"}
              </button>
            </div>

            <Slider
              label="Thickness"
              value={layer.thickness}
              min={0.05}
              max={3}
              step={0.05}
              onChange={(v) => patch(layer.id, { thickness: v })}
            />
            <Slider
              label="Bevel"
              value={layer.bevelSize}
              min={0}
              max={0.3}
              step={0.01}
              onChange={(v) => patch(layer.id, { bevelSize: v })}
            />
            <Slider
              label="Z-Offset"
              value={layer.zOffset}
              min={-1}
              max={1}
              step={0.01}
              onChange={(v) => patch(layer.id, { zOffset: v })}
            />

            <div className="layer-row-line">
              <label className="medal-label">Material</label>
              <select
                value={layer.materialId}
                onChange={(e) => patch(layer.id, { materialId: e.target.value as MaterialId })}
              >
                {MATERIAL_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="layer-row-line">
              <label className="medal-label">Color</label>
              <input
                type="color"
                value={layer.colorOverride ?? layer.hex}
                onChange={(e) => patch(layer.id, { colorOverride: e.target.value })}
              />
              {layer.colorOverride && (
                <button
                  className="medal-mini"
                  onClick={(e) => {
                    e.stopPropagation();
                    patch(layer.id, { colorOverride: null });
                  }}
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        );
      })}

      {selected.size > 1 && (
        <div className="multi-edit">
          <span>{selected.size} selected — batch edit:</span>
          <button className="medal-mini" onClick={() => patchSelected({ thickness: 0.5 })}>
            Thickness 0.5
          </button>
          <button className="medal-mini" onClick={() => patchSelected({ materialId: "polishedGold" })}>
            All Gold
          </button>
        </div>
      )}
    </div>
  );
}

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}

function Slider({ label, value, min, max, step, onChange }: SliderProps) {
  return (
    <div className="layer-row-line">
      <label className="medal-label">{label}</label>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
      <span className="medal-value">{value.toFixed(2)}</span>
    </div>
  );
}
