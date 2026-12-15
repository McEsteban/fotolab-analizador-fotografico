<p align="center"><img src="frontend/public/icono.svg" width="72" alt=""></p>

# FotoLab · Analizador de calidad fotográfica

Aplicación web que evalúa la **calidad técnica de una fotografía** (nitidez, exposición, contraste y color),
extrae su **paleta de colores** y revela los **metadatos ocultos** que viajan con el archivo, como la cámara,
la fecha y la **ubicación GPS** donde se tomó. Permite descargar la foto **sin metadatos** para compartirla con seguridad.

[![Pruebas](https://github.com/McEsteban/fotolab-analizador-fotografico/actions/workflows/pruebas.yml/badge.svg)](https://github.com/McEsteban/fotolab-analizador-fotografico/actions/workflows/pruebas.yml)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?logo=fastapi&logoColor=white)
![NumPy](https://img.shields.io/badge/NumPy-Pillow-013243?logo=numpy&logoColor=white)

<p align="center"><a href="https://mcesteban.github.io/fotolab-analizador-fotografico/"><b>▶ Probar la demo en línea</b></a> · sin instalar nada; la foto no sale de su navegador</p>

<p align="center"><img src="docs/resultados.png" width="820" alt="Resultados del análisis de una foto de ejemplo"></p>

---

## Qué analiza y cómo

Todo se calcula en el servidor con **Pillow y NumPy**, sin servicios externos ni modelos de IA de terceros.
La imagen se procesa en memoria y **no se guarda**.

| Análisis | Técnica | Resultado |
|---|---|---|
| **Nitidez** | Varianza del **Laplaciano** sobre la luminancia (los bordes definidos generan cambios bruscos entre píxeles vecinos), en escala logarítmica | Nítida · aceptable · desenfocada o movida |
| **Exposición** | Brillo medio, **histograma** de 32 tonos y porcentaje de píxeles quemados (≥ 250) o empastados (≤ 5) | Correcta · subexpuesta · sobreexpuesta · luces quemadas · sombras sin detalle |
| **Contraste** | Desviación estándar de la luminancia | Bajo (imagen plana) · bueno · muy alto |
| **Color** | Promedio por canal y saturación media | Dominante cálida, fría o verdosa · neutro · blanco y negro |
| **Paleta** | **k-means** (inicialización k-means++) sobre 6000 píxeles de muestra | 6 colores con su código HEX y su porcentaje |
| **Metadatos** | Lectura de EXIF, Exif IFD y **GPS IFD** | Cámara, lente, fecha, ISO, apertura, velocidad, focal, software y coordenadas |
| **Limpieza** | Se reconstruye la imagen solo con sus píxeles (orientación ya aplicada) | Descarga sin EXIF, GPS, XMP ni textos |

Cada medida se lleva a un puntaje de 0 a 100 con un consejo práctico; el **puntaje global** pondera
45 % nitidez, 35 % exposición y 20 % contraste. Para que las medidas no dependan de la resolución,
la foto se analiza reducida a 1024 px por lado.

---

## Ejecución

**Requisitos:** Python 3.10+ y Node.js 18+.

```bash
# 1. API (http://localhost:8000 · documentación en /docs)
cd backend
python -m venv .venv
.venv\Scripts\activate                       # Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload

# 2. Pantallas (http://localhost:5173), en otra terminal
cd frontend
npm install
npm run dev
```

En la pantalla de inicio, **«Pruebe con una de ejemplo»** analiza un paisaje sintético que trae una ubicación GPS
ficticia, para ver la alerta de privacidad sin usar fotos propias.

### Configuración
| Variable | Dónde | Para qué | Por defecto |
|---|---|---|---|
| `FOTOLAB_MAX_MB` | API | Tamaño máximo por imagen | `15` |
| `FOTOLAB_CORS` | API | Direcciones autorizadas (separadas por coma) | `http://localhost:5173` |
| `VITE_API_URL` | Pantallas | Dirección de la API en producción | la misma del sitio (`/api`) |

### Demo sin servidor (GitHub Pages)
Con `VITE_MODO=navegador` las pantallas no llaman a la API: cargan **el mismo `backend/analisis.py`** en el navegador
con [Pyodide](https://pyodide.org) (Python compilado a WebAssembly, con NumPy y Pillow). Así la demo pública funciona
como un sitio estático y la foto nunca se sube. El flujo `.github/workflows/demo.yml` la compila y publica en cada cambio.

```bash
cd frontend
VITE_MODO=navegador npm run dev      # probar el modo navegador en local
```

## API

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/salud` | Estado del servicio |
| `POST` | `/api/analizar` | Recibe `imagen` (multipart: JPG, PNG o WEBP) y devuelve el análisis en JSON |
| `POST` | `/api/limpiar` | Recibe `imagen` y devuelve el mismo archivo sin metadatos |

Validaciones: tipo de archivo, tamaño máximo (413), imágenes dañadas o que no son imágenes (400) y protección
contra «bombas de descompresión» (más de 60 megapíxeles).

## Pruebas
```bash
cd backend && pytest -q
```
Con imágenes generadas en la prueba se verifica que una foto nítida puntúe más que la misma desenfocada,
la detección de sub y sobreexposición, la dominante de color, la paleta, la lectura de la ubicación GPS,
que la limpieza elimine todos los metadatos y los rechazos de la API.

## Estructura
```
backend/     analisis.py (motor) · main.py (API FastAPI) · test_analisis.py
frontend/    src/App.jsx · components/ (Subida, Camara, Resultados) · api.js
herramientas/generar_foto_ejemplo.py   dibuja la foto de ejemplo con metadatos ficticios
docs/        capturas
```

---

*Autor: Esteban Mayorga Castro · Proyecto inspirado en FacIA (trabajo en equipo), con un enfoque propio: analizar la fotografía, no a la persona.*
