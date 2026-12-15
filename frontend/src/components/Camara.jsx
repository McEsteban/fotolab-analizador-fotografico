import { useEffect, useRef, useState } from "react";
import { Aperture, SwitchCamera, Loader2 } from "lucide-react";

export default function Camara({ onCapturar, onError }) {
  const video = useRef(null);
  const flujo = useRef(null);
  const [frontal, setFrontal] = useState(false);
  const [lista, setLista] = useState(false);

  useEffect(() => {
    let cancelado = false;
    setLista(false);
    if (!navigator.mediaDevices?.getUserMedia) {
      onError("Este navegador no permite usar la cámara. Suba una foto en su lugar.");
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: frontal ? "user" : "environment", width: { ideal: 1920 } }, audio: false })
      .then((s) => {
        if (cancelado) return s.getTracks().forEach((t) => t.stop());
        flujo.current = s;
        video.current.srcObject = s;
        onError(null);
      })
      .catch(() => onError("No se pudo abrir la cámara. Revise el permiso del navegador (y que la página use https o localhost)."));
    return () => { cancelado = true; flujo.current?.getTracks().forEach((t) => t.stop()); };
  }, [frontal, onError]);

  const capturar = () => {
    const v = video.current;
    const lienzo = Object.assign(document.createElement("canvas"), { width: v.videoWidth, height: v.videoHeight });
    lienzo.getContext("2d").drawImage(v, 0, 0);
    lienzo.toBlob((b) => b && onCapturar(new File([b], `captura_${Date.now()}.jpg`, { type: "image/jpeg" })), "image/jpeg", 0.95);
  };

  return (
    <div className="rounded-2xl overflow-hidden border border-slate-800 bg-black relative">
      <video ref={video} autoPlay playsInline muted onLoadedMetadata={() => setLista(true)}
        className={`w-full aspect-video object-cover ${frontal ? "-scale-x-100" : ""}`} />
      {!lista && <div className="absolute inset-0 flex items-center justify-center text-slate-400"><Loader2 className="animate-spin" /></div>}
      <div className="absolute bottom-0 inset-x-0 p-4 flex justify-center items-center gap-6 bg-gradient-to-t from-black/80">
        <button onClick={() => setFrontal((f) => !f)} aria-label="Cambiar de cámara" className="p-3 rounded-full bg-white/10 hover:bg-white/20">
          <SwitchCamera size={22} />
        </button>
        <button onClick={capturar} disabled={!lista} aria-label="Tomar foto"
          className="w-16 h-16 rounded-full bg-white text-slate-900 flex items-center justify-center ring-4 ring-white/30 disabled:opacity-40">
          <Aperture size={30} />
        </button>
        <span className="w-12" />
      </div>
      <p className="text-xs text-slate-400 bg-slate-900 px-4 py-2">Las capturas desde el navegador no traen metadatos; para revisar la privacidad, suba la foto original.</p>
    </div>
  );
}
