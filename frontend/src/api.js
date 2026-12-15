// En desarrollo Vite redirige /api a FastAPI. En producción se define VITE_API_URL (por ejemplo https://api.midominio.com).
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

export const analizarFoto = async (archivo) => (await enviar("/api/analizar", archivo)).json();

export async function descargarSinMetadatos(archivo) {
  const r = await enviar("/api/limpiar", archivo);
  const nombre = /filename="([^"]+)"/.exec(r.headers.get("Content-Disposition") || "")?.[1] || "foto_sin_metadatos.jpg";
  const url = URL.createObjectURL(await r.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: nombre });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
