import { useState } from "react";
import * as THREE from "three";
import { exportGLB, exportSTL } from "../exporters";

interface Props {
  groupRef: React.MutableRefObject<THREE.Group | null>;
}

export function ExportPanel({ groupRef }: Props) {
  const [name, setName] = useState("medal");
  const [busy, setBusy] = useState<"glb" | "stl" | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const run = async (kind: "glb" | "stl") => {
    if (!groupRef.current) {
      setStatus("Scene not ready");
      return;
    }
    setBusy(kind);
    setStatus(null);
    try {
      const ok =
        kind === "glb"
          ? await exportGLB(groupRef.current, `${name || "medal"}.glb`)
          : await exportSTL(groupRef.current, `${name || "medal"}.stl`);
      setStatus(ok ? `Saved ${name}.${kind}` : "Cancelled");
    } catch (err) {
      console.error(err);
      setStatus(`Failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="medal-section">
      <div className="medal-section-title">Export</div>
      <div className="medal-row">
        <label className="medal-label">Name</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="medal"
        />
      </div>
      <div className="medal-row medal-export-row">
        <button className="medal-cta" disabled={busy !== null} onClick={() => run("glb")}>
          {busy === "glb" ? "Exporting..." : "Export GLB"}
        </button>
        <button className="medal-cta" disabled={busy !== null} onClick={() => run("stl")}>
          {busy === "stl" ? "Exporting..." : "Export STL"}
        </button>
      </div>
      {status && <div className="medal-status">{status}</div>}
    </div>
  );
}
