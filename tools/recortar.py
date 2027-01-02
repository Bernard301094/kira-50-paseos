"""Recorta una lámina de personajes con fondo magenta o verde y guarda cada figura.

Uso: python3 tools/recortar.py lamina.png nombre1 nombre2 ...
Los nombres van de izquierda a derecha y de arriba abajo. Necesita Pillow, numpy y scipy.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ALTO = 430
OUT = Path(__file__).resolve().parent.parent / "src/assets/personajes"


def main(path: str, names: list[str], alto: int = ALTO, quitar: list = []) -> None:
    """quitar: polígonos [(x, y), ...] que se tratan como fondo (chorros, salpicaduras)."""
    img = Image.open(path).convert("RGB")
    fondo = img.getpixel((5, 5))
    for poly in quitar:
        ImageDraw.Draw(img).polygon(poly, fill=fondo)
    im = np.asarray(img).astype(float)
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    # distancia al color del fondo (se toma de la esquina de la lámina)
    far = np.sqrt(((im - np.median(im[:20, :20].reshape(-1, 3), axis=0)) ** 2).sum(-1))
    alpha = np.clip((far - 55) / 75, 0, 1)
    solid = alpha > 0.5
    joined = nd.binary_dilation(solid, iterations=6)
    labels, n = nd.label(joined)
    sizes = nd.sum(solid, labels, range(1, n + 1))
    boxes = nd.find_objects(labels)
    keep = sorted(range(n), key=lambda i: -sizes[i])[: len(names)]
    if len(keep) < len(names):
        sys.exit(f"Solo encontré {len(keep)} figuras de {len(names)}.")
    # ordena por filas
    mid = lambda i: (boxes[i][0].start + boxes[i][0].stop) / 2
    height = np.median([boxes[i][0].stop - boxes[i][0].start for i in keep])
    rows: list[list[int]] = []
    for i in sorted(keep, key=mid):
        if rows and abs(mid(i) - np.mean([mid(j) for j in rows[-1]])) < height * 0.6:
            rows[-1].append(i)
        else:
            rows.append([i])
    order = [i for row in rows for i in sorted(row, key=lambda j: boxes[j][1].start)]
    # quita el tinte del fondo que queda en los bordes
    edge = nd.minimum_filter(alpha, 7) < 0.9
    if np.median(g[:20, :20]) > 128:  # fondo verde
        spill = np.clip(g - np.maximum(r, b), 0, None)
        spill *= edge | (spill > 50)
        rgb = np.stack([r, g - spill, b], -1).clip(0, 255)
    else:
        spill = np.clip(np.minimum(r, b) - g, 0, None) * edge
        rgb = np.stack([r - spill * 0.8, g, b - spill * 0.8], -1).clip(0, 255)
    OUT.mkdir(parents=True, exist_ok=True)
    for name, i in zip(names, order):
        sl = boxes[i]
        a = alpha[sl] * (labels[sl] == i + 1)
        rgba = np.dstack([rgb[sl], a * 255]).astype("uint8")
        pic = Image.fromarray(rgba)
        pic = pic.crop(pic.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox())
        if pic.height > alto:  # más grande no se nota y pesa más
            pic = pic.resize((round(pic.width * alto / pic.height), alto), Image.LANCZOS)
        pic.save(OUT / f"{name}.webp", quality=88, method=6)
        print(name, pic.size)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2:])
