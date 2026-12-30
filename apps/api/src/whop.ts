// Whop: cobra por adelantado. La llave es de la cuenta «Trusclick Internacional» y solo la conoce este Worker; la tienda
// pública le pide los enlaces por dentro (entrada.ts). A Whop no se le manda nada del cliente, solo el número del pedido.
import { PAGOS } from "../../web/src/lib/tienda";
import { direccionSegura, type Buscar } from "./oauth";
import type { Env } from "./tipos";

export type CodigoWhop = "sin_whop" | "whop_llave" | "whop_permiso" | "whop_ocupado" | "whop_fallo";
export type RespuestaDeWhop = { cuerpo: Record<string, unknown> } | { codigo: CodigoWhop; detalle?: string };

export async function pedirAWhop(env: Env, buscar: Buscar, ruta: string, datos?: unknown, unica?: string): Promise<RespuestaDeWhop> {
  const llave = env.WHOP_API_KEY?.trim();
  if (!llave) return { codigo: "sin_whop" };
  const otra = direccionSegura(env.WHOP_LOCAL); // solo una dirección local, para probar contra un servicio simulado
  const base = otra?.startsWith("http://") ? otra : "https://api.whop.com/api/v1";
  const encabezados = { authorization: `Bearer ${llave}`, "api-version-date": PAGOS.version_api, ...(datos ? { "content-type": "application/json" } : {}), ...(unica ? { "idempotency-key": unica } : {}) };
  const r = await buscar(`${base}${ruta}`, { headers: encabezados, ...(datos ? { method: "POST", body: JSON.stringify(datos) } : {}) }).catch(() => null);
  const cuerpo = r ? ((await r.json().catch(() => null)) as Record<string, unknown> | null) : null;
  if (r?.ok && cuerpo) return { cuerpo };
  const codigo: CodigoWhop = !r || r.status === 429 || r.status >= 500 ? "whop_ocupado" : r.status === 401 ? "whop_llave" : r.status === 403 ? "whop_permiso" : "whop_fallo";
  const e = (cuerpo?.error ?? cuerpo) as { message?: unknown } | null;
  console.warn(`Whop: ${ruta.split("?")[0]}, ${r?.status ?? "sin respuesta"}, ${codigo}`);
  return { codigo, ...(typeof e?.message === "string" && e.message ? { detalle: e.message.slice(0, 200) } : {}) };
}
