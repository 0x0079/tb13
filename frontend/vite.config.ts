import { defineConfig } from "vite";
import wails from "@wailsio/runtime/plugins/vite";
import fs from "node:fs";
import path from "node:path";

const bindingsRoot = path.resolve(import.meta.dirname, "bindings");
const hasGeneratedBindings = fs.existsSync(path.join(bindingsRoot, "github.com"));

// https://vitejs.dev/config/
export default defineConfig({
  plugins: hasGeneratedBindings ? [wails("./bindings")] : [],
});
