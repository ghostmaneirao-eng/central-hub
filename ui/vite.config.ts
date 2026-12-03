import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Porta 1430 fixa: o devUrl do Tauri aponta para ela (E31).
export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: { port: 1430, strictPort: true },
  build: { outDir: "dist", target: "es2022", emptyOutDir: true },
});
