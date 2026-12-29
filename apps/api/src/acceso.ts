// Quién puede entrar.
//
// Cloudflare Access va delante del Worker: pide el correo, envía un código y solo deja pasar a quien cumpla
// su política. Cada solicitud que deja pasar trae una sesión firmada por Access.
//
// Aun así, la plataforma está cerrada por defecto y comprueba por su cuenta. Solo deja pasar una solicitud
// cuando se cumplen las tres cosas:
//   1. El acceso está configurado: TEAM_DOMAIN, POLICY_AUD y ALLOWED_EMAILS existen y tienen forma válida.
//   2. La solicitud trae una sesión de Cloudflare Access firmada para esta aplicación y vigente.
//   3. El correo de esa sesión está en ALLOWED_EMAILS.
//
// El tercer punto repite a propósito lo que ya decide la política de Access: si alguien configura esa
// política demasiado amplia (por ejemplo, «cualquier correo de gmail.com»), la plataforma sigue cerrada.
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import type { Env } from "./tipos";

export type Acceso =
  | { estado: "permitido"; correo: string }
  | { estado: "sin_configurar"; faltan: string[] }
  | { estado: "sin_sesion" }
  | { estado: "sesion_invalida"; motivo: string }
  | { estado: "no_autorizado" };

export interface Configuracion {
  dominio: string;
  aud: string;
  correos: Set<string>;
}

const CABECERA = "cf-access-jwt-assertion";
const LOCALES = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** Acepta el dominio con o sin https:// y sin importar la barra final. Rechaza todo lo que no sea de Access. */
export function normalizarDominio(valor: string | undefined): string | null {
  const texto = (valor ?? "").trim().replace(/\/+$/, "");
  if (!texto) return null;
  let url: URL;
  try {
    url = new URL(texto.includes("://") ? texto : `https://${texto}`);
  } catch {
    return null;
  }
  const valido = url.protocol === "https:" && url.hostname.endsWith(".cloudflareaccess.com") && url.pathname === "/" && !url.port;
  return valido ? `https://${url.hostname}` : null;
}

export function leerCorreos(valor: string | undefined): Set<string> {
  const correos = (valor ?? "")
    .split(/[\s,;]+/)
    .map((c) => c.trim().toLowerCase())
    .filter((c) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c));
  return new Set(correos);
}

export function leerConfiguracion(env: Env): Configuracion | { faltan: string[] } {
  const dominio = normalizarDominio(env.TEAM_DOMAIN);
  const aud = (env.POLICY_AUD ?? "").trim();
  const correos = leerCorreos(env.ALLOWED_EMAILS);
  const faltan: string[] = [];
  if (!dominio) faltan.push("TEAM_DOMAIN");
  if (!aud) faltan.push("POLICY_AUD");
  if (correos.size === 0) faltan.push("ALLOWED_EMAILS");
  return faltan.length > 0 || !dominio ? { faltan } : { dominio, aud, correos };
}

// Las llaves públicas de Access se descargan una vez por instancia y jose las renueva cuando rotan.
const llavesPorDominio = new Map<string, JWTVerifyGetKey>();
function llavesDe(dominio: string): JWTVerifyGetKey {
  let llaves = llavesPorDominio.get(dominio);
  if (!llaves) {
    llaves = createRemoteJWKSet(new URL(`${dominio}/cdn-cgi/access/certs`));
    llavesPorDominio.set(dominio, llaves);
  }
  return llaves;
}

export interface Opciones {
  /** Solo para pruebas: llaves locales en lugar de las de Cloudflare. */
  llaves?: JWTVerifyGetKey;
}

export async function decidirAcceso(request: Request, env: Env, opciones: Opciones = {}): Promise<Acceso> {
  const url = new URL(request.url);

  // Atajo para trabajar en el computador. Exige las dos cosas: la variable y que la dirección sea local.
  // En la plataforma publicada la dirección nunca es localhost, así que la variable sola no abre nada.
  const simulado = (env.DEV_EMAIL ?? "").trim().toLowerCase();
  if (simulado && LOCALES.has(url.hostname)) return { estado: "permitido", correo: simulado };

  const configuracion = leerConfiguracion(env);
  if ("faltan" in configuracion) return { estado: "sin_configurar", faltan: configuracion.faltan };

  const token = request.headers.get(CABECERA);
  if (!token) return { estado: "sin_sesion" };

  let correo: string;
  try {
    const { payload } = await jwtVerify(token, opciones.llaves ?? llavesDe(configuracion.dominio), {
      issuer: configuracion.dominio,
      audience: configuracion.aud,
      algorithms: ["RS256"],
    });
    correo = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  } catch (error) {
    return { estado: "sesion_invalida", motivo: error instanceof Error ? error.name : "desconocido" };
  }

  return correo && configuracion.correos.has(correo) ? { estado: "permitido", correo } : { estado: "no_autorizado" };
}

/** Dirección que cierra la sesión de Access en este navegador. Null si el acceso no está configurado. */
export function direccionDeSalida(env: Env): string | null {
  const dominio = normalizarDominio(env.TEAM_DOMAIN);
  return dominio ? `${dominio}/cdn-cgi/access/logout` : null;
}
