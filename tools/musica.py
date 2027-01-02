#!/usr/bin/env python3
"""Prepara canciones para el juego: busca un tramo que se repita sin que se note,
iguala el volumen y lo guarda en musica/<nombre>.mp3.

    python3 tools/musica.py cancion.mp3 musica-02-barrio
    python3 tools/musica.py cancion.mp3 musica-02-barrio --desde 0

Con --desde, la primera vez suena desde ese segundo (por ejemplo, la entrada de
la canción) y después solo se repite el tramo elegido. Si ningún tramo encaja
bien, usa la canción entera con su propio final; --entera lo pide a propósito.

Con --pulso (pulsos por minuto) suena entera y el final se enlaza con el
principio justo al compás; --tiempos 3 si es un vals. --empieza salta una
entrada floja, pero solo la primera vez:
    python3 tools/musica.py cancion.mp3 musica-06-mundo --pulso 120 --empieza 8

Necesita ffmpeg, numpy y scipy. Anota cada canción en src/musica.json.
"""
import hashlib, json, pathlib, re, subprocess, sys
import numpy as np
from scipy.signal import stft

RAIZ = pathlib.Path(__file__).resolve().parent.parent
SR, HOP = 22050, 512
COLA = 0.4       # se repite el principio al final: así el corte nunca cae en un borde
LUFS = -16
# acerca las partes bajas a las altas: en el altavoz del celular lo suave no se oye
NIVELAR = "acompressor=threshold=-24dB:ratio=3:attack=40:release=600:knee=6"
MINIMO = 0.6     # parecido mínimo entre los dos puntos para repetir un tramo


def leer(ruta, sr, canales, filtro="anull"):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", ruta, "-af", filtro, "-ac", str(canales), "-ar", str(sr), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, canales)


def rasgos(x):
    """Describe cada instante: qué notas suenan, con qué timbre y dónde hay golpes."""
    f, _, z = stft(x, SR, nperseg=4096, noverlap=4096 - HOP, boundary="zeros")
    m = np.abs(z)
    notas = np.zeros((12, m.shape[1]))
    for i, hz in enumerate(f):
        if 60 < hz < 4000: notas[int(round(12 * np.log2(hz / 440))) % 12] += m[i]
    f2, _, z2 = stft(x, SR, nperseg=1024, noverlap=1024 - HOP, boundary="zeros")
    m2 = np.abs(z2)
    bordes = np.geomspace(60, 10000, 25)
    bandas = np.log1p(300 * np.stack([m2[(f2 >= a) & (f2 < b)].mean(0) if ((f2 >= a) & (f2 < b)).any() else np.zeros(m2.shape[1]) for a, b in zip(bordes, bordes[1:])]))
    n = min(notas.shape[1], bandas.shape[1])
    golpes = np.maximum(0, np.diff(bandas[:, :n], axis=1, prepend=bandas[:, :1]))
    def norma(a): a = a - a.mean(1, keepdims=True); return a / (np.linalg.norm(a, axis=0, keepdims=True) + 1e-3)
    return np.concatenate([norma(np.sqrt(notas[:, :n])), norma(bandas[:, :n]), norma(golpes)]) / np.sqrt(3), golpes.sum(0)


