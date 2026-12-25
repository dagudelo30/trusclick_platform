// Inicio de sesión con GitHub.
//
// GitHub comprueba la identidad (contraseña, segundo factor) y nos dice qué correos tiene verificados
// la persona. La plataforma solo decide si alguno de esos correos está en ALLOWED_EMAILS. El permiso que
// entrega GitHub se usa una vez para leer esos correos y se descarta: no se guarda ni se anota.
//
// Protecciones del intercambio: «state» contra solicitudes forjadas desde otro sitio y PKCE (S256) contra
// el robo del código de autorización. Los dos viajan en una cookie de diez minutos.
import { cookie, leerCookie, type Configuracion } from "./acceso";

export const COOKIE_ESTADO = "__Host-estado";
const AUTORIZAR = "https://github.com/login/oauth/authorize";
const CANJEAR = "https://github.com/login/oauth/access_token";
const CORREOS = "https://api.github.com/user/emails?per_page=100";
const VIGENCIA_DEL_ESTADO = 600;

export type Resultado =
  | { tipo: "entra"; correo: string }
  | { tipo: "no_autorizado" }
  | { tipo: "fallo"; motivo: "estado" | "rechazado" | "canje" | "correos" };

export interface Opciones {
  /** Solo para pruebas: respuestas simuladas de GitHub. */
  fetch?: typeof fetch;
}

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const aleatorio = () => base64url(crypto.getRandomValues(new Uint8Array(32)));
const retoDe = async (verificador: string) => base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verificador))));

/** Comparación que tarda lo mismo acierte o no. */
function iguales(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diferencia = 0;
  for (let i = 0; i < a.length; i++) diferencia |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diferencia === 0;
}

const direccionDeRetorno = (request: Request) => `${new URL(request.url).origin}/auth/callback`;

/** Paso 1: enviar a la persona a GitHub. */
export async function iniciar(request: Request, configuracion: Configuracion): Promise<Response> {
  const estado = aleatorio();
  const verificador = aleatorio();
  const destino = new URL(AUTORIZAR);
  destino.searchParams.set("client_id", configuracion.clienteId);
  destino.searchParams.set("redirect_uri", direccionDeRetorno(request));
  destino.searchParams.set("scope", "user:email");
  destino.searchParams.set("state", estado);
  destino.searchParams.set("code_challenge", await retoDe(verificador));
  destino.searchParams.set("code_challenge_method", "S256");
  // Al reintentar con otra cuenta, GitHub debe preguntar cuál en vez de reutilizar la que ya tiene abierta.
  if (new URL(request.url).searchParams.has("otra")) destino.searchParams.set("prompt", "select_account");
  return new Response(null, {
    status: 302,
    headers: { location: destino.toString(), "set-cookie": cookie(COOKIE_ESTADO, `${estado}.${verificador}`, VIGENCIA_DEL_ESTADO), "cache-control": "no-store" },
  });
}

/** Paso 2: GitHub devuelve a la persona con un código. Se canjea y se leen sus correos verificados. */
export async function completar(request: Request, configuracion: Configuracion, opciones: Opciones = {}): Promise<Resultado> {
  const pedir = opciones.fetch ?? fetch;
  const url = new URL(request.url);
  const [estado, verificador] = (leerCookie(request, COOKIE_ESTADO) ?? "").split(".");
  const recibido = url.searchParams.get("state") ?? "";
  if (!estado || !verificador || !iguales(estado, recibido)) return { tipo: "fallo", motivo: "estado" };

  const codigo = url.searchParams.get("code");
  if (url.searchParams.has("error") || !codigo) return { tipo: "fallo", motivo: "rechazado" };

  let permiso: string;
  try {
    const respuesta = await pedir(CANJEAR, {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json", "user-agent": "trusclick-plataforma" },
      body: JSON.stringify({
        client_id: configuracion.clienteId,
        client_secret: configuracion.clienteSecreto,
        code: codigo,
        redirect_uri: direccionDeRetorno(request),
        code_verifier: verificador,
      }),
    });
    const datos = (await respuesta.json()) as { access_token?: unknown };
    if (!respuesta.ok || typeof datos.access_token !== "string" || !datos.access_token) return { tipo: "fallo", motivo: "canje" };
    permiso = datos.access_token;
  } catch {
    return { tipo: "fallo", motivo: "canje" };
  }

  let verificados: string[];
  try {
    const respuesta = await pedir(CORREOS, {
      headers: { authorization: `Bearer ${permiso}`, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", "user-agent": "trusclick-plataforma" },
    });
    const lista = (await respuesta.json()) as unknown;
    if (!respuesta.ok || !Array.isArray(lista)) return { tipo: "fallo", motivo: "correos" };
    verificados = lista
      .filter((c): c is { email: string; verified: true } => typeof c === "object" && c !== null && (c as { verified?: unknown }).verified === true && typeof (c as { email?: unknown }).email === "string")
      .map((c) => c.email.trim().toLowerCase());
  } catch {
    return { tipo: "fallo", motivo: "correos" };
  }

  const correo = verificados.find((c) => configuracion.correos.has(c));
  return correo ? { tipo: "entra", correo } : { tipo: "no_autorizado" };
}
