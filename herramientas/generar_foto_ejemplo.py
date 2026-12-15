"""Dibuja la foto de ejemplo de FotoLab (un paisaje sintético) con metadatos ficticios, incluida una ubicación GPS,
para mostrar la alerta de privacidad. Uso: python herramientas/generar_foto_ejemplo.py"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from PIL.TiffImagePlugin import IFDRational

W, H = 1600, 1067
y = np.linspace(0, 1, H)[:, None]
cielo = np.dstack([255 - 120 * y + 0 * np.arange(W), 170 - 60 * y + 0 * np.arange(W), 90 + 120 * y + 0 * np.arange(W)])
img = Image.fromarray(np.clip(cielo, 0, 255).astype(np.uint8))
d = ImageDraw.Draw(img)
d.ellipse((1080, 300, 1300, 520), fill=(255, 214, 140))                                     # sol
for i, (alto, color) in enumerate([(560, (88, 70, 120)), (650, (60, 50, 95)), (760, (34, 32, 64))]):
    pts = [(x, alto + 90 * np.sin(x / (170 + 60 * i) + i * 1.7) + 40 * np.sin(x / 53 + i)) for x in range(0, W + 20, 20)]
    d.polygon(pts + [(W, H), (0, H)], fill=color)                                          # montañas
img = img.filter(ImageFilter.GaussianBlur(0.6))
d = ImageDraw.Draw(img)
for x in range(60, W, 140):                                                                  # árboles nítidos en primer plano
    base = 960 + (x * 37) % 60
    d.polygon([(x, base - 150 - (x % 70)), (x - 38, base), (x + 38, base)], fill=(12, 30, 30))
    d.rectangle((x - 5, base, x + 5, base + 25), fill=(20, 15, 12))

grano = np.random.default_rng(7).normal(0, 7, (H, W, 1))                                      # grano de sensor
img = Image.fromarray(np.clip(np.asarray(img, dtype=np.float32) + grano, 0, 255).astype(np.uint8))

exif = Image.Exif()
exif[0x010F], exif[0x0110], exif[0x0131], exif[0x0132] = "FotoLab", "Camara de ejemplo", "FotoLab 1.0", "2026:06:21 17:45:10"
sub = exif.get_ifd(0x8769)
sub.update({0x8827: 200, 0x829A: IFDRational(1, 500), 0x829D: IFDRational(56, 10), 0x920A: IFDRational(35, 1),
            0x9003: "2026:06:21 17:45:10", 0xA434: "Lente de ejemplo 35mm"})
exif.get_ifd(0x8825).update({1: "N", 2: (9.0, 58.0, 48.0), 3: "W", 4: (83.0, 51.0, 9.0)})   # coordenadas ficticias
destino = Path(__file__).resolve().parents[1] / "frontend" / "public" / "ejemplo.jpg"
img.save(destino, "JPEG", quality=90, exif=exif)
print("Foto de ejemplo guardada en", destino)
