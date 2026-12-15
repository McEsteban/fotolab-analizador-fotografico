import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// En desarrollo, /api se redirige a la API de FastAPI (puerto 8000).
// VITE_BASE: ruta donde se publica el sitio (en GitHub Pages, /fotolab-analizador-fotografico/).
export default defineConfig({
  base: process.env.VITE_BASE || "/",
  plugins: [react()],
  server: {
    proxy: { "/api": "http://localhost:8000" },
    fs: { allow: [".."] },   // el modo navegador importa ../backend/analisis.py
  },
});
