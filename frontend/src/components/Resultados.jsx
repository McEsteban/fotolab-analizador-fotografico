import { useState } from "react";
import { Focus, Sun, Contrast, Palette, MapPin, ShieldCheck, Download, Copy, Check, Loader2, Camera } from "lucide-react";
import { descargarSinMetadatos } from "../api.js";

const tono = (p) => (p >= 70 ? "#22c55e" : p >= 45 ? "#eab308" : "#ef4444");

export default function Resultados({ r, archivo }) {
  return (
    <div className="space-y-6">
      <Resumen r={r} />
      <div className="grid sm:grid-cols-2 gap-6">
        <Metrica icono={Focus} titulo="Nitidez" m={r.nitidez} />
        <Metrica icono={Contrast} titulo="Contraste" m={r.contraste} />
      </div>
      <Exposicion e={r.exposicion} />
      <div className="grid sm:grid-cols-2 gap-6">
        <Color c={r.color} />
        <Paleta colores={r.paleta} />
      </div>
      <Privacidad m={r.metadatos} archivo={archivo} />
    </div>
  );
}

function Anillo({ valor, tam = 120 }) {
  const radio = tam / 2 - 10, perimetro = 2 * Math.PI * radio;
  return (
    <svg width={tam} height={tam} className="-rotate-90" aria-label={`${valor} de 100`}>
      <circle cx={tam / 2} cy={tam / 2} r={radio} stroke="#1e293b" strokeWidth="10" fill="none" />
      <circle cx={tam / 2} cy={tam / 2} r={radio} stroke={tono(valor)} strokeWidth="10" fill="none" strokeLinecap="round"
        strokeDasharray={perimetro} strokeDashoffset={perimetro * (1 - valor / 100)} className="transition-all duration-700" />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" className="rotate-90 origin-center fill-white font-extrabold" fontSize={tam / 4}>
        {valor}
      </text>
    </svg>
  );
}

function Resumen({ r }) {
  const a = r.archivo;
  return (
    <section className="tarjeta flex flex-col sm:flex-row items-center gap-6">
      <Anillo valor={r.puntaje_global} />
      <div className="flex-1 text-center sm:text-left">
        <p className="text-sm uppercase tracking-wider text-slate-400">Calidad técnica</p>
        <h2 className="text-3xl font-extrabold" style={{ color: tono(r.puntaje_global) }}>{r.calificacion}</h2>
        <p className="text-slate-400 mt-1 text-sm">
          {a.formato} · {a.ancho} × {a.alto} px · {a.megapixeles} MP · {(a.bytes / 1024 / 1024).toFixed(2)} MB
        </p>
        <p className="text-xs text-slate-500 mt-2">Puntaje = 45 % nitidez + 35 % exposición + 20 % contraste.</p>
      </div>
    </section>
  );
}

