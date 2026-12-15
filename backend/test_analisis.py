"""Pruebas del motor de análisis y de la API con imágenes sintéticas.  Uso: pytest -q"""
import io

import numpy as np
from fastapi.testclient import TestClient
from PIL import Image, ImageFilter

from analisis import analizar, limpiar, metadatos
from main import app

cliente = TestClient(app)


def foto(arr=None, formato="JPEG", exif=None, size=(640, 480)) -> bytes:
    if arr is None:   # escena con bordes y tonos variados: cuadros de distintos grises y colores
        y, x = np.mgrid[0:size[1], 0:size[0]]
        arr = np.stack([((x // 40 + y // 40) % 2) * 200 + 30, (x % 256), (y % 256)], -1).astype(np.uint8)
    img = Image.fromarray(arr)
    b = io.BytesIO()
    img.save(b, format=formato, **({"exif": exif} if exif is not None else {}), **({"quality": 95} if formato == "JPEG" else {}))
    return b.getvalue()


def con_gps() -> bytes:
    exif = Image.Exif()
    exif[0x010F], exif[0x0110] = "MarcaDemo", "Camara 1"           # Make, Model (EXIF solo admite ASCII)
    exif[0x0131] = "EditorDemo 2.0"                                   # Software
    gps = exif.get_ifd(0x8825)
    gps.update({1: "N", 2: (9.0, 56.0, 0.0), 3: "W", 4: (84.0, 5.0, 0.0)})
    return foto(exif=exif)


def test_nitida_puntua_mas_que_desenfocada():
    nitida = foto()
    borrosa_img = Image.open(io.BytesIO(nitida)).filter(ImageFilter.GaussianBlur(6))
    b = io.BytesIO(); borrosa_img.save(b, "JPEG", quality=95)
    a, d = analizar(nitida), analizar(b.getvalue())
    assert a["nitidez"]["puntaje"] > d["nitidez"]["puntaje"] + 25
    assert d["nitidez"]["veredicto"].startswith("Desenfocada")


def test_exposicion_oscura_y_clara():
    oscura = analizar(foto(np.full((300, 300, 3), 25, np.uint8)))
    clara = analizar(foto(np.full((300, 300, 3), 235, np.uint8)))
    assert oscura["exposicion"]["veredicto"].startswith("Subexpuesta")
    assert clara["exposicion"]["veredicto"].startswith("Sobreexpuesta")
    assert len(oscura["exposicion"]["histograma"]) == 32


def test_dominante_de_color_y_paleta():
    calida = analizar(foto(np.dstack([np.full((200, 200), 220), np.full((200, 200), 150), np.full((200, 200), 70)]).astype(np.uint8), "PNG"))
    assert "cálida" in calida["color"]["tono"]
    dos = np.zeros((200, 200, 3), np.uint8); dos[:, :100] = (255, 0, 0); dos[:, 100:] = (0, 0, 255)
    p = analizar(foto(dos, "PNG"))["paleta"]
    assert {c["hex"] for c in p[:2]} == {"#FF0000", "#0000FF"}
    assert abs(sum(c["porcentaje"] for c in p) - 100) < 0.5


def test_detecta_ubicacion_gps_y_camara():
    m = metadatos(Image.open(io.BytesIO(con_gps())))
    assert m["ubicacion"] == {"latitud": 9.933333, "longitud": -84.083333}
    assert m["datos"]["camara"] == "MarcaDemo Camara 1"


def test_limpiar_quita_todos_los_metadatos():
    limpia, formato = limpiar(con_gps())
    img = Image.open(io.BytesIO(limpia))
    assert formato == "JPEG" and len(img.getexif()) == 0 and "exif" not in img.info
    assert metadatos(img)["ubicacion"] is None


def test_api_analizar_y_limpiar():
    r = cliente.post("/api/analizar", files={"imagen": ("viaje.jpg", con_gps(), "image/jpeg")})
    assert r.status_code == 200 and r.json()["metadatos"]["ubicacion"] is not None
    assert 0 <= r.json()["puntaje_global"] <= 100
    r = cliente.post("/api/limpiar", files={"imagen": ("Mi viaje!.jpg", con_gps(), "image/jpeg")})
    assert r.status_code == 200
    assert 'filename="Miviaje_sin_metadatos.jpg"' in r.headers["content-disposition"]
    assert len(Image.open(io.BytesIO(r.content)).getexif()) == 0


def test_api_rechaza_lo_que_no_es_imagen():
    assert cliente.post("/api/analizar", files={"imagen": ("x.txt", b"hola", "text/plain")}).status_code == 415
    assert cliente.post("/api/analizar", files={"imagen": ("x.jpg", b"no soy una foto", "image/jpeg")}).status_code == 400
    assert cliente.post("/api/analizar", files={"imagen": ("x.jpg", b"", "image/jpeg")}).status_code == 400


def test_api_rechaza_archivos_muy_grandes(monkeypatch):
    import main
    monkeypatch.setattr(main, "MAX_BYTES", 1000)
    r = cliente.post("/api/analizar", files={"imagen": ("x.jpg", foto(), "image/jpeg")})
    assert r.status_code == 413
