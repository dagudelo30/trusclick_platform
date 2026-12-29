// «Qué se mueve»: los recién llegados y los más vendidos de cada país, sin filtros. Va por pasos, una consulta
// por llamada, igual que la captura de los cinco.
import config from "../../web/src/data/config.generated.json";
import { hoyEnColombia } from "./captura";
import { conectar } from "./dropkiller";
import { ahora, ErrorConexion, type Buscar } from "./oauth";
import type { Env } from "./tipos";

const c = config.exploracion;
const CANDADO = 120;
const INTENTOS = 6; // por la mañana, una consulta que falla siempre no se queda con todos los turnos

export const CLAVES: string[] = [
  ...c.paises.map((p) => `nuevos-${p.codigo}`),
  ...c.paises.map((p) => `vendidos-${p.codigo}`),
  ...Array.from({ length: c.tiktok_paginas }, (_, i) => `vendidos-US-${i}`),
];

export interface Explorado {
  puesto: number; pais: string; id: string; uuid: string; nombre: string; categoria: string | null; proveedor: string | null; familia: number | null;
  imagen: string | null; url: string | null; creado: string | null; precio: number | null; ventas_7d: number | null; ventas_30d: number | null; dudosas: number;
}

const texto = (x: unknown): string | null => (typeof x === "string" && x.trim() ? x.trim() : null);
const numero = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
const segura = (x: unknown): string | null => (typeof x === "string" && x.startsWith("https://") ? x : null);
const entero = (x: unknown): number | null => (numero(x) === null ? null : Math.round(numero(x) as number));

export function deDropi(p: Record<string, unknown>, pais: string): Omit<Explorado, "puesto"> | null {
  const [id, uuid, nombre] = [texto(p.externalId), texto(p.id), texto(p.name)];
  if (!id || !uuid || !nombre) return null;
  return {
    pais, id, uuid, nombre, categoria: texto(p.categorySlug), proveedor: texto(p.providerName), familia: numero(p.familyId), imagen: segura(p.primaryImageUrl), url: null,
    creado: texto(p.createdAt)?.slice(0, 10) ?? null, precio: numero(p.salePrice), ventas_7d: entero(p.soldUnitsLast7Days), ventas_30d: entero(p.soldUnitsLast30Days),
    dudosas: p.suspectedSalesAdjustment === true || p.salesConfidence === "low" ? 1 : 0,
  };
}

export function deTiktok(p: Record<string, unknown>): Omit<Explorado, "puesto"> | null {
  const [id, uuid, nombre] = [texto(p.productId), texto(p.id), texto(p.title)];
  if (!id || !uuid || !nombre) return null;
  const url = segura(p.productUrl);
  const precio = Number(texto(p.currentPrice) ?? "x");
  return {
    pais: "US", id, uuid, nombre, categoria: texto(p.categoryName), proveedor: texto(p.sellerName), familia: null,
    imagen: segura(p.coverBlobUrl) ?? (Array.isArray(p.imageUrls) ? segura(p.imageUrls[0]) : null), url: url && new URL(url).hostname.endsWith("tiktok.com") ? url : null,
    creado: null, precio: Number.isFinite(precio) ? precio : null, ventas_7d: entero(p.soldUnits7d), ventas_30d: entero(p.soldUnits30d), dudosas: p.suspectedSalesAdjustment === true ? 1 : 0,
  };
}

function consultaDe(clave: string, hoy: string): { herramienta: string; argumentos: Record<string, unknown>; leer: (p: Record<string, unknown>) => Omit<Explorado, "puesto"> | null } {
  const [tipo, pais, pagina] = clave.split("-");
  if (pais === "US") return { herramienta: "search_tiktok_products", argumentos: { sort: "salesVolume", limit: 100, page: Number(pagina) }, leer: deTiktok };
  const desde = new Date(Date.parse(`${hoy}T12:00:00Z`) - c.dias_recientes * 86_400_000).toISOString().slice(0, 10);
  return {
    herramienta: "search_products",
    argumentos: {
      countryCode: pais, platformType: "DROPI", status: "ACTIVE", sort: "soldUnitsLast7Days", order: "desc", limit: c.por_pagina, minSold7d: c.ventas_7d_minimas,
      ...(tipo === "nuevos" ? { createdAfter: desde } : {}),
    },
    leer: (p) => deDropi(p, pais),
  };
}

export interface Avance { fecha: string; hechas: number; total: number; error: string | null }

export async function leerAvance(env: Env, fecha: string): Promise<Avance> {
  const fila = await env.DB.prepare("SELECT sum(estado = 'lista') AS hechas, max(CASE WHEN estado = 'pendiente' THEN error END) AS error FROM exploraciones WHERE fecha = ?").bind(fecha).first<{ hechas: number | null; error: string | null }>();
  return { fecha, hechas: fila?.hechas ?? 0, total: CLAVES.length, error: fila?.error ?? null };
}