function Barra({ valor }) {
  return (
    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${valor}%`, background: tono(valor) }} />
    </div>
  );
}

function Metrica({ icono: Icono, titulo, m }) {
  return (
    <section className="tarjeta">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold flex items-center gap-2"><Icono size={18} className="text-violet-400" /> {titulo}</h3>
        <span className="font-extrabold text-lg" style={{ color: tono(m.puntaje) }}>{m.puntaje}</span>
      </div>
      <Barra valor={m.puntaje} />
      <p className="font-semibold mt-3">{m.veredicto}</p>
      <p className="text-sm text-slate-400 mt-1">{m.consejo}</p>
    </section>
  );
}

function Exposicion({ e }) {
  const max = Math.max(...e.histograma, 0.0001);
  return (
    <section className="tarjeta">
      <div className="flex items-center justify-between mb-1">
        <h3 className="font-bold flex items-center gap-2"><Sun size={18} className="text-violet-400" /> Exposición</h3>
        <span className="font-extrabold text-lg" style={{ color: tono(e.puntaje) }}>{e.puntaje}</span>
      </div>
      <p className="font-semibold">{e.veredicto}</p>
      <p className="text-sm text-slate-400">{e.consejo}</p>
      <div className="mt-4 flex items-end gap-[2px] h-28" aria-label="Histograma de luminancia">
        {e.histograma.map((v, i) => (
          <div key={i} className="flex-1 rounded-t" title={`Tonos ${i * 8}–${i * 8 + 7}`}
            style={{ height: `${Math.max(2, (v / max) * 100)}%`, background: `hsl(${250 - i * 3} 80% ${25 + i * 1.6}%)` }} />
        ))}
      </div>
      <div className="flex justify-between text-xs text-slate-500 mt-1"><span>Sombras</span><span>Medios tonos</span><span>Luces</span></div>
      <div className="grid grid-cols-3 gap-3 mt-4 text-center">
        <Dato etiqueta="Brillo medio" valor={`${e.brillo_medio} / 255`} />
        <Dato etiqueta="Luces quemadas" valor={`${e.luces_quemadas_pct} %`} />
        <Dato etiqueta="Sombras sin detalle" valor={`${e.sombras_empastadas_pct} %`} />
      </div>
    </section>
  );
}

const Dato = ({ etiqueta, valor }) => (
  <div className="bg-slate-800/60 rounded-xl py-2">
    <div className="text-xs text-slate-400">{etiqueta}</div>
    <div className="font-bold">{valor}</div>
  </div>
);

function Color({ c }) {
  const [r, g, b] = c.promedio_rgb;
  return (
    <section className="tarjeta">
      <h3 className="font-bold flex items-center gap-2 mb-3"><Palette size={18} className="text-violet-400" /> Color</h3>
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl border border-white/10" style={{ background: `rgb(${r},${g},${b})` }} title="Color promedio" />
        <div>
          <p className="font-semibold">{c.tono}</p>
          <p className="text-sm text-slate-400">Saturación media: {c.saturacion_pct} %</p>
        </div>
      </div>
      <p className="text-sm text-slate-400 mt-3">{c.consejo}</p>
    </section>
  );
}

function Paleta({ colores }) {
  const [copiado, setCopiado] = useState(null);
  const copiar = async (hex) => {
    try { await navigator.clipboard.writeText(hex); setCopiado(hex); setTimeout(() => setCopiado(null), 1200); } catch { /* sin portapapeles */ }
  };
  return (
    <section className="tarjeta">
      <h3 className="font-bold mb-3">Paleta dominante</h3>
      <div className="flex h-10 rounded-xl overflow-hidden mb-3">
        {colores.map((c) => <div key={c.hex} style={{ background: c.hex, width: `${c.porcentaje}%` }} />)}
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-1">
        {colores.map((c) => (
          <button key={c.hex} onClick={() => copiar(c.hex)} className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-800 text-left">
            <span className="w-6 h-6 rounded-md border border-white/10 shrink-0" style={{ background: c.hex }} />
            <span className="font-mono text-sm">{c.hex}</span>
            <span className="text-xs text-slate-500 ml-auto whitespace-nowrap">{c.porcentaje} %</span>
            {copiado === c.hex ? <Check size={14} className="text-green-400" /> : <Copy size={14} className="text-slate-500" />}
          </button>
        ))}
      </div>
    </section>
  );
}

// "2026:06:21 17:45:10" (formato EXIF) → "21/06/2026 17:45"
const fechaLegible = (f) => {
  const m = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2})/.exec(f || "");
  return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}` : f;
};

const NOMBRES = { camara: "Cámara", lente: "Lente", fecha: "Fecha de la toma", iso: "ISO", apertura: "Apertura",
  velocidad: "Velocidad", focal: "Distancia focal", software: "Software" };

function Privacidad({ m, archivo }) {
  const [bajando, setBajando] = useState(false);
  const [error, setError] = useState(null);
  const filas = Object.entries(m.datos).filter(([, v]) => v);
  const bajar = async () => {
    setBajando(true); setError(null);
    try { await descargarSinMetadatos(archivo); } catch (e) { setError(e.message); } finally { setBajando(false); }
  };
  return (
    <section className={`tarjeta ${m.ubicacion ? "border-amber-700/70" : ""}`}>
      <h3 className="font-bold flex items-center gap-2 mb-3">
        {m.ubicacion ? <MapPin size={18} className="text-amber-400" /> : <ShieldCheck size={18} className="text-green-400" />}
        Privacidad y metadatos
      </h3>
      {m.ubicacion ? (
        <div className="rounded-xl bg-amber-950/50 border border-amber-800 p-4 mb-4">
          <p className="font-semibold text-amber-200">Esta foto revela dónde fue tomada</p>
          <p className="text-sm text-amber-100/80 mt-1">
            Coordenadas {m.ubicacion.latitud}, {m.ubicacion.longitud}. Cualquiera que reciba el archivo original puede verlas.{" "}
            <a className="underline" target="_blank" rel="noreferrer"
              href={`https://www.openstreetmap.org/?mlat=${m.ubicacion.latitud}&mlon=${m.ubicacion.longitud}#map=15/${m.ubicacion.latitud}/${m.ubicacion.longitud}`}>
              Ver en el mapa
            </a>
          </p>
        </div>
      ) : (
        <p className="text-sm text-slate-400 mb-4">
          {m.tiene_metadatos ? "La foto no incluye ubicación GPS." : "La foto no contiene metadatos."}
        </p>
      )}
      {filas.length > 0 && (
        <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm mb-4">
          {filas.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 border-b border-slate-800 pb-1">
              <dt className="text-slate-400 flex items-center gap-1">{k === "camara" && <Camera size={13} />}{NOMBRES[k]}</dt>
              <dd className="font-medium text-right truncate">{k === "fecha" ? fechaLegible(v) : v}</dd>
            </div>
          ))}
        </dl>
      )}
      <button onClick={bajar} disabled={bajando}
        className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-semibold bg-slate-100 text-slate-900 hover:bg-white disabled:opacity-60">
        {bajando ? <Loader2 className="animate-spin" size={18} /> : <Download size={18} />} Descargar sin metadatos
      </button>
      {error && <p className="text-sm text-rose-300 mt-2">{error}</p>}
    </section>
  );
}
