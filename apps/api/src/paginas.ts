// Lo que ve quien no puede entrar. Páginas mínimas, sin recursos externos y sin detalles de configuración:
// el motivo exacto queda en el registro del Worker, no en la pantalla.
import type { Acceso } from "./acceso";

export type Pantalla = Exclude<Acceso, { estado: "permitido" }>["estado"];

interface Contenido {
  codigo: number;
  titulo: string;
  detalle: string;
  /** Texto del botón que cierra la sesión de Access para entrar con otro correo. */
  salir?: string;
}

const CONTENIDO: Record<Pantalla, Contenido> = {
  sin_configurar: {
    codigo: 503,
    titulo: "Acceso sin configurar",
    detalle: "La plataforma está publicada pero todavía no tiene activo el inicio de sesión. Hasta entonces permanece cerrada.",
  },
  sin_sesion: {
    codigo: 403,
    titulo: "Hace falta iniciar sesión",
    detalle: "Esta dirección solo abre pasando por el inicio de sesión de Trusclick, y esta solicitud llegó sin él.",
  },
  sesion_invalida: {
    codigo: 403,
    titulo: "La sesión no es válida",
    detalle: "La sesión venció o no corresponde a esta plataforma.",
    salir: "Volver a entrar",
  },
  no_autorizado: {
    codigo: 403,
    titulo: "Esta cuenta no tiene acceso",
    detalle: "Iniciaste sesión, pero tu correo no está entre las cuentas autorizadas de Trusclick.",
    salir: "Entrar con otro correo",
  },
};

const CABECERAS = {
  "cache-control": "no-store",
  "x-robots-tag": "noindex, nofollow",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "no-referrer",
};

const html = ({ titulo, detalle, salir }: Contenido, salida: string | null) => `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${titulo} · Trusclick</title>
<style>
  html, body { height: 100%; margin: 0; }
  body { display: grid; place-items: center; background: #040a1f; color: #fff; font: 16px/1.5 system-ui, sans-serif; padding: 24px; box-sizing: border-box; }
  main { max-width: 30rem; }
  p.marca { margin: 0 0 1.5rem; font-weight: 600; letter-spacing: 0.02em; color: #8ea0c8; }
  h1 { margin: 0 0 0.5rem; font-size: 1.5rem; line-height: 1.25; }
  p { margin: 0; color: #c9d6f0; }
  a.accion { display: inline-block; margin-top: 1.5rem; padding: 0.65rem 1.1rem; border-radius: 8px; background: #09a9f6; color: #040a1f; font-weight: 600; text-decoration: none; }
  a.accion:focus-visible { outline: 3px solid #fff; outline-offset: 3px; }
</style>
</head>
<body>
<main>
  <p class="marca">Trusclick</p>
  <h1>${titulo}</h1>
  <p>${detalle}</p>
  ${salir && salida ? `<a class="accion" href="${salida}">${salir}</a>` : ""}
</main>
</body>
</html>`;

/** Página o JSON, según quién pregunte: la API responde en JSON; todo lo demás, con la página. */
export function responder(pantalla: Pantalla, request: Request, salida: string | null = null): Response {
  const contenido = CONTENIDO[pantalla];
  const ruta = new URL(request.url).pathname;
  if (ruta === "/api" || ruta.startsWith("/api/")) {
    return Response.json({ error: contenido.titulo, estado: pantalla }, { status: contenido.codigo, headers: CABECERAS });
  }
  return new Response(html(contenido, salida), {
    status: contenido.codigo,
    headers: {
      ...CABECERAS,
      "content-type": "text/html; charset=utf-8",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
    },
  });
}

/** Deja constancia del motivo en el registro, sin correos ni sesiones. */
export function anotar(acceso: Exclude<Acceso, { estado: "permitido" }>): void {
  if (acceso.estado === "sin_configurar") console.warn(`Acceso sin configurar. Faltan o no son válidos: ${acceso.faltan.join(", ")}`);
  else if (acceso.estado === "sin_sesion") console.warn("Solicitud sin sesión de Access: ¿está Access delante del Worker?");
  else if (acceso.estado === "sesion_invalida") console.warn(`Sesión rechazada: ${acceso.motivo}`);
  else console.warn("Sesión válida de un correo que no está en ALLOWED_EMAILS");
}
