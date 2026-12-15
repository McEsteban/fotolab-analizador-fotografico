import { useRef, useState } from "react";
import { ImageUp } from "lucide-react";

const TIPOS = ["image/jpeg", "image/png", "image/webp"];
const MAX_MB = 15;

export default function Subida({ onElegir, onError }) {
  const input = useRef(null);
  const [encima, setEncima] = useState(false);

  const validar = (f) => {
    if (!f) return;
    if (!TIPOS.includes(f.type)) return onError("Formato no admitido. Use JPG, PNG o WEBP.");
    if (f.size > MAX_MB * 1024 * 1024) return onError(`La imagen supera el máximo de ${MAX_MB} MB.`);
    onError(null);
    onElegir(f);
  };

  return (
    <div
      role="button" tabIndex={0} aria-label="Elegir una foto"
      onClick={() => input.current?.click()}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setEncima(true); }}
      onDragLeave={() => setEncima(false)}
      onDrop={(e) => { e.preventDefault(); setEncima(false); validar(e.dataTransfer.files?.[0]); }}
      className={`cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition
        ${encima ? "border-cyan-400 bg-cyan-400/10" : "border-slate-700 bg-slate-900/60 hover:border-violet-500"}`}>
      <ImageUp className="mx-auto text-violet-400" size={44} />
      <p className="mt-3 font-semibold text-lg">Arrastre una foto aquí o haga clic para buscarla</p>
      <p className="text-sm text-slate-400 mt-1">JPG, PNG o WEBP · hasta {MAX_MB} MB · use la foto original para ver sus metadatos</p>
      <input ref={input} type="file" accept={TIPOS.join(",")} className="hidden"
        onChange={(e) => { validar(e.target.files?.[0]); e.target.value = ""; }} />
    </div>
  );
}
