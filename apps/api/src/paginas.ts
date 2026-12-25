// Lo que ve quien no puede entrar. Páginas mínimas, sin recursos externos y sin detalles de configuración:
// el motivo exacto queda en el registro del Worker, no en la pantalla.
import type { Acceso } from "./acceso";

type Cerrado = Exclude<Acceso, { estado: "permitido" }>;

const TEXTO: Record<Cerrado["estado"], { codigo: number; titulo: string; detalle: string }> = {
  sin_configurar: {
    codigo: 503,
    titulo: "Acceso sin configurar",
    detalle: "La plataforma está publicada pero todavía no tiene activo el inicio de sesión. Hasta entonces permanece cerrada.",
  },
  sin_sesion: {
    codigo: 403,
    titulo: "Hace falta iniciar sesión",
    detalle: "Esta dirección solo abre con una sesión de la plataforma. Vuelve a entrar desde el enlace de acceso.",
  },
  sesion_invalida: {
    codigo: 403,
    titulo: "La sesión no es válida",
    detalle: "La sesión venció o no corresponde a esta plataforma. Cierra la pestaña y vuelve a entrar.",
  },
  no_autorizado: {
    codigo: 403,
    titulo: "Esta cuenta no tiene acceso",
    detalle: "Iniciaste sesión, pero tu correo no está entre las cuentas autorizadas de Trusclick.",
  },
};

const CABECERAS_CIERRE = {
  "cache-control": "no-store",
  "x-robots-tag": "noindex, nofollow",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "no-referrer",
};

const pagina = (titulo: string, detalle: string) => `<!doctype html>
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
</style>
</head>
<body>
<main>
  <p class="marca">Trusclick</p>
  <h1>${titulo}</h1>
  <p>${detalle}</p>
</main>
</body>
</html>`;

export function respuestaCerrada(acceso: Cerrado, request: Request): Response {
  const { codigo, titulo, detalle } = TEXTO[acceso.estado];
  const ruta = new URL(request.url).pathname;
  if (ruta === "/api" || ruta.startsWith("/api/")) {
    return Response.json({ error: titulo, estado: acceso.estado }, { status: codigo, headers: CABECERAS_CIERRE });
  }
  return new Response(pagina(titulo, detalle), {
    status: codigo,
    headers: {
      ...CABECERAS_CIERRE,
      "content-type": "text/html; charset=utf-8",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
    },
  });
}

/** Deja constancia del motivo en el registro, sin correos ni tokens. */
export function anotarCierre(acceso: Cerrado): void {
  if (acceso.estado === "sin_configurar") console.warn(`Acceso sin configurar. Faltan o no son válidos: ${acceso.faltan.join(", ")}`);
  else if (acceso.estado === "sesion_invalida") console.warn(`Sesión rechazada: ${acceso.motivo}`);
  else if (acceso.estado === "no_autorizado") console.warn("Sesión válida de un correo que no está en ALLOWED_EMAILS");
}
