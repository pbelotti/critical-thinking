import { defineConfig } from "vite";

export default defineConfig({
  root: "web",
  build: { outDir: "../dist/web", emptyOutDir: true, target: "es2020" },
  server: { port: 5173, proxy: { "/api": "http://localhost:3000" } },
});
