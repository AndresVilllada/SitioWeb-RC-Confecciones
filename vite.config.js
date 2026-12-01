import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" hace que la carpeta dist funcione en cualquier hosting o subcarpeta
export default defineConfig({
  plugins: [react()],
  base: "./",
  // Con "npm run dev" (página) y "npm run api:dev" (servidor) corriendo a la vez, las llamadas a /api
  // que hace la página se reenvían al servidor local.
  server: { proxy: { "/api": "http://localhost:8788" } },
});
