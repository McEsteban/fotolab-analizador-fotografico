"""
Motor de análisis de FotoLab: calidad técnica de una fotografía y sus metadatos.

Todo se calcula en memoria con Pillow y NumPy; la imagen nunca se guarda en disco.
"""
from __future__ import annotations

import io
from dataclasses import dataclass

import numpy as np
from PIL import ExifTags, Image, ImageOps

# Protección contra "bombas de descompresión" (imágenes diminutas en bytes que ocupan gigas al abrirse)
Image.MAX_IMAGE_PIXELS = 60_000_000
LADO_ANALISIS = 1024          # se reduce a este tamaño para que las medidas no dependan de la resolución
FORMATOS = {"JPEG", "PNG", "WEBP"}


class ImagenInvalida(ValueError):
    """El archivo no es una imagen admitida."""


# ---------------------------------------------------------------- carga
def abrir(datos: bytes) -> Image.Image:
    try:
        img = Image.open(io.BytesIO(datos))
        img.load()
    except Image.DecompressionBombError as e:
        raise ImagenInvalida("La imagen es demasiado grande (más de 60 megapíxeles).") from e
    except Exception as e:  # Pillow lanza distintos errores según el formato roto
        raise ImagenInvalida("El archivo no es una imagen válida.") from e
    if img.format not in FORMATOS:
        raise ImagenInvalida(f"Formato no admitido ({img.format}). Use JPG, PNG o WEBP.")
    return img


def _rgb_reducida(img: Image.Image) -> np.ndarray:
    """Imagen orientada correctamente, en RGB y con su lado mayor en LADO_ANALISIS px, como float32."""
    img = ImageOps.exif_transpose(img)
    if img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info):
        fondo = Image.new("RGB", img.size, (255, 255, 255))   # la transparencia se evalúa sobre blanco
        fondo.paste(img.convert("RGBA"), mask=img.convert("RGBA").split()[-1])
        img = fondo
    img = img.convert("RGB")
    img.thumbnail((LADO_ANALISIS, LADO_ANALISIS), Image.Resampling.LANCZOS)
    return np.asarray(img, dtype=np.float32)


def _luminancia(rgb: np.ndarray) -> np.ndarray:
    return rgb[..., 0] * 0.2126 + rgb[..., 1] * 0.7152 + rgb[..., 2] * 0.0722


def _entre(x: float, lo: float = 0, hi: float = 100) -> float:
    return float(max(lo, min(hi, x)))


# ---------------------------------------------------------------- métricas
@dataclass
class Metrica:
    puntaje: float     # 0–100
    veredicto: str
    consejo: str
    valor: float       # medida cruda, para quien quiera el detalle

    def dict(self):
        return {"puntaje": round(self.puntaje), "veredicto": self.veredicto, "consejo": self.consejo,
                "valor": round(self.valor, 2)}


def nitidez(lum: np.ndarray) -> Metrica:
    """Varianza del Laplaciano: los bordes definidos producen cambios bruscos entre píxeles vecinos."""
    c = lum[1:-1, 1:-1]
    lap = lum[:-2, 1:-1] + lum[2:, 1:-1] + lum[1:-1, :-2] + lum[1:-1, 2:] - 4 * c
    var = float(lap.var())
    puntaje = _entre((np.log10(var + 1) - 1.0) / 2.0 * 100)      # var≈10 → 0 · var≈1000 → 100
    if puntaje < 35:
        return Metrica(puntaje, "Desenfocada o movida",
                       "Apoye el teléfono o use más luz para una velocidad de obturación más rápida, y toque la pantalla para enfocar.", var)
    if puntaje < 60:
        return Metrica(puntaje, "Nitidez aceptable",
                       "Para más detalle, sostenga la cámara con firmeza y enfoque en el sujeto principal.", var)
    return Metrica(puntaje, "Nítida", "Los bordes están bien definidos.", var)


