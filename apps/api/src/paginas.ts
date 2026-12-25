// Lo que ve quien todavía no está dentro. Páginas mínimas, sin recursos externos y sin detalles de
// configuración: el motivo exacto queda en el registro del Worker, no en la pantalla.
import type { Acceso } from "./acceso";

export type Pantalla = "sin_configurar" | "entrada" | "no_autorizado" | "fallo";

interface Contenido {
  codigo: number;
  titulo: string;
  detalle: string;
  accion?: { texto: string; destino: string };
}

const CONTENIDO: Record<Pantalla, Contenido> = {
  sin_configurar: {
    codigo: 503,
    titulo: "Acceso sin configurar",
    detalle: "La plataforma está publicada pero todavía no tiene activo el inicio de sesión. Hasta entonces permanece cerrada.",
  },
  entrada: {
    codigo: 401,
    titulo: "Plataforma privada",
    detalle: "Solo entran las cuentas autorizadas de Trusclick. La identidad la comprueba GitHub; aquí no se guarda ninguna contraseña.",
    accion: { texto: "Entrar con GitHub", destino: "/auth/login" },
  },
  no_autorizado: {
    codigo: 403,
    titulo: "Esta cuenta no tiene acceso",
    detalle: "Iniciaste sesión en GitHub, pero ninguno de los correos verificados de esa cuenta está entre los autorizados.",
    accion: { texto: "Probar con otra cuenta", destino: "/auth/login?otra=1" },
  },
  fallo: {
    codigo: 400,
    titulo: "El inicio de sesión no se completó",
    detalle: "GitHub no confirmó la entrada o el intento tardó demasiado. No se abrió ninguna sesión.",
    accion: { texto: "Intentar de nuevo", destino: "/auth/login" },
  },
};

const CABECERAS = {
  "cache-control": "no-store",
  "x-robots-tag": "noindex, nofollow",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "no-referrer",
};

const html = ({ titulo, detalle, accion }: Contenido) => `<!doctype html>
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
  ${accion ? `<a class="accion" href="${accion.destino}">${accion.texto}</a>` : ""}
</main>
</body>
</html>`;

/** Página o JSON, según quién pregunte: la API responde en JSON; todo lo demás, con la página. */
export function responder(pantalla: Pantalla, request: Request, cabecerasExtra: Record<string, string> = {}): Response {
  const contenido = CONTENIDO[pantalla];
  const ruta = new URL(request.url).pathname;
  if (ruta === "/api" || ruta.startsWith("/api/")) {
    return Response.json({ error: contenido.titulo, estado: pantalla }, { status: contenido.codigo, headers: { ...CABECERAS, ...cabecerasExtra } });
  }
  return new Response(html(contenido), {
    status: contenido.codigo,
    headers: {
      ...CABECERAS,
      ...cabecerasExtra,
      "content-type": "text/html; charset=utf-8",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
    },
  });
}

export function pantallaDe(acceso: Exclude<Acceso, { estado: "permitido" }>): Pantalla {
  if (acceso.estado === "sin_configurar") return "sin_configurar";
  if (acceso.estado === "no_autorizado") return "no_autorizado";
  return "entrada";
}

/** Deja constancia del motivo en el registro, sin correos, permisos ni sesiones. */
export function anotar(mensaje: string): void {
  console.warn(mensaje);
}
