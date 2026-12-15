// Browser mode (GitHub Pages demo): runs the SAME engine from backend/analisis.py inside the browser
// with Pyodide (Python compiled to WebAssembly) + NumPy + Pillow. The photo never leaves the user's device.
import codigoAnalisis from "../../backend/analisis.py?raw";

const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.27.2/full/";
let motor = null;

function cargarScript(src) {
  return new Promise((ok, falla) => {
    const s = Object.assign(document.createElement("script"), { src, onload: ok, onerror: () => falla(new Error("Could not download the analysis engine. Check your connection.")) });
    document.head.appendChild(s);
  });
}

function iniciar() {
  motor ??= (async () => {
    if (!window.loadPyodide) await cargarScript(`${PYODIDE}pyodide.js`);
    const py = await window.loadPyodide({ indexURL: PYODIDE });
    await py.loadPackage(["numpy", "pillow"]);
    py.FS.writeFile("/home/pyodide/analisis.py", codigoAnalisis);
    py.runPython(`
import json, sys
sys.path.insert(0, "/home/pyodide")
from analisis import ImagenInvalida, analizar, limpiar

def _ejecutar(funcion, datos):
    try:
        return json.dumps({"ok": funcion(bytes(datos))}, default=str)
    except ImagenInvalida as e:
        return json.dumps({"error": str(e)})

def analizar_js(datos):
    return _ejecutar(analizar, datos)

def limpiar_js(datos):
    try:
        limpia, formato = limpiar(bytes(datos))
    except ImagenInvalida as e:
        return None, str(e)
    return limpia, formato
`);
    return py;
  })().catch((e) => { motor = null; throw e; });
  return motor;
}

export const motorListo = () => motor !== null;

export async function analizarEnNavegador(archivo) {
  const py = await iniciar();
  const datos = new Uint8Array(await archivo.arrayBuffer());
  const r = JSON.parse(py.globals.get("analizar_js")(datos));
  if (r.error) throw new Error(r.error);
  return r.ok;
}

export async function limpiarEnNavegador(archivo) {
  const py = await iniciar();
  const datos = new Uint8Array(await archivo.arrayBuffer());
  const res = py.globals.get("limpiar_js")(datos);
  const [limpia, formato] = res.toJs();
  res.destroy?.();
  if (limpia === null || limpia === undefined) throw new Error(formato);
  const bytes = limpia.toJs ? limpia.toJs() : limpia;
  const ext = { JPEG: "jpg", PNG: "png", WEBP: "webp" }[formato];
  return { blob: new Blob([bytes], { type: `image/${ext === "jpg" ? "jpeg" : ext}` }), ext };
}