def exposicion(lum: np.ndarray) -> tuple[Metrica, dict]:
    media = float(lum.mean())
    quemadas = float((lum >= 250).mean() * 100)
    empastadas = float((lum <= 5).mean() * 100)
    puntaje = _entre(100 - abs(media - 125) * 0.9 - quemadas * 2.5 - empastadas * 2)
    if media < 70:
        m = Metrica(puntaje, "Subexpuesta (oscura)",
                    "Busque más luz o suba la exposición; evite tener una ventana o lámpara detrás del sujeto.", media)
    elif media > 185:
        m = Metrica(puntaje, "Sobreexpuesta (muy clara)",
                    "Baje la exposición tocando la zona más clara de la pantalla antes de disparar.", media)
    elif quemadas > 5:
        m = Metrica(puntaje, "Luces quemadas",
                    f"El {quemadas:.0f} % de la imagen es blanco puro y perdió detalle. Baje un poco la exposición.", media)
    elif empastadas > 10:
        m = Metrica(puntaje, "Sombras sin detalle",
                    f"El {empastadas:.0f} % de la imagen es negro puro. Ilumine las sombras o active el modo HDR.", media)
    else:
        m = Metrica(puntaje, "Exposición correcta", "La luz está bien distribuida.", media)
    histograma = np.histogram(lum, bins=32, range=(0, 256))[0]
    detalle = {"brillo_medio": round(media, 1), "luces_quemadas_pct": round(quemadas, 1),
               "sombras_empastadas_pct": round(empastadas, 1),
               "histograma": (histograma / max(histograma.max(), 1)).round(4).tolist()}
    return m, detalle


def contraste(lum: np.ndarray) -> Metrica:
    desv = float(lum.std())
    puntaje = _entre((desv - 20) / 40 * 100)                      # desv 20 → 0 · desv 60 → 100
    if desv < 30:
        return Metrica(puntaje, "Contraste bajo (imagen plana)",
                       "Busque luz lateral o un fondo que se diferencie del sujeto.", desv)
    if desv > 85:
        return Metrica(_entre(100 - (desv - 85) * 2), "Contraste muy alto",
                       "La luz es muy dura; pruebe a la sombra o con luz difusa.", desv)
    return Metrica(puntaje, "Buen contraste", "Hay buena separación entre zonas claras y oscuras.", desv)


def color(rgb: np.ndarray) -> dict:
    r, g, b = (float(rgb[..., i].mean()) for i in range(3))
    maximo, minimo = rgb.max(axis=2), rgb.min(axis=2)
    saturacion = float(np.where(maximo > 0, (maximo - minimo) / np.maximum(maximo, 1), 0).mean() * 100)
    if saturacion < 6:
        tono, consejo = "Blanco y negro / neutro", "Imagen prácticamente sin color."
    elif r - b > 22:
        tono, consejo = "Dominante cálida (amarilla o rojiza)", "Típica de luz de bombillo o atardecer. Ajuste el balance de blancos si no fue intencional."
    elif b - r > 22:
        tono, consejo = "Dominante fría (azulada)", "Típica de sombra o pantallas. Ajuste el balance de blancos si no fue intencional."
    elif g - (r + b) / 2 > 15:
        tono, consejo = "Dominante verdosa", "Común con luz fluorescente. Corrija el tinte en la edición."
    else:
        tono, consejo = "Balance neutro", "Los colores se ven naturales."
    return {"promedio_rgb": [round(r), round(g), round(b)], "saturacion_pct": round(saturacion, 1),
            "tono": tono, "consejo": consejo}


def paleta(rgb: np.ndarray, k: int = 6, muestras: int = 6000, semilla: int = 0) -> list[dict]:
    """Colores dominantes por k-means (k-means++ para elegir los centros iniciales)."""
    px = rgb.reshape(-1, 3)
    rng = np.random.default_rng(semilla)
    if len(px) > muestras:
        px = px[rng.choice(len(px), muestras, replace=False)]
    k = min(k, len(np.unique(px, axis=0)))
    centros = [px[rng.integers(len(px))]]
    for _ in range(1, k):
        d = np.min(((px[:, None, :] - np.array(centros)[None]) ** 2).sum(-1), axis=1)
        centros.append(px[rng.choice(len(px), p=d / d.sum())] if d.sum() > 0 else px[rng.integers(len(px))])
    centros = np.array(centros)
    for _ in range(15):
        etiquetas = ((px[:, None, :] - centros[None]) ** 2).sum(-1).argmin(1)
        nuevos = np.array([px[etiquetas == i].mean(0) if np.any(etiquetas == i) else centros[i] for i in range(k)])
        if np.allclose(nuevos, centros, atol=0.5):
            break
        centros = nuevos
    conteo = np.bincount(etiquetas, minlength=k) / len(px)
    orden = np.argsort(-conteo)
    return [{"hex": "#{:02X}{:02X}{:02X}".format(*np.clip(centros[i], 0, 255).round().astype(int)),
             "porcentaje": round(float(conteo[i] * 100), 1)} for i in orden if conteo[i] > 0]


# ---------------------------------------------------------------- metadatos
TAGS = {v: k for k, v in ExifTags.TAGS.items()}


