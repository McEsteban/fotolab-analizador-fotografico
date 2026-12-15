// Dos modos:
//  - Con API (normal): en desarrollo Vite redirige /api a FastAPI; en producción se define VITE_API_URL.
//  - Navegador (VITE_MODO=navegador, la demo de GitHub Pages): el análisis corre en el navegador con Pyodide.
export const MODO_NAVEGADOR = import.meta.env.VITE_MODO === "navegador";
const BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

async function enviar(ruta, archivo) {
  const form = new FormData();
  form.append("imagen", archivo, archivo.name || "foto.jpg");
  let r;
  try {
    r = await fetch(`${BASE}${ruta}`, { method: "POST", body: form });
  } catch {
    throw new Error("No hay conexión con el servidor de análisis. ¿Está encendida la API?");
  }
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    throw new Error(typeof e.detail === "string" ? e.detail : `Error ${r.status} del servidor`);
  }
  return r;
}

export async function analizarFoto(archivo) {
  if (MODO_NAVEGADOR) return (await import("./motorNavegador.js")).analizarEnNavegador(archivo);
  return (await enviar("/api/analizar", archivo)).json();
}

function nombreLimpio(archivo, ext) {
  const base = (archivo.name || "foto").replace(/\.[^.]+$/, "").replace(/[^\p{L}\p{N}_-]/gu, "").slice(0, 60) || "foto";
  return `${base}_sin_metadatos.${ext}`;
}

export async function descargarSinMetadatos(archivo) {
  let blob, nombre;
  if (MODO_NAVEGADOR) {
    const r = await (await import("./motorNavegador.js")).limpiarEnNavegador(archivo);
    blob = r.blob; nombre = nombreLimpio(archivo, r.ext);
  } else {
    const r = await enviar("/api/limpiar", archivo);
    nombre = /filename="([^"]+)"/.exec(r.headers.get("Content-Disposition") || "")?.[1] || "foto_sin_metadatos.jpg";
    blob = await r.blob();
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: nombre });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
