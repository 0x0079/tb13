import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { STLExporter } from "three/examples/jsm/exporters/STLExporter.js";
import { Call } from "@wailsio/runtime";

async function saveBinary(name: string, data: Uint8Array): Promise<boolean> {
  try {
    const result = (await Call.ByName(
      "main.TB13Service.SaveBinaryFileDialog",
      name,
      Array.from(data)
    )) as string | null;
    return Boolean(result);
  } catch (err) {
    console.warn("backend save unavailable, using browser download", err);
    const blob = new Blob([data], { type: "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
    return true;
  }
}

export async function exportGLB(group: THREE.Group, filename = "medal.glb") {
  const exporter = new GLTFExporter();
  const arrayBuffer: ArrayBuffer = await new Promise((resolve, reject) => {
    exporter.parse(
      group,
      (result) => {
        if (result instanceof ArrayBuffer) resolve(result);
        else reject(new Error("GLTFExporter returned JSON; expected binary"));
      },
      (err) => reject(err),
      { binary: true }
    );
  });
  return saveBinary(filename, new Uint8Array(arrayBuffer));
}

export async function exportSTL(group: THREE.Group, filename = "medal.stl") {
  const exporter = new STLExporter();
  // Binary STL is more compact and printer-friendly.
  const data = exporter.parse(group, { binary: true }) as DataView;
  const bytes = new Uint8Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
  return saveBinary(filename, bytes);
}
