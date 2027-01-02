// Genera el index.html autocontenido que se publica en GitHub Pages:
// el JS, el CSS y las ilustraciones quedan incrustados en un solo archivo,
// así el juego abre sin servidor (también con doble clic, file://).
//
// Uso:  bun install && bun run build
import tailwindPlugin from "bun-plugin-tailwind";

// Reúne los archivos de un tipo en un módulo { nombre: dataURI }, para que añadir
// una ilustración o un sonido sea solo copiar el archivo y volver a compilar.
const pack = (name, ext, mime) => ({
  name,
  setup(build) {
    build.onResolve({ filter: new RegExp(`^virtual:${name}$`) }, () => ({ path: name, namespace: name }));
    build.onLoad({ filter: /.*/, namespace: name }, async () => {
      const out = {};
      const glob = new Bun.Glob(`**/*.${ext}`);
      for (const file of [...glob.scanSync("./src/assets")].sort()) {
        const bytes = await Bun.file(`./src/assets/${file}`).arrayBuffer();
        out[file.split("/").pop().replace(`.${ext}`, "")] = `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`;
      }
      return { contents: `export default ${JSON.stringify(out)};`, loader: "js" };
    });
  },
});

const result = await Bun.build({
  entrypoints: ["./src/main.tsx"],
  minify: true,
  target: "browser",
  format: "iife", // todo dentro de una función: sin nombres sueltos que choquen con el navegador
  external: ["LETRA_KIRA"],
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
  },
  plugins: [pack("imagenes", "webp", "image/webp"), pack("sonidos", "mp3", "audio/mpeg"), tailwindPlugin],
});

if (!result.success) {
  for (const log of result.logs) {
    console.error(log);
  }
  throw new Error("La compilación falló; revisa los mensajes de arriba.");
}

let js = "";
let css = "";
for (const output of result.outputs) {
  if (output.path.endsWith(".js")) js = await output.text();
  if (output.path.endsWith(".css")) css = await output.text();
}
if (!js || !css) {
  throw new Error("La compilación no produjo JS y CSS; no se escribió index.html.");
}

// La tipografía también viaja dentro del archivo.
const font = await Bun.file("./node_modules/@fontsource-variable/grandstander/files/grandstander-latin-wght-normal.woff2").arrayBuffer();
css = css.replace("LETRA_KIRA", `data:font/woff2;base64,${Buffer.from(font).toString("base64")}`);

// Un "</script>" dentro del bundle cerraría la etiqueta antes de tiempo.
js = js.replaceAll("</script", "<\\/script");

const html = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta
      name="viewport"
      content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no"
    />
    <meta name="color-scheme" content="light" />
    <meta name="theme-color" content="#24465a" />
    <meta
      name="description"
      content="Kira y sus 100 paseos: juego de plataformas con 100 niveles temáticos, 10 jefes, huesitos, poderes, zonas de vuelo tipo Flappy Bird y carreras automáticas tipo Geometry Dash."
    />
    <link
      rel="icon"
      href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='90'%3E%F0%9F%90%BE%3C/text%3E%3C/svg%3E"
    />
    <link rel="manifest" href="manifest.webmanifest" />
    <link rel="apple-touch-icon" href="icono-192.png" />
    <meta name="mobile-web-app-capable" content="yes" />
    <title>Kira y sus 100 paseos</title>
    <style>${css.replaceAll("</style", "<\\/style")}</style>
  </head>
  <body>
    <div id="root"><p style="position:fixed;inset:0;margin:0;display:flex;align-items:center;justify-content:center;text-align:center;font:800 28px/1.2 system-ui,sans-serif;color:#fff">Kira se está poniendo<br />el collar…</p></div>
    <script>${js}</script>
  </body>
</html>
`;

await Bun.write("./index.html", html);
console.log(`index.html generado (${(html.length / 1024).toFixed(0)} KB, autocontenido).`);

// La música va aparte, en musica/, para que la página abra rápido. Con
//   bun run build juego.html
// se crea además una copia de un solo archivo con las canciones dentro.
const copy = process.argv[2];
if (copy) {
  const songs = {};
  for (const file of new Bun.Glob("*.mp3").scanSync("./musica")) {
    songs[file.replace(".mp3", "")] = `data:audio/mpeg;base64,${Buffer.from(await Bun.file(`./musica/${file}`).arrayBuffer()).toString("base64")}`;
  }
  // con función: así los "$" del código no se interpretan
  await Bun.write(copy, html.replace("<script>", () => `<script>window.KIRA_AUDIO=${JSON.stringify(songs)}</script>\n    <script>`));
  console.log(`${copy} generado con la música dentro.`);
}
