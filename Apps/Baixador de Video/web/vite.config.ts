import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./": o pywebview serve a pasta dist como arquivos locais
export default defineConfig({
  base: "./",
  plugins: [react()],
  server: { port: 1440, strictPort: true },
  build: { target: "es2022", sourcemap: false, assetsInlineLimit: 0 },
});
