<p align="center"><img src="frontend/public/icono.svg" width="72" alt=""></p>

# FotoLab · Photo Quality Analyzer

Web application that evaluates the **technical quality of a photograph** (sharpness, exposure, contrast and color),
extracts its **color palette** and reveals the **hidden metadata** that travels with the file, such as the camera,
the date and the **GPS location** where it was taken. It lets you download the photo **without metadata** so it can be shared safely.

[![Tests](https://github.com/McEsteban/fotolab-analizador-fotografico/actions/workflows/pruebas.yml/badge.svg)](https://github.com/McEsteban/fotolab-analizador-fotografico/actions/workflows/pruebas.yml)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?logo=fastapi&logoColor=white)
![NumPy](https://img.shields.io/badge/NumPy-Pillow-013243?logo=numpy&logoColor=white)

<p align="center"><a href="https://mcesteban.github.io/fotolab-analizador-fotografico/"><b>▶ Try the live demo</b></a> · nothing to install; the photo never leaves your browser</p>

<p align="center"><img src="docs/resultados.png" width="820" alt="Analysis results for a sample photo"></p>

---

## What it analyzes and how

Everything is computed on the server with **Pillow and NumPy**, with no external services or third-party AI models.
The image is processed in memory and **never stored**.

| Analysis | Technique | Result |
|---|---|---|
| **Sharpness** | Variance of the **Laplacian** over luminance (sharp edges produce abrupt changes between neighboring pixels), on a logarithmic scale | Sharp · acceptable · blurry or shaken |
| **Exposure** | Mean brightness, a 32-bin **histogram** and the share of blown (≥ 250) or crushed (≤ 5) pixels | Correct · underexposed · overexposed · blown highlights · crushed shadows |
| **Contrast** | Standard deviation of luminance | Low (flat image) · good · very high |
| **Color** | Per-channel average and mean saturation | Warm, cool or greenish cast · neutral · black and white |
| **Palette** | **k-means** (k-means++ initialization) over a sample of 6,000 pixels | 6 colors with their HEX code and share |
| **Metadata** | Reads EXIF, the Exif IFD and the **GPS IFD** | Camera, lens, date, ISO, aperture, shutter speed, focal length, software and coordinates |
| **Cleanup** | The image is rebuilt from its pixels only (orientation already applied) | Download without EXIF, GPS, XMP or text chunks |

Each measurement is mapped to a 0–100 score with a practical tip; the **overall score** weights
45% sharpness, 35% exposure and 20% contrast. So that the measurements do not depend on resolution,
the photo is analyzed downscaled to 1024 px per side.

---

## Running it

**Requirements:** Python 3.10+ and Node.js 18+.

```bash
# 1. API (http://localhost:8000 · docs at /docs)
cd backend
python -m venv .venv
.venv\Scripts\activate                       # Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload

# 2. Frontend (http://localhost:5173), in another terminal
cd frontend
npm install
npm run dev
```

On the home screen, **"Try a sample one"** analyzes a synthetic landscape that carries a fictitious GPS location,
so you can see the privacy alert without using your own photos.

### Configuration
| Variable | Where | Purpose | Default |
|---|---|---|---|
| `FOTOLAB_MAX_MB` | API | Maximum size per image | `15` |
| `FOTOLAB_CORS` | API | Allowed origins (comma-separated) | `http://localhost:5173` |
| `VITE_API_URL` | Frontend | API address in production | same as the site (`/api`) |

### Serverless demo (GitHub Pages)
With `VITE_MODO=navegador` the frontend does not call the API: it loads **the same `backend/analisis.py`** in the browser
with [Pyodide](https://pyodide.org) (Python compiled to WebAssembly, with NumPy and Pillow). This way the public demo runs
as a static site and the photo is never uploaded. The `.github/workflows/demo.yml` workflow builds and deploys it on every change.

```bash
cd frontend
VITE_MODO=navegador npm run dev      # try browser mode locally
```

## API

| Method | Route | Description |
|---|---|---|
| `GET` | `/api/salud` | Service health |
| `POST` | `/api/analizar` | Receives `imagen` (multipart: JPG, PNG or WEBP) and returns the analysis as JSON |
| `POST` | `/api/limpiar` | Receives `imagen` and returns the same file without metadata |

Validation: file type, maximum size (413), damaged files or non-images (400) and protection
against "decompression bombs" (more than 60 megapixels).

## Tests
```bash
cd backend && pytest -q
```
Using images generated inside the tests, they check that a sharp photo scores higher than the same photo blurred,
under- and overexposure detection, color cast, the palette, reading the GPS location,
that cleanup removes all metadata, and the API's rejections.

## Structure
```
backend/     analisis.py (engine) · main.py (FastAPI API) · test_analisis.py
frontend/    src/App.jsx · components/ (Subida, Camara, Resultados) · api.js
herramientas/generar_foto_ejemplo.py   draws the sample photo with fictitious metadata
docs/        screenshots
```

---

*Author: Esteban Mayorga Castro · Inspired by FacIA (a team project), with a different focus: analyzing the photograph, not the person.*
