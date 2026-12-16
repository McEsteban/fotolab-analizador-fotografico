import { useEffect, useState } from "react";
import { Camera, ImageUp, Loader2, RotateCcw, ScanSearch, AlertTriangle, Sparkles } from "lucide-react";
import Subida from "./components/Subida.jsx";
import Camara from "./components/Camara.jsx";
import Resultados from "./components/Resultados.jsx";
import { analizarFoto, MODO_NAVEGADOR } from "./api.js";

const RECURSO = (nombre) => `${import.meta.env.BASE_URL}${nombre}`;

export default function App() {
  const [modo, setModo] = useState("subir");
  const [archivo, setArchivo] = useState(null);
  const [vista, setVista] = useState(null);       // local URL for the preview
  const [resultado, setResultado] = useState(null);
  const [analizando, setAnalizando] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => () => vista && URL.revokeObjectURL(vista), [vista]);

  // Sample photo (synthetic landscape with a fictitious GPS location). With ?sample (or ?ejemplo) in the URL it is analyzed automatically.
  async function probarEjemplo(analizarYa = false) {
    setError(null);
    try {
      const b = await (await fetch(RECURSO("sample.jpg"))).blob();
      const f = new File([b], "sample.jpg", { type: "image/jpeg" });
      elegir(f);
      if (analizarYa) await analizar(f);
    } catch { setError("Could not load the sample photo."); }
  }
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("sample") || new URLSearchParams(window.location.search).has("ejemplo")) probarEjemplo(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const elegir = (f) => {
    setArchivo(f); setResultado(null); setError(null);
    setVista(URL.createObjectURL(f));
  };
  const reiniciar = () => { setArchivo(null); setVista(null); setResultado(null); setError(null); };

  async function analizar(f = archivo) {
    setAnalizando(true); setError(null);
    try { setResultado(await analizarFoto(f)); }
    catch (e) { setError(e.message); }
    finally { setAnalizando(false); }
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_#1e1b4b_0%,_#020617_60%)]">
      <header className="max-w-6xl mx-auto px-5 pt-8 pb-6 flex items-center gap-3">
        <img src={RECURSO("icono.svg")} alt="" className="w-11 h-11" />
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">
            Foto<span className="bg-gradient-to-r from-violet-400 to-cyan-400 bg-clip-text text-transparent">Lab</span>
          </h1>
          <p className="text-sm text-slate-400">Photo quality analyzer</p>
        </div>
      </header>
      {MODO_NAVEGADOR && (
        <div className="max-w-6xl mx-auto px-5 -mt-2 mb-4">
          <p className="text-xs sm:text-sm text-cyan-200/90 bg-cyan-500/10 border border-cyan-400/20 rounded-xl px-4 py-2.5">
            Live demo: the analysis runs <b>inside your browser</b> (the same Python engine, via Pyodide). The photo is never uploaded to any server.
          </p>
        </div>
      )}

      <main className="max-w-6xl mx-auto px-5 pb-16">
        {!archivo && (
          <section className="max-w-2xl mx-auto">
            <h2 className="text-3xl sm:text-4xl font-extrabold text-center leading-tight">
              How good is your photo <span className="text-cyan-400">and what does it reveal about you?</span>
            </h2>
            <p className="text-center text-slate-400 mt-3 mb-8">
              Measures sharpness, exposure, contrast and color, extracts its palette and uncovers the hidden data
              (such as the GPS location) that travels with it. Nothing is stored.
            </p>
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-900 rounded-xl border border-slate-800 mb-4" role="tablist">
              {[["subir", "Upload photo", ImageUp], ["camara", "Use camera", Camera]].map(([v, t, Icono]) => (
                <button key={v} role="tab" aria-selected={modo === v} onClick={() => setModo(v)}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-lg font-semibold transition
                    ${modo === v ? "bg-violet-600 text-white shadow" : "text-slate-400 hover:text-slate-200"}`}>
                  <Icono size={18} /> {t}
                </button>
              ))}
            </div>
            {modo === "subir" ? <Subida onElegir={elegir} onError={setError} /> : <Camara onCapturar={elegir} onError={setError} />}
            <button onClick={() => probarEjemplo(true)}
              className="mt-4 mx-auto flex items-center gap-2 text-sm font-semibold text-cyan-300 hover:text-cyan-200">
              <Sparkles size={16} /> Don't have a photo at hand? Try a sample one
            </button>
            {error && <Aviso>{error}</Aviso>}
          </section>
        )}

        {archivo && (
          <div className="grid lg:grid-cols-[380px_1fr] gap-6 items-start">
            <aside className="tarjeta lg:sticky lg:top-6">
              <img src={vista} alt="Selected photo" className="w-full max-h-[420px] object-contain rounded-xl bg-black" />
              <p className="text-sm text-slate-400 mt-3 truncate">{archivo.name}</p>
              {!resultado && (
                <button onClick={() => analizar()} disabled={analizando}
                  className="mt-4 w-full flex items-center justify-center gap-2 py-3 rounded-xl font-bold bg-gradient-to-r from-violet-600 to-cyan-600 hover:brightness-110 disabled:opacity-60">
                  {analizando ? <><Loader2 className="animate-spin" size={20} /> Analyzing…</> : <><ScanSearch size={20} /> Analyze photo</>}
                </button>
              )}
              {analizando && MODO_NAVEGADOR && (
                <p className="mt-2 text-xs text-slate-400 text-center">The first time, the analysis engine is downloaded (Python in the browser, a few seconds).</p>
              )}
              <button onClick={reiniciar} className="mt-2 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800">
                <RotateCcw size={16} /> Choose another photo
              </button>
              {error && <Aviso>{error}</Aviso>}
            </aside>
            {resultado
              ? <Resultados r={resultado} archivo={archivo} />
              : <div className="hidden lg:flex tarjeta min-h-[300px] items-center justify-center text-slate-500">
                  Press "Analyze photo" to see the results.
                </div>}
          </div>
        )}
      </main>

      <footer className="text-center text-xs text-slate-600 pb-6">
        FotoLab · Photos are processed in memory and never stored.
      </footer>
    </div>
  );
}

function Aviso({ children }) {
  return (
    <div role="alert" className="mt-4 flex gap-2 items-start rounded-xl border border-rose-900 bg-rose-950/60 text-rose-200 px-4 py-3 text-sm">
      <AlertTriangle size={18} className="shrink-0 mt-0.5" /> {children}
    </div>
  );
}