def buscar(F, nivel, dur):
    """El mejor par (inicio, largo): lo que suena en ambos puntos debe ser casi igual."""
    fps = SR / HOP; v = int(6 * fps); mejor = (-9, 0, 0)
    util = np.where(nivel > np.percentile(nivel, 90) * 0.12)[0]
    ini, fin = util[0], util[-1]
    for L in range(int(32 * fps), min(int(90 * fps), fin - ini - v)):
        s = (F[:, ini:fin - L] * F[:, ini + L:fin]).sum(0)
        c = np.convolve(s, np.ones(v) / v, "valid")
        # algo más de valor a los tramos largos: cansan menos
        k = int(np.argmax(c)); nota = c[k] + 0.10 * min(1, L / fps / 64)
        if nota > mejor[0]: mejor = (nota, ini + k + v // 3, L, c[k])
    return mejor[1] / fps, mejor[2] / fps, mejor[3]


def afinar(x, sr, a, L):
    """Ajusta el largo por milisegundos comparando la onda."""
    i, w, r = int(a * sr), int(0.5 * sr), int(0.03 * sr)
    ref = x[i - w // 2:i + w // 2]; j = int((a + L) * sr)
    zona = x[j - w // 2 - r:j + w // 2 + r]
    c = np.correlate(zona, ref, "valid")
    n = np.sqrt(np.convolve(zona ** 2, np.ones(len(ref)), "valid") * (ref ** 2).sum()) + 1e-9
    k = int(np.argmax(c / n))
    return L + (k - r) / sr, float((c / n)[k])


def al_compas(x, sr, pulso, tiempos):
    """Canción entera: el principio vuelve a entrar en el compás que sigue al final."""
    fuerza = np.sqrt(np.convolve((x ** 2).mean(1), np.ones(2205) / 2205, "same"))
    fin = np.where(fuerza > 0.35 * np.percentile(fuerza, 90))[0][-1] / sr
    compas = tiempos * 60 / pulso
    n = int(round(np.ceil((fin - 0.35) / compas) * compas * sr))
    resto = x[n:n + 3 * sr]                     # el eco final suena encima del principio
    vuelta = x[:len(resto) + int((COLA + 0.1) * sr)].copy()
    vuelta[:len(resto)] += resto
    cuerpo = np.zeros((n, 2)); cuerpo[:min(n, len(x))] = x[:n]
    return np.concatenate([cuerpo, vuelta]), len(resto), n


def main(origen, nombre, desde=None, entera=False, pulso=None, tiempos=4, empieza=0.0):
    mono = leer(origen, SR, 1)[:, 0]
    F, golpes = rasgos(mono)
    nivel = np.sqrt(np.convolve(mono ** 2, np.ones(SR) / SR, "same"))[::HOP][:F.shape[1]]
    a, L, parecido = (0, 0, 0) if entera or pulso else buscar(F, nivel, len(mono) / SR)
    sr = 44100
    x = leer(origen, sr, 2, NIVELAR).astype(np.float64)
    if pulso:
        todo, p, n = al_compas(x, sr, pulso, tiempos)
        modo = f"entera, {n / sr * pulso / 60 / tiempos:.0f} compases"
    elif parecido < MINIMO:
        fuerte = np.where(np.abs(x).max(1) > 0.01)[0]
        i, fin, p = max(int((desde or 0) * sr), fuerte[0] - 400, 0), min(len(x), fuerte[-1] + int(0.2 * sr)), 0
        n, modo = fin - i, "entera"
        todo = x[i:fin].copy()
        todo[-int(0.2 * sr):] *= np.linspace(1, 0, int(0.2 * sr))[:, None]
    else:
        L, onda = afinar(x.mean(1), sr, a, L)
        i, n, c = int(a * sr), int(round(L * sr)), int(0.06 * sr)
        ini = i if desde is None else min(i, int(desde * sr))
        p, modo = i - ini, f"se repite de {a:.1f} a {a + L:.1f} s, parecido {parecido:.2f}"
        todo = x[ini:i + n].copy()
        if i >= c:  # el final del tramo se mezcla con lo que sonaba justo antes del principio
            t = np.linspace(0, np.pi / 2, c)[:, None]
            k = 2 if onda > 0.6 else 1
            todo[-c:] = todo[-c:] * np.cos(t) ** k + x[i - c:i] * np.sin(t) ** k
        todo[:int(0.02 * sr)] *= np.linspace(0, 1, int(0.02 * sr))[:, None]
    if not pulso: todo = np.concatenate([todo, todo[p:p + int(COLA * sr)]])
    todo = todo.astype(np.float32)
    med = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-f", "f32le", "-ar", str(sr), "-ac", "2", "-i", "-", "-af", "ebur128=framelog=quiet", "-f", "null", "-"], input=todo.tobytes(), capture_output=True).stderr.decode()
    lufs = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", med)[-1])
    todo *= 10 ** ((LUFS - lufs) / 20)
    m = np.abs(todo)  # redondea los picos para que no saturen
    todo = np.where(m > 0.7, np.sign(todo) * (0.7 + 0.28 * np.tanh((m - 0.7) / 0.28)), todo).astype(np.float32)
    (RAIZ / "musica").mkdir(exist_ok=True)
    sale = RAIZ / "musica" / f"{nombre}.mp3"
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(sr), "-ac", "2", "-i", "-", "-c:a", "libmp3lame", "-b:a", "96k", "-map_metadata", "-1", str(sale)], input=todo.tobytes(), check=True)
    lista = RAIZ / "src" / "musica.json"
    datos = json.loads(lista.read_text()) if lista.exists() else {}
    # el MP3 puede correrse unas milésimas: el salto se hace 0,1 s después del borde
    datos[nombre] = {"from": round(p / sr + 0.1, 4), "loop": round(n / sr, 5), "v": hashlib.sha1(sale.read_bytes()).hexdigest()[:8]}
    if empieza: datos[nombre]["start"] = empieza
    lista.write_text(json.dumps(dict(sorted(datos.items())), indent=2) + "\n")
    print(f"{nombre}: {modo}; {len(todo) / sr:.0f} s, {sale.stat().st_size // 1024} KB")


if __name__ == "__main__":
    import argparse
    q = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    q.add_argument("origen"); q.add_argument("nombre"); q.add_argument("--desde", type=float); q.add_argument("--entera", action="store_true")
    q.add_argument("--pulso", type=float); q.add_argument("--tiempos", type=int, default=4); q.add_argument("--empieza", type=float, default=0)
    o = q.parse_args()
    main(o.origen, o.nombre, o.desde, o.entera, o.pulso, o.tiempos, o.empieza)
