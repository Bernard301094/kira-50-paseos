#!/usr/bin/env python3
"""Prepara un efecto de sonido: recorta, iguala el volumen y lo guarda en
src/assets/sonidos/<nombre>.mp3. Después, `bun run build`.

    python3 tools/efecto.py ladrido.m4a ladrido-kira
    python3 tools/efecto.py grabacion.wav sonido-dolor --de 0.25 --a 0.8

Sin --de ni --a quita solo el silencio del principio y del final.
Necesita ffmpeg y numpy.
"""
import argparse, pathlib, subprocess
import numpy as np

SR = 44100
SALIDA = pathlib.Path(__file__).resolve().parent.parent / "src" / "assets" / "sonidos"


def leer(ruta):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", ruta, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)


def fuerza(x, w=int(0.05 * SR)):
    """Volumen del momento más fuerte (en ventanas de 50 ms)."""
    return np.sqrt(np.convolve(np.pad(x, w) ** 2, np.ones(w) / w, "same").max())


def guardar(x, nombre):
    x = x * (10 ** (-13 / 20) / fuerza(x))
    m = np.abs(x)
    x = np.where(m > 0.7, np.sign(x) * (0.7 + 0.27 * np.tanh((m - 0.7) / 0.27)), x)
    SALIDA.mkdir(parents=True, exist_ok=True)
    f = SALIDA / f"{nombre}.mp3"
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", "80k", "-map_metadata", "-1", str(f)], input=x.astype(np.float32).tobytes(), check=True)
    print(f"{nombre}: {len(x) / SR:.2f} s, {f.stat().st_size / 1024:.0f} KB")


def cortar(x, de=None, a=None, fundido=0.12):
    suena = np.where(np.abs(x) > 0.03 * np.abs(x).max())[0]
    i = int(de * SR) if de is not None else max(0, suena[0] - int(0.003 * SR))
    j = int(a * SR) if a is not None else min(len(x), suena[-1] + int(0.1 * SR))
    y = x[i:j].copy()
    n, f = int(0.002 * SR), min(len(y) // 2, int(fundido * SR))
    y[:n] *= np.linspace(0, 1, n); y[-f:] *= np.linspace(1, 0, f) ** 1.5
    return y


if __name__ == "__main__":
    q = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    q.add_argument("origen"); q.add_argument("nombre"); q.add_argument("--de", type=float); q.add_argument("--a", type=float)
    o = q.parse_args()
    guardar(cortar(leer(o.origen), o.de, o.a), o.nombre)
