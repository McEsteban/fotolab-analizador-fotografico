"""FotoLab API. Receives an image, analyzes it in memory and stores nothing."""
import os

from fastapi import FastAPI, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

from analisis import ImagenInvalida, analizar, limpiar

MAX_BYTES = int(os.getenv("FOTOLAB_MAX_MB", "15")) * 1024 * 1024
TIPOS = {"image/jpeg", "image/png", "image/webp"}
EXT = {"JPEG": "jpg", "PNG": "png", "WEBP": "webp"}

app = FastAPI(title="FotoLab API", version="1.0.0",
              description="Photo quality analysis and metadata removal.")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in os.getenv("FOTOLAB_CORS", "http://localhost:5173").split(",") if o.strip()],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)


async def leer(archivo: UploadFile) -> bytes:
    if archivo.content_type not in TIPOS:
        raise HTTPException(415, "Unsupported format. Use JPG, PNG or WEBP.")
    datos = await archivo.read(MAX_BYTES + 1)
    if len(datos) > MAX_BYTES:
        raise HTTPException(413, f"The image exceeds the {MAX_BYTES // (1024 * 1024)} MB limit.")
    if not datos:
        raise HTTPException(400, "The file is empty.")
    return datos


@app.get("/api/salud")
def salud():
    return {"estado": "ok"}


@app.post("/api/analizar")
async def api_analizar(imagen: UploadFile):
    datos = await leer(imagen)
    try:
        return analizar(datos)
    except ImagenInvalida as e:
        raise HTTPException(400, str(e)) from e


@app.post("/api/limpiar")
async def api_limpiar(imagen: UploadFile):
    datos = await leer(imagen)
    try:
        limpia, formato = limpiar(datos)
    except ImagenInvalida as e:
        raise HTTPException(400, str(e)) from e
    base = os.path.splitext(os.path.basename(imagen.filename or "photo"))[0] or "photo"
    base = "".join(ch for ch in base if ch.isalnum() or ch in "-_")[:60] or "photo"
    return Response(limpia, media_type=f"image/{EXT[formato].replace('jpg', 'jpeg')}",
                    headers={"Content-Disposition": f'attachment; filename="{base}_no_metadata.{EXT[formato]}"'})
