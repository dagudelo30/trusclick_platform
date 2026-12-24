import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
// Las tipografías viajan con la aplicación: no se pide nada a servidores de terceros.
import "@fontsource-variable/sora/wght.css";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-500.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import App from "./App";
import "./index.css";
import { ProveedorDeFiltros } from "./lib/filtros";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <ProveedorDeFiltros>
        <App />
      </ProveedorDeFiltros>
    </BrowserRouter>
  </StrictMode>,
);
