// Genera el index.html autocontenido que se publica en GitHub Pages:
// el JS, el CSS y la foto de Kira quedan incrustados en un solo archivo,
// así el juego abre sin servidor (también con doble clic, file://).
//
// Uso:  bun install && bun run build
import tailwindPlugin from "bun-plugin-tailwind";

// Incrusta las imágenes .webp como data URI (el loader "dataurl" de Bun
// deja la cadena vacía cuando no hay carpeta de salida).
const inlineWebp = {
  name: "inline-webp",
  setup(build) {
    build.onLoad({ filter: /\.webp$/ }, async (args) => {
      const bytes = await Bun.file(args.path).arrayBuffer();
      const base64 = Buffer.from(bytes).toString("base64");
      return {
        contents: `export default "data:image/webp;base64,${base64}";`,
        loader: "js",
      };
    });
  },
};

const result = await Bun.build({
  entrypoints: ["./src/main.tsx"],
  minify: true,
  target: "browser",
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
  },
  plugins: [inlineWebp, tailwindPlugin],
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
    <meta name="theme-color" content="#35507a" />
    <meta
      name="description"
      content="Kira y sus 50 paseos: juego de plataformas con 50 niveles temáticos caninos únicos, huesitos, poderes, zonas de vuelo tipo Flappy Bird y carreras automáticas tipo Geometry Dash."
    />
    <link
      rel="icon"
      href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='90'%3E%F0%9F%90%BE%3C/text%3E%3C/svg%3E"
    />
    <title>Kira y sus 50 paseos</title>
    <style>${css}</style>
  </head>
  <body>
    <div id="root"></div>
    <script>${js}</script>
  </body>
</html>
`;

await Bun.write("./index.html", html);
console.log(`index.html generado (${(html.length / 1024).toFixed(0)} KB, autocontenido).`);
