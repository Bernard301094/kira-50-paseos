declare module "*.css";
declare module "virtual:imagenes" {
  /** Nombre de archivo sin extensión → data URI. */
  const files: Record<string, string>;
  export default files;
}
declare module "virtual:sonidos" {
  /** Nombre de archivo sin extensión → data URI. */
  const files: Record<string, string>;
  export default files;
}
