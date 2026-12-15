import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In development, /api is proxied to the FastAPI API (port 8000).
// VITE_BASE: path where the site is served (on GitHub Pages, /fotolab-analizador-fotografico/).
export default defineConfig({
  base: process.env.VITE_BASE || "/",
  plugins: [react()],
  server: {
    proxy: { "/api": "http://localhost:8000" },
    fs: { allow: [".."] },   // browser mode imports ../backend/analisis.py
  },
});