def _num(v):
    if isinstance(v, tuple) and len(v) == 2:       # algunas cámaras/editores guardan fracciones como (numerador, denominador)
        return v[0] / v[1] if v[1] else None
    try:
        return float(v)
    except (TypeError, ValueError, ZeroDivisionError):
        return None


def _gps_a_decimal(valores, ref) -> float | None:
    try:
        g, m, s = (float(x) for x in valores)
    except (TypeError, ValueError, ZeroDivisionError):
        return None
    dec = g + m / 60 + s / 3600
    return round(-dec if ref in ("S", "W") else dec, 6)


def metadatos(img: Image.Image) -> dict:
    exif = img.getexif()
    sub = exif.get_ifd(0x8769)         # Exif IFD: datos de la toma
    gps = exif.get_ifd(0x8825)         # GPS IFD
    t = lambda nombre: sub.get(TAGS[nombre], exif.get(TAGS[nombre]))  # noqa: E731

    exposicion_s = _num(t("ExposureTime"))
    camara = " ".join(str(x).strip("\x00 ") for x in (exif.get(TAGS["Make"]), exif.get(TAGS["Model"])) if x)
    datos = {
        "camara": camara or None,
        "lente": (str(t("LensModel")).strip("\x00 ") or None) if t("LensModel") else None,
        "fecha": str(t("DateTimeOriginal") or exif.get(TAGS["DateTime"]) or "").strip("\x00 ") or None,
        "iso": int(_num(t("ISOSpeedRatings"))) if _num(t("ISOSpeedRatings")) else None,
        "apertura": f"f/{_num(t('FNumber')):.1f}" if _num(t("FNumber")) else None,
        "velocidad": (f"1/{round(1 / exposicion_s)} s" if exposicion_s and exposicion_s < 1 else
                      f"{exposicion_s:g} s" if exposicion_s else None),
        "focal": f"{_num(t('FocalLength')):.0f} mm" if _num(t("FocalLength")) else None,
        "software": str(exif.get(TAGS["Software"])).strip("\x00 ") if exif.get(TAGS["Software"]) else None,
    }
    lat = _gps_a_decimal(gps.get(2), gps.get(1)) if gps.get(2) else None
    lon = _gps_a_decimal(gps.get(4), gps.get(3)) if gps.get(4) else None
    ubicacion = {"latitud": lat, "longitud": lon} if lat is not None and lon is not None else None
    campos = sum(1 for v in datos.values() if v) + (1 if ubicacion else 0)
    return {"datos": datos, "ubicacion": ubicacion, "tiene_metadatos": bool(len(exif) or img.info.get("exif")),
            "campos_encontrados": campos}


# ---------------------------------------------------------------- resultado completo
def analizar(datos: bytes) -> dict:
    img = abrir(datos)
    rgb = _rgb_reducida(img)
    lum = _luminancia(rgb)
    n = nitidez(lum)
    e, detalle_e = exposicion(lum)
    c = contraste(lum)
    global_ = round(n.puntaje * 0.45 + e.puntaje * 0.35 + c.puntaje * 0.20)
    ancho, alto = ImageOps.exif_transpose(img).size
    return {
        "archivo": {"formato": img.format, "ancho": ancho, "alto": alto,
                    "megapixeles": round(ancho * alto / 1e6, 1), "bytes": len(datos)},
        "puntaje_global": global_,
        "calificacion": ("Excelente" if global_ >= 80 else "Buena" if global_ >= 60 else
                         "Mejorable" if global_ >= 40 else "Deficiente"),
        "nitidez": n.dict(),
        "exposicion": {**e.dict(), **detalle_e},
        "contraste": c.dict(),
        "color": color(rgb),
        "paleta": paleta(rgb),
        "metadatos": metadatos(img),
    }


def limpiar(datos: bytes) -> tuple[bytes, str]:
    """Devuelve la imagen sin ningún metadato (EXIF, GPS, XMP, textos), con la orientación ya aplicada."""
    img = ImageOps.exif_transpose(abrir(datos))
    formato = abrir(datos).format
    if img.mode not in ("RGB", "RGBA", "L"):
        img = img.convert("RGBA" if "A" in img.getbands() or "transparency" in img.info else "RGB")
    if formato == "JPEG" and img.mode == "RGBA":
        img = img.convert("RGB")
    limpia = Image.frombytes(img.mode, img.size, img.tobytes())   # imagen nueva: solo píxeles, sin info
    salida = io.BytesIO()
    opciones = {"JPEG": {"quality": 95, "subsampling": 0}, "WEBP": {"quality": 95}, "PNG": {"optimize": True}}
    limpia.save(salida, format=formato, **opciones[formato])
    return salida.getvalue(), formato
