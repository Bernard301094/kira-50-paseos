// Ilustraciones incrustadas: build.mjs reúne todo lo que haya en src/assets.
// Si falta una imagen, el juego usa otra parecida o un dibujo por código.
import files from "virtual:imagenes";

/** Ilustraciones descomprimidas. Se cierran a mano: así la memoria vuelve al momento. */
const loaded = new Map<string, ImageBitmap>();
const wait = new Map<string, Promise<void>>();

export const hasImage = (name: string) => name in files;
const urls = new Map<string, string>();
/**
 * Dirección de una ilustración. El texto incrustado se convierte una sola vez en un archivo en
 * memoria: así el navegador la reconoce y no la vuelve a descomprimir cada vez que se muestra.
 */
export function imageUrl(name: string): string {
  let url = urls.get(name);
  if (url) return url;
  const data = files[name];
  if (!data) return "";
  const raw = atob(data.slice(data.indexOf(",") + 1)), bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  url = URL.createObjectURL(new Blob([bytes], { type: "image/webp" }));
  urls.set(name, url);
  files[name] = "·"; // el texto ya no hace falta; queda la marca de que existe
  return url;
}
export const imageNow = (name: string) => loaded.get(name);

export function dropImage(name: string) { loaded.get(name)?.close(); loaded.delete(name); wait.delete(name); }
/** Suelta las ilustraciones que no hacen falta: descomprimidas ocupan mucha memoria. */
export function keepOnly(names: string[]) {
  const need = new Set(names);
  for (const name of [...wait.keys()]) if (!need.has(name)) dropImage(name);
}

export function loadImage(name: string): Promise<void> {
  let p = wait.get(name);
  if (!p) {
    p = (async () => {
      if (!hasImage(name)) return;
      try {
        const pic = await createImageBitmap(await (await fetch(imageUrl(name))).blob());
        if (wait.has(name)) loaded.set(name, pic); else pic.close(); // ya no hacía falta
      } catch { /* se usará el dibujo de reserva */ }
    })();
    wait.set(name, p);
  }
  return p;
}
