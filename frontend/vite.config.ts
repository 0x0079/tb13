import { defineConfig } from "vite";
import wails from "@wailsio/runtime/plugins/vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";

const bindingsRoot = path.resolve(import.meta.dirname, "bindings");
const hasGeneratedBindings = fs.existsSync(path.join(bindingsRoot, "github.com"));

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react({ include: /src\/3d\/.*\.(t|j)sx?$/ }),
    ...(hasGeneratedBindings ? [wails("./bindings")] : []),
  ],
});
