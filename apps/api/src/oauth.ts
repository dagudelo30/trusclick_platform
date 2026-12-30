// Autorización de un servidor MCP, según su especificación (2025-11-25): se descubre dónde autoriza el
// servicio, la plataforma se registra como cliente y la persona aprueba en la página del servicio. La
// contraseña se escribe allá; aquí solo llegan permisos. No sabe nada de cada servicio ni de la base.
import { aleatorio, huella } from "./cifrado";

/** Los textos para la persona están en apps/web/src/lib/conexion.ts. */
export type Codigo =
  | "sin_llave" | "sin_conectar" | "sin_respuesta" | "respuesta_inesperada" | "sin_registro" | "sin_pkce"
  | "cancelada" | "autorizacion_vencida" | "rechazada" | "sin_renovacion" | "permiso_vencido" | "ocupada"
  | "sin_plan" | "sin_cupo" | "herramienta_fallo" | "otro_pais" | "base";

export class ErrorConexion extends Error {
  /** «respuesta» es lo que dijo la herramienta al fallar. No va en el mensaje, para que no llegue a los registros. */
  constructor(readonly codigo: Codigo, detalle = "", readonly respuesta = "") {
    super(detalle ? `${codigo}: ${detalle}` : codigo);
    this.name = "ErrorConexion";
  }
}

export type Buscar = (direccion: string, opciones?: RequestInit) => Promise<Response>;

export interface Servidor { recurso: string; emisor: string; autorizar: string; permisos: string; registro: string; revocar: string | null; alcance: string | null; metodos: string[] }
export interface Cliente { id: string; secreto: string | null; metodo: string }
export interface Permisos { acceso: string; renovacion: string | null; vence: number }

const ESPERA_MS = 20_000;
const LOCALES = new Set(["localhost", "127.0.0.1"]);
export const ahora = () => Math.floor(Date.now() / 1000);

/** Solo https. La excepción es el computador, para probar contra un servicio simulado. */
export function direccionSegura(valor: unknown): string | null {
  if (typeof valor !== "string") return null;
  try {
    const url = new URL(valor);
    return url.protocol === "https:" || (url.protocol === "http:" && LOCALES.has(url.hostname)) ? url.href : null;
  } catch {
    return null;
  }
}

export async function pedirA(buscar: Buscar, direccion: string, opciones: RequestInit = {}): Promise<Response> {
  try {
    // «manual»: un permiso nunca sigue una redirección hacia otra dirección.
    return await buscar(direccion, { ...opciones, redirect: "manual", signal: AbortSignal.timeout(ESPERA_MS) });
  } catch {
    throw new ErrorConexion("sin_respuesta");
  }
}

type Objeto = Record<string, unknown>;
const esObjeto = (x: unknown): x is Objeto => typeof x === "object" && x !== null && !Array.isArray(x);
const textos = (x: unknown): string[] => (Array.isArray(x) ? x.filter((v): v is string => typeof v === "string") : []);

async function leerJson(r: Response): Promise<Objeto | null> {
  const cuerpo: unknown = await r.json().catch(() => null);
  return esObjeto(cuerpo) ? cuerpo : null;
}

async function primero(buscar: Buscar, direcciones: (string | null)[]): Promise<Objeto | null> {
  for (const direccion of direcciones) {
    if (!direccion) continue;
    const r = await pedirA(buscar, direccion, { headers: { accept: "application/json" } });
    const cuerpo = r.ok ? await leerJson(r) : null;
    if (cuerpo) return cuerpo;
  }
  return null;
}

const delReto = (reto: string, nombre: string) => new RegExp(`(?:^|[\\s,])${nombre}="([^"]*)"`, "i").exec(reto)?.[1] ?? null;

export async function descubrir(buscar: Buscar, mcp: string): Promise<Servidor> {
  const url = new URL(mcp);
  // 1. Una solicitud sin permiso: la respuesta 401 dice dónde está la ficha del recurso.
  const sinPermiso = await pedirA(buscar, mcp, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 0, method: "ping" }),
  });
  await sinPermiso.body?.cancel();
  if (sinPermiso.status >= 500) throw new ErrorConexion("sin_respuesta", `estado ${sinPermiso.status}`);
  const reto = sinPermiso.headers.get("www-authenticate") ?? "";

  // 2. La ficha del recurso dice quién autoriza.
  const ficha = await primero(buscar, [
    direccionSegura(delReto(reto, "resource_metadata")),
    `${url.origin}/.well-known/oauth-protected-resource${url.pathname}`,
    `${url.origin}/.well-known/oauth-protected-resource`,
  ]);
  const recurso = direccionSegura(ficha?.resource) ? String(ficha?.resource) : mcp;
  if (new URL(recurso).origin !== url.origin) throw new ErrorConexion("respuesta_inesperada", "recurso de otro sitio");
  const emisor = new URL(direccionSegura(textos(ficha?.authorization_servers)[0]) ?? url.origin);

  // 3. La ficha de quien autoriza trae las direcciones.
  const ruta = emisor.pathname.replace(/\/+$/, "");
  const datos = await primero(buscar, [
    `${emisor.origin}/.well-known/oauth-authorization-server${ruta}`,
    `${emisor.origin}/.well-known/openid-configuration${ruta}`,
    ruta ? `${emisor.origin}${ruta}/.well-known/openid-configuration` : null,
  ]);
  const autorizar = direccionSegura(datos?.authorization_endpoint);
  const permisos = direccionSegura(datos?.token_endpoint);
  if (!datos || !autorizar || !permisos) throw new ErrorConexion("respuesta_inesperada", "sin ficha de autorización");
  if (!textos(datos.code_challenge_methods_supported).includes("S256")) throw new ErrorConexion("sin_pkce");
  const registro = direccionSegura(datos.registration_endpoint);
  if (!registro) throw new ErrorConexion("sin_registro");

  // Sin «offline_access» algunos servicios (Clerk entre ellos) no entregan permiso de renovación.
  const pedidos = delReto(reto, "scope")?.split(/\s+/).filter(Boolean) ?? textos(ficha?.scopes_supported);
  if (textos(datos.scopes_supported).includes("offline_access") && !pedidos.includes("offline_access")) pedidos.push("offline_access");

  return {
    recurso, autorizar, permisos, registro,
    emisor: typeof datos.issuer === "string" ? datos.issuer : emisor.origin,
    revocar: direccionSegura(datos.revocation_endpoint),
    alcance: pedidos.length > 0 ? pedidos.join(" ") : null,
    metodos: textos(datos.token_endpoint_auth_methods_supported),
  };
}

