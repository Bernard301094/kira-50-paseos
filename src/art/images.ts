// Ilustraciones incrustadas: build.mjs reúne todo lo que haya en src/assets.
// Si falta una imagen, el juego usa otra parecida o un dibujo por código.
import files from "virtual:imagenes";

const loaded = new Map<string, HTMLImageElement>();
const wait = new Map<string, Promise<void>>();

export const hasImage = (name: string) => name in files;
export const imageUrl = (name: string): string => files[name] ?? "";
export const imageNow = (name: string) => loaded.get(name);

export function loadImage(name: string): Promise<void> {
  let p = wait.get(name);
  if (!p) {
    const img = new Image();
    p = new Promise<void>((done) => {
      if (!hasImage(name)) { done(); return; }
      img.onload = () => { loaded.set(name, img); done(); };
      img.onerror = () => done();
      img.src = files[name]!;
    });
    wait.set(name, p);
  }
  return p;
}
