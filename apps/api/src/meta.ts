// La API de anuncios de Meta. El token es del usuario del sistema «trusclick» y vive como secreto del Worker.
// Aquí solo está cómo pedirle algo y cómo entender lo que responde. Qué se le pide está en campanas.ts.
import { ANUNCIOS } from "../../web/src/lib/anuncios";
import { direccionSegura, type Buscar } from "./oauth";
import type { Env } from "./tipos";

export type CodigoMeta = "sin_meta" | "token_malo" | "app_en_desarrollo" | "sin_ciclo_de_vida" | "sin_permiso" | "limite" | "ya_no_esta" | "meta_rechazo" | "meta_dudoso";
export type RespuestaDeMeta = { cuerpo: Record<string, unknown> } | { codigo: CodigoMeta; detalle?: string };

/** Otra dirección solo se acepta si es local: sirve para probar contra un servicio simulado. */
function direccion(env: Env): string {
  const otra = direccionSegura(env.META_LOCAL);
  return otra?.startsWith("http://") ? otra : `https://graph.facebook.com/${ANUNCIOS.version_api}`;
}

interface ErrorDeMeta { message?: string; code?: number; error_subcode?: number; error_user_title?: string; error_user_msg?: string; is_transient?: boolean }

const SIN_CICLO = [1870252, 1870253, 1870258]; // la cuenta todavía no acepta la estrategia de ciclo de vida
const POR_MINUTO = [4, 17, 32, 613]; // y los 80000 a 80014
export function codigoDeMeta(estado: number, e: ErrorDeMeta): CodigoMeta {
  const codigo = e.code ?? 0;
  if (codigo === 190 || codigo === 102) return "token_malo";
  if (e.error_subcode === 1885183) return "app_en_desarrollo";
  if (SIN_CICLO.some((x) => x === codigo || x === e.error_subcode)) return "sin_ciclo_de_vida";
  if (POR_MINUTO.includes(codigo) || (codigo >= 80_000 && codigo <= 80_014)) return "limite";
  if (codigo === 100 && e.error_subcode === 33) return "ya_no_esta";
  if (codigo === 3 || codigo === 10 || (codigo >= 200 && codigo <= 299)) return "sin_permiso";
  return e.is_transient === true || estado >= 500 ? "meta_dudoso" : "meta_rechazo";
}

const texto = (v: unknown): string => (typeof v === "string" ? v : JSON.stringify(v));

/** «datos» presente es una escritura. El token va en el encabezado: nunca en la dirección, que queda en los registros. */
export async function pedirAMeta(env: Env, buscar: Buscar, ruta: string, datos?: Record<string, unknown>, consulta: Record<string, string> = {}): Promise<RespuestaDeMeta> {
  const token = env.META_ACCESS_TOKEN?.trim();
  if (!token) return { codigo: "sin_meta" };
  const formulario = new FormData();
  for (const [k, v] of Object.entries(datos ?? {})) formulario.set(k, texto(v));
  const parametros = new URLSearchParams(consulta).toString();
  const r = await buscar(`${direccion(env)}/${ruta}${parametros ? `?${parametros}` : ""}`, { headers: { authorization: `Bearer ${token}` }, ...(datos ? { method: "POST", body: formulario } : {}) }).catch(() => null);
  const cuerpo = r ? ((await r.json().catch(() => null)) as Record<string, unknown> | null) : null;
  if (r?.ok && cuerpo && !cuerpo.error) return { cuerpo };
  const e = (cuerpo?.error ?? null) as ErrorDeMeta | null;
  const codigo = r && e ? codigoDeMeta(r.status, e) : "meta_dudoso";
  console.warn(`Meta: ${datos ? "escribir" : "leer"} ${ruta.replace(/\d{5,}/g, "…")}, ${r?.status ?? "sin respuesta"}, ${codigo}${e ? `, ${e.code ?? "?"}/${e.error_subcode ?? "?"}` : ""}`);
  const detalle = e ? [e.error_user_title, e.error_user_msg ?? e.message].filter(Boolean).join(": ").slice(0, 400) : "";
  return { codigo, ...(detalle ? { detalle } : {}) };
}
