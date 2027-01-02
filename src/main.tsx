import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./theme.css";

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("Falta el elemento #root en index.html");
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// En la web se puede instalar como app y jugar sin conexión. Abierto como
// archivo suelto (file://) no hay nada que instalar.
if (location.protocol !== "file:" && window.isSecureContext && "serviceWorker" in navigator) void navigator.serviceWorker.register("sw.js").catch(() => {});
