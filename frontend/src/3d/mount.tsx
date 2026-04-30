import { createRoot, type Root } from "react-dom/client";
import { MedalStudio } from "./MedalStudio";

interface MountOpts {
  pixels: Uint8ClampedArray;
  width: number;
  height: number;
  palette: string[];
}

let activeRoot: Root | null = null;
let activeContainer: HTMLDivElement | null = null;

export function mountMedalStudio(opts: MountOpts) {
  if (activeRoot) {
    unmountMedalStudio();
  }

  const container = document.createElement("div");
  container.id = "medal-studio-root";
  document.body.appendChild(container);
  activeContainer = container;

  const root = createRoot(container);
  activeRoot = root;

  // Take a defensive copy of the pixel buffer so future drawing on the
  // main editor doesn't mutate what the studio is rendering.
  const snapshot = new Uint8ClampedArray(opts.pixels);

  root.render(
    <MedalStudio
      pixels={snapshot}
      width={opts.width}
      height={opts.height}
      palette={opts.palette}
      onClose={unmountMedalStudio}
    />
  );
}

export function unmountMedalStudio() {
  if (activeRoot) {
    activeRoot.unmount();
    activeRoot = null;
  }
  if (activeContainer) {
    activeContainer.remove();
    activeContainer = null;
  }
}
