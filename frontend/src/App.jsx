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
  const [vista, setVista] = useState(null);       // URL local para previsualizar
  const [resultado, setResultado] = useState(null);
  const [analizando, setAnalizando] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => () => vista && URL.revokeObjectURL(vista), [vista]);

  // Foto de ejemplo (paisaje sintético con una ubicación GPS ficticia). Con ?ejemplo en la dirección se analiza sola.
  async function probarEjemplo(analizarYa = false) {
    setError(null);
    try {
      const b = await (await fetch(RECURSO("ejemplo.jpg"))).blob();
      const f = new File([b], "ejemplo.jpg", { type: "image/jpeg" });
      elegir(f);
      if (analizarYa) await analizar(f);
    } catch { setError("No se pudo cargar la foto de ejemplo."); }
  }
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("ejemplo")) probarEjemplo(true);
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
          <p className="text-sm text-slate-400">Analizador de calidad fotográfica</p>
        </div>
      </header>
      {MODO_NAVEGADOR && (
        <div className="max-w-6xl mx-auto px-5 -mt-2 mb-4">
          <p className="text-xs sm:text-sm text-cyan-200/90 bg-cyan-500/10 border border-cyan-400/20 rounded-xl px-4 py-2.5">
            Demo en línea: el análisis corre <b>dentro de su navegador</b> (el mismo motor en Python, con Pyodide). La foto no se sube a ningún servidor.
          </p>
        </div>
      )}

      <main className="max-w-6xl mx-auto px-5 pb-16">
        {!archivo && (
          <section className="max-w-2xl mx-auto">
            <h2 className="text-3xl sm:text-4xl font-extrabold text-center leading-tight">
              ¿Qué tan buena es tu foto <span className="text-cyan-400">y qué revela de ti?</span>
            </h2>
            <p className="text-center text-slate-400 mt-3 mb-8">
              Mide la nitidez, la exposición, el contraste y el color, extrae su paleta y descubre los datos ocultos
              (como la ubicación GPS) que viajan con ella. Nada se guarda.
            </p>
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-900 rounded-xl border border-slate-800 mb-4" role="tablist">
              {[["subir", "Subir foto", ImageUp], ["camara", "Usar cámara", Camera]].map(([v, t, Icono]) => (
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
              <Sparkles size={16} /> ¿No tiene una foto a mano? Pruebe con una de ejemplo
            </button>
            {error && <Aviso>{error}</Aviso>}
          </section>
        )}

        {archivo && (
          <div className="grid lg:grid-cols-[380px_1fr] gap-6 items-start">
            <aside className="tarjeta lg:sticky lg:top-6">
              <img src={vista} alt="Foto elegida" className="w-full max-h-[420px] object-contain rounded-xl bg-black" />
              <p className="text-sm text-slate-400 mt-3 truncate">{archivo.name}</p>
              {!resultado && (
                <button onClick={() => analizar()} disabled={analizando}
                  className="mt-4 w-full flex items-center justify-center gap-2 py-3 rounded-xl font-bold bg-gradient-to-r from-violet-600 to-cyan-600 hover:brightness-110 disabled:opacity-60">
                  {analizando ? <><Loader2 className="animate-spin" size={20} /> Analizando…</> : <><ScanSearch size={20} /> Analizar foto</>}
                </button>
              )}
              {analizando && MODO_NAVEGADOR && (
                <p className="mt-2 text-xs text-slate-400 text-center">La primera vez se descarga el motor de análisis (Python en el navegador, unos segundos).</p>
              )}
              <button onClick={reiniciar} className="mt-2 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800">
                <RotateCcw size={16} /> Elegir otra foto
              </button>
              {error && <Aviso>{error}</Aviso>}
            </aside>
            {resultado
              ? <Resultados r={resultado} archivo={archivo} />
              : <div className="hidden lg:flex tarjeta min-h-[300px] items-center justify-center text-slate-500">
                  Presione «Analizar foto» para ver los resultados.
                </div>}
          </div>
        )}
      </main>

      <footer className="text-center text-xs text-slate-600 pb-6">
        FotoLab · Las fotos se procesan en memoria y no se almacenan.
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