export async function registrar(buscar: Buscar, servidor: Servidor, regreso: string): Promise<Cliente> {
  const metodo = ["none", "client_secret_post", "client_secret_basic"].find((m) => servidor.metodos.includes(m)) ?? "none";
  const r = await pedirA(buscar, servidor.registro, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      client_name: "Trusclick Master Control",
      redirect_uris: [regreso],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: metodo,
      ...(servidor.alcance ? { scope: servidor.alcance } : {}),
    }),
  });
  const cuerpo = r.ok ? await leerJson(r) : null;
  if (typeof cuerpo?.client_id !== "string") throw new ErrorConexion("sin_registro", `estado ${r.status}`);
  return {
    id: cuerpo.client_id,
    secreto: typeof cuerpo.client_secret === "string" ? cuerpo.client_secret : null,
    metodo: typeof cuerpo.token_endpoint_auth_method === "string" ? cuerpo.token_endpoint_auth_method : metodo,
  };
}

export interface Pendiente { servidor: Servidor; cliente: Cliente; verificador: string; regreso: string }

export async function prepararAutorizacion(servidor: Servidor, cliente: Cliente, regreso: string) {
  const estado = aleatorio();
  const verificador = aleatorio(48);
  const ir = new URL(servidor.autorizar);
  const datos: Record<string, string | null> = {
    response_type: "code", client_id: cliente.id, redirect_uri: regreso, state: estado, scope: servidor.alcance,
    code_challenge: await huella(verificador), code_challenge_method: "S256", resource: servidor.recurso,
  };
  for (const [nombre, valor] of Object.entries(datos)) if (valor) ir.searchParams.set(nombre, valor);
  return { ir: ir.href, estado, pendiente: { servidor, cliente, verificador, regreso } satisfies Pendiente };
}

async function pedirPermisos(buscar: Buscar, servidor: Servidor, cliente: Cliente, datos: Record<string, string>): Promise<Permisos> {
  const cuerpo = new URLSearchParams({ ...datos, resource: servidor.recurso });
  const cabeceras: Record<string, string> = { "content-type": "application/x-www-form-urlencoded", accept: "application/json" };
  if (cliente.secreto && cliente.metodo === "client_secret_basic") {
    cabeceras.authorization = `Basic ${btoa(`${encodeURIComponent(cliente.id)}:${encodeURIComponent(cliente.secreto)}`)}`;
  } else {
    cuerpo.set("client_id", cliente.id);
    if (cliente.secreto && cliente.metodo !== "none") cuerpo.set("client_secret", cliente.secreto);
  }
  const r = await pedirA(buscar, servidor.permisos, { method: "POST", headers: cabeceras, body: cuerpo.toString() });
  if (r.status >= 500 || r.status === 429) throw new ErrorConexion("sin_respuesta", `estado ${r.status}`);
  const respuesta = await leerJson(r);
  if (!r.ok) {
    const anulado = ["invalid_grant", "invalid_client", "unauthorized_client"].includes(String(respuesta?.error));
    throw new ErrorConexion(anulado ? "permiso_vencido" : "respuesta_inesperada", `estado ${r.status}`);
  }
  if (typeof respuesta?.access_token !== "string" || !respuesta.access_token) throw new ErrorConexion("respuesta_inesperada", "sin permiso");
  const duracion = typeof respuesta.expires_in === "number" && respuesta.expires_in > 0 ? respuesta.expires_in : 3600;
  return {
    acceso: respuesta.access_token,
    renovacion: typeof respuesta.refresh_token === "string" && respuesta.refresh_token ? respuesta.refresh_token : null,
    vence: ahora() + duracion,
  };
}

export const canjear = (buscar: Buscar, p: Pendiente, codigo: string) =>
  pedirPermisos(buscar, p.servidor, p.cliente, { grant_type: "authorization_code", code: codigo, redirect_uri: p.regreso, code_verifier: p.verificador });

/** Si el servicio no manda un permiso de renovación nuevo, sigue valiendo el que se usó. */
export async function renovar(buscar: Buscar, servidor: Servidor, cliente: Cliente, renovacion: string): Promise<Permisos> {
  const nuevos = await pedirPermisos(buscar, servidor, cliente, { grant_type: "refresh_token", refresh_token: renovacion });
  return { ...nuevos, renovacion: nuevos.renovacion ?? renovacion };
}

/** Avisa al servicio que el permiso ya no se usa. Si no responde, igual se borra de aquí. */
export async function anular(buscar: Buscar, servidor: Servidor, cliente: Cliente, permiso: string): Promise<void> {
  if (!servidor.revocar) return;
  const cuerpo = new URLSearchParams({ token: permiso, client_id: cliente.id });
  if (cliente.secreto) cuerpo.set("client_secret", cliente.secreto);
  await pedirA(buscar, servidor.revocar, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: cuerpo.toString() }).catch(() => null);
}
