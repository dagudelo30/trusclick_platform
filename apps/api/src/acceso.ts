// Quién puede entrar.
//
// La plataforma está cerrada por defecto. Solo deja pasar una solicitud cuando se cumplen las tres cosas:
//   1. El acceso está configurado: existen OAUTH_CLIENT_ID, OAUTH_CLIENT_SECRET, SESSION_SECRET y ALLOWED_EMAILS.
//   2. La solicitud trae una sesión firmada por esta plataforma y vigente. La sesión se obtiene iniciando
//      sesión con GitHub (github.ts); aquí no hay contraseñas.
//   3. El correo de esa sesión sigue en ALLOWED_EMAILS. Sacar un correo de la lista le cierra la puerta
//      en el siguiente despliegue, aunque su sesión no haya vencido.
import { jwtVerify, SignJWT } from "jose";
import type { Env } from "./tipos";

export type Acceso =
  | { estado: "permitido"; correo: string }
  | { estado: "sin_configurar"; faltan: string[] }
  | { estado: "sin_sesion" }
  | { estado: "sesion_invalida"; motivo: string }
  | { estado: "no_autorizado" };

export interface Configuracion {
  clienteId: string;
  clienteSecreto: string;
  llave: Uint8Array;
  correos: Set<string>;
}

export const COOKIE_SESION = "__Host-sesion";
export const DURACION_SESION = 7 * 24 * 60 * 60; // siete días, en segundos
const EMISOR = "trusclick";
const AUDIENCIA = "plataforma";
const LARGO_MINIMO_DE_LLAVE = 32;
const LOCALES = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function leerCorreos(valor: string | undefined): Set<string> {
  const correos = (valor ?? "")
    .split(/[\s,;]+/)
    .map((c) => c.trim().toLowerCase())
    .filter((c) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c));
  return new Set(correos);
}

export function leerConfiguracion(env: Env): Configuracion | { faltan: string[] } {
  const clienteId = (env.OAUTH_CLIENT_ID ?? "").trim();
  const clienteSecreto = (env.OAUTH_CLIENT_SECRET ?? "").trim();
  const secreto = (env.SESSION_SECRET ?? "").trim();
  const correos = leerCorreos(env.ALLOWED_EMAILS);
  const faltan: string[] = [];
  if (!clienteId) faltan.push("OAUTH_CLIENT_ID");
  if (!clienteSecreto) faltan.push("OAUTH_CLIENT_SECRET");
  if (secreto.length < LARGO_MINIMO_DE_LLAVE) faltan.push("SESSION_SECRET");
  if (correos.size === 0) faltan.push("ALLOWED_EMAILS");
  return faltan.length > 0 ? { faltan } : { clienteId, clienteSecreto, llave: new TextEncoder().encode(secreto), correos };
}

export function leerCookie(request: Request, nombre: string): string | null {
  for (const parte of (request.headers.get("cookie") ?? "").split(";")) {
    const igual = parte.indexOf("=");
    if (igual !== -1 && parte.slice(0, igual).trim() === nombre) return parte.slice(igual + 1).trim();
  }
  return null;
}

/** Cookie que solo viaja por HTTPS, que el código de la página no puede leer y que no acepta otro dominio. */
export function cookie(nombre: string, valor: string, segundos: number): string {
  return `${nombre}=${valor}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${segundos}`;
}

export function crearSesion(correo: string, llave: Uint8Array, segundos = DURACION_SESION): Promise<string> {
  const ahora = Math.floor(Date.now() / 1000);
  return new SignJWT({ email: correo.trim().toLowerCase() })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(EMISOR)
    .setAudience(AUDIENCIA)
    .setIssuedAt(ahora)
    .setExpirationTime(ahora + segundos)
    .sign(llave);
}

export async function decidirAcceso(request: Request, env: Env): Promise<Acceso> {
  const url = new URL(request.url);

  // Atajo para trabajar en el computador. Exige las dos cosas: la variable y que la dirección sea local.
  // En la plataforma publicada la dirección nunca es localhost, así que la variable sola no abre nada.
  const simulado = (env.DEV_EMAIL ?? "").trim().toLowerCase();
  if (simulado && LOCALES.has(url.hostname)) return { estado: "permitido", correo: simulado };

  const configuracion = leerConfiguracion(env);
  if ("faltan" in configuracion) return { estado: "sin_configurar", faltan: configuracion.faltan };

  const sesion = leerCookie(request, COOKIE_SESION);
  if (!sesion) return { estado: "sin_sesion" };

  let correo: string;
  try {
    const { payload } = await jwtVerify(sesion, configuracion.llave, { issuer: EMISOR, audience: AUDIENCIA, algorithms: ["HS256"] });
    correo = typeof payload.email === "string" ? payload.email : "";
  } catch (error) {
    return { estado: "sesion_invalida", motivo: error instanceof Error ? error.name : "desconocido" };
  }

  return correo && configuracion.correos.has(correo) ? { estado: "permitido", correo } : { estado: "no_autorizado" };
}
