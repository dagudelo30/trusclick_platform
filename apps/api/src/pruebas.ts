// Utilidades de prueba: entorno falso, sesiones firmadas y un GitHub simulado.
import { cookie, COOKIE_SESION, crearSesion } from "./acceso";
import { COOKIE_ESTADO } from "./github";
import type { Env } from "./tipos";

export const SECRETO = "llave-de-prueba-con-mas-de-treinta-y-dos-caracteres";
export const LLAVE = new TextEncoder().encode(SECRETO);
export const BASE = "https://control.ejemplo.workers.dev";

export const CONFIGURADO: Partial<Env> = {
  OAUTH_CLIENT_ID: "cliente-de-prueba",
  OAUTH_CLIENT_SECRET: "secreto-de-prueba",
  SESSION_SECRET: SECRETO,
  ALLOWED_EMAILS: "socio@ejemplo.test, Otra.Socia@ejemplo.test",
};

/** Entorno falso: registra qué se le pidió a los archivos estáticos y responde la consulta de tablas. */
export function entorno(extra: Partial<Env> = {}, tablas: number | Error = 16) {
  const pedidos: string[] = [];
  const env = {
    ASSETS: {
      fetch: async (request: Request) => {
        pedidos.push(new URL(request.url).pathname);
        return new Response("<!doctype html><title>Trusclick</title>", { headers: { "content-type": "text/html; charset=utf-8" } });
      },
    },
    DB: {
      prepare: () => ({
        first: async () => {
          if (tablas instanceof Error) throw tablas;
          return { n: tablas };
        },
      }),
    },
    ...extra,
  } as unknown as Env;
  return { env, pedidos };
}

/** Solicitud con las cookies indicadas. */
export function pedir(ruta: string, cookies: Record<string, string> = {}, opciones: { base?: string; metodo?: string } = {}) {
  const cabecera = Object.entries(cookies).map(([n, v]) => `${n}=${v}`).join("; ");
  return new Request((opciones.base ?? BASE) + ruta, { method: opciones.metodo ?? "GET", headers: cabecera ? { cookie: cabecera } : {} });
}

export const conSesion = async (correo = "socio@ejemplo.test", llave = LLAVE, segundos?: number) => ({ [COOKIE_SESION]: await crearSesion(correo, llave, segundos) });
export const conEstado = (estado = "estado-de-prueba", verificador = "verificador-de-prueba") => ({ [COOKIE_ESTADO]: `${estado}.${verificador}` });

/** Valor de una cookie que la respuesta manda guardar, o null. Una cookie retirada vuelve como cadena vacía. */
export function cookieDe(respuesta: Response, nombre: string): string | null {
  for (const linea of respuesta.headers.getSetCookie()) {
    if (linea.startsWith(`${nombre}=`)) return linea.slice(nombre.length + 1).split(";")[0];
  }
  return null;
}

export const atributosDe = (respuesta: Response, nombre: string) => respuesta.headers.getSetCookie().find((l) => l.startsWith(`${nombre}=`)) ?? "";

export interface GitHubSimulado {
  fetch: typeof fetch;
  llamadas: { url: string; cuerpo: Record<string, string> | null; autorizacion: string | null }[];
}

/** GitHub de mentira: canjea cualquier código por un permiso y devuelve la lista de correos indicada. */
export function github(correos: { email: string; verified: boolean }[], fallos: { canje?: boolean; correos?: boolean } = {}): GitHubSimulado {
  const llamadas: GitHubSimulado["llamadas"] = [];
  const simulado = async (entrada: RequestInfo | URL, inicio?: RequestInit) => {
    const url = String(entrada);
    const cabeceras = new Headers(inicio?.headers);
    llamadas.push({ url, cuerpo: typeof inicio?.body === "string" ? JSON.parse(inicio.body) : null, autorizacion: cabeceras.get("authorization") });
    if (url.startsWith("https://github.com/login/oauth/access_token")) {
      return fallos.canje ? Response.json({ error: "bad_verification_code" }) : Response.json({ access_token: "permiso-de-prueba", token_type: "bearer", scope: "user:email" });
    }
    if (url.startsWith("https://api.github.com/user/emails")) {
      return fallos.correos ? Response.json({ message: "Bad credentials" }, { status: 401 }) : Response.json(correos);
    }
    return new Response("no simulado", { status: 500 });
  };
  return { fetch: simulado as typeof fetch, llamadas };
}

export { cookie, COOKIE_ESTADO, COOKIE_SESION };
