"""Recorta cada astronauta de la hoja (fondo oscuro) a WebP con transparencia.
Uso (necesita numpy, scipy y pillow):
  python scripts/cutout_astronauts.py [hoja.jpg] [primer_numero]
  Sin argumentos: usa la primera hoja y numera desde 1.
Ejemplo (segunda hoja, sigue desde el 6):
  python scripts/cutout_astronauts.py assets/Crear_versiones_de_astronauta_3D_c36aea79.jpg 6
Salida: assets/astronauts/astronaut-N.webp. Las estrellas y planetas sueltos quedan afuera: solo se conservan los personajes.
"""
import os
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

SRC = sys.argv[1] if len(sys.argv) > 1 else "assets/creame_versiones_de_este_astronauta_18a0a961.jpg"
START = int(sys.argv[2]) if len(sys.argv) > 2 else 1
OUT = "assets/astronauts"
SIZE = 900          # lienzo cuadrado: el layout no cambia entre variantes
FILL = 0.92         # cuánto del lienzo ocupa el personaje
T = 90              # umbral de brillo (fondo ~25-50, pasteles >100)

os.makedirs(OUT, exist_ok=True)
rgb = np.asarray(Image.open(SRC).convert("RGB"))
lum = rgb.max(axis=2)

mask = ndi.binary_closing(lum > T, iterations=3)
# rellenar solo huecos chicos (sombras internas); los grandes (entre brazo y cuerpo) quedan transparentes
holes = ndi.binary_fill_holes(mask) & ~mask
hl, hn = ndi.label(holes)
small = np.isin(hl, [i + 1 for i, s in enumerate(ndi.sum(holes, hl, range(1, hn + 1))) if s < 2500])
mask |= small

lab, n = ndi.label(mask)
sizes = ndi.sum(mask, lab, range(1, n + 1))
objs = ndi.find_objects(lab)
keep = sorted([(o[1].start, i + 1, o) for i, (s, o) in enumerate(zip(sizes, objs)) if s > 30000])
print(len(keep), "astronautas")

for k, (_, idx, o) in enumerate(keep, START):
    pad = 12
    y0, y1 = max(o[0].start - pad, 0), min(o[0].stop + pad, mask.shape[0])
    x0, x1 = max(o[1].start - pad, 0), min(o[1].stop + pad, mask.shape[1])
    m = (lab[y0:y1, x0:x1] == idx)
    # borde suave: erosión de 1 px (come el halo oscuro) + desenfoque leve
    alpha = ndi.gaussian_filter(ndi.binary_erosion(m, iterations=1).astype(np.float32), 1.0)
    alpha = np.clip((alpha - 0.15) / 0.7, 0, 1)
    crop = np.dstack([rgb[y0:y1, x0:x1], (alpha * 255).astype(np.uint8)])
    img = Image.fromarray(crop, "RGBA")
    s = SIZE * FILL / max(img.size)
    img = img.resize((round(img.width * s), round(img.height * s)), Image.LANCZOS)
    canvas = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    canvas.paste(img, ((SIZE - img.width) // 2, (SIZE - img.height) // 2))
    canvas.save(f"{OUT}/astronaut-{k}.webp", quality=88, method=6)
    print(k, img.size, os.path.getsize(f"{OUT}/astronaut-{k}.webp") // 1024, "KB")