/** Hace la consulta que sigue de hoy. «insistir»: también las que ya fallaron muchas veces (cuando lo pide una persona). */
export async function avanzarExploracion(env: Env, buscar?: Buscar, insistir = false): Promise<Avance> {
  const fecha = hoyEnColombia();
  const vieja = new Date(Date.parse(`${fecha}T12:00:00Z`) - c.conservar_dias * 86_400_000).toISOString().slice(0, 10);
  const nueva = await env.DB.prepare("SELECT 1 AS si FROM exploraciones WHERE fecha = ? LIMIT 1").bind(fecha).first();
  if (!nueva) {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO exploraciones (fecha, clave, orden) SELECT ?, value, key FROM json_each(?) WHERE true ON CONFLICT (fecha, clave) DO NOTHING").bind(fecha, JSON.stringify(CLAVES)),
      env.DB.prepare("DELETE FROM explorados WHERE fecha < ?").bind(vieja),
      env.DB.prepare("DELETE FROM exploraciones WHERE fecha < ?").bind(vieja),
    ]);
  }
  const turno = await env.DB.prepare(
    `UPDATE exploraciones SET ocupada_hasta = ?1, intentos = intentos + 1 WHERE fecha = ?2 AND clave = (
       SELECT clave FROM exploraciones WHERE fecha = ?2 AND estado = 'pendiente' AND ocupada_hasta < ?3 AND intentos < ?4 ORDER BY intentos, orden LIMIT 1
     ) RETURNING clave`,
  ).bind(ahora() + CANDADO, fecha, ahora(), insistir ? 1_000 : INTENTOS).first<{ clave: string }>();
  if (!turno) return leerAvance(env, fecha);

  try {
    const { herramienta, argumentos, leer } = consultaDe(turno.clave, fecha);
    const cuerpo = (await (await conectar(env, { buscar })).consultar(herramienta, argumentos)) as { data?: unknown } | null;
    if (!Array.isArray(cuerpo?.data)) throw new ErrorConexion("respuesta_inesperada", turno.clave);
    const productos = (cuerpo.data as Record<string, unknown>[]).map(leer).filter((p) => p !== null).sort((a, b) => (b.ventas_7d ?? -1) - (a.ventas_7d ?? -1)).map((p, i) => ({ ...p, puesto: i + 1 }));
    const campos = "puesto, pais, id, uuid, nombre, categoria, proveedor, familia, imagen, url, creado, precio, ventas_7d, ventas_30d, dudosas";
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO explorados (fecha, clave, ${campos}) SELECT ?1, ?2, ${campos.split(", ").map((x) => `v ->> '${x}'`).join(", ")} FROM (SELECT value AS v FROM json_each(?3)) WHERE true ON CONFLICT DO NOTHING`).bind(fecha, turno.clave, JSON.stringify(productos)),
      env.DB.prepare("UPDATE exploraciones SET estado = 'lista', error = NULL, ocupada_hasta = 0 WHERE fecha = ? AND clave = ?").bind(fecha, turno.clave),
    ]);
  } catch (error) {
    const codigo = error instanceof ErrorConexion ? error.codigo : "base";
    await env.DB.prepare("UPDATE exploraciones SET error = ?, ocupada_hasta = 0 WHERE fecha = ? AND clave = ?").bind(codigo, fecha, turno.clave).run();
    throw error instanceof ErrorConexion ? error : new ErrorConexion("base", "exploración");
  }
  return leerAvance(env, fecha);
}

/** Qué día se puede mostrar: hoy si ya empezó; si no, el último que haya. */
export async function resumenExploracion(env: Env) {
  const hoy = hoyEnColombia();
  const ultima = await env.DB.prepare("SELECT fecha, json_group_array(clave) AS claves FROM exploraciones WHERE estado = 'lista' GROUP BY fecha ORDER BY fecha DESC LIMIT 1").bind().first<{ fecha: string; claves: string }>();
  return { hoy, avance: await leerAvance(env, hoy), fecha: ultima?.fecha ?? null, claves: ultima ? (JSON.parse(ultima.claves) as string[]) : [] };
}

/** Los productos de una consulta y, si son de otro país, los de Colombia que podrían ser el mismo. */
export async function leerExplorados(env: Env, fecha: string, clave: string) {
  const { results: productos } = await env.DB.prepare(
    "SELECT puesto, pais, id, uuid, nombre, categoria, proveedor, familia, imagen, url, creado, precio, ventas_7d, ventas_30d, dudosas FROM explorados WHERE fecha = ? AND clave = ? ORDER BY puesto",
  ).bind(fecha, clave).all();
  const deOtroPais = !clave.endsWith("-CO") && !clave.includes("-US");
  const enColombia = deOtroPais
    ? (await env.DB.prepare(
        `SELECT id, nombre, familia, costo, ventas_7d FROM catalogo_colombia WHERE fecha = (SELECT max(fecha) FROM catalogo_colombia)
         AND familia IN (SELECT familia FROM explorados WHERE fecha = ? AND clave = ? AND familia IS NOT NULL) ORDER BY ventas_7d DESC`,
      ).bind(fecha, clave).all()).results
    : [];
  return { productos, enColombia };
}
