// Dropi, directo: existencias, costo y envío de un producto. Lo de este archivo solo lee; las órdenes están en pedidos.ts.
import { decode } from "@toon-format/toon";
import config from "../../web/src/data/config.generated.json";
import type { EnvioACiudad, Verificacion } from "../../web/src/lib/dropi";
import { dropkiller } from "./dropkiller";
import { traerFoto, type FotoTraida } from "./fotos";
import { ErrorConexion, type Buscar } from "./oauth";
import { crearServicio, type Consultas } from "./servicio";
import type { Env } from "./tipos";

const { ciudades, conservar_dias } = config.dropi;

export const dropi = crearServicio({
  fuente: "dropi",
  nombre: "Dropi",
  mcp: "https://mcp.dropi.co/mcp",
  local: (env) => env.DROPI_LOCAL,
  // «create_order» despacha un paquete de verdad: solo la usa pedidos.ts, cuando un socio lo confirma en la pantalla.
  permitidas: new Set(["list_products", "quote_shipping", "get_customer_fingerprint_profile", "create_order", "get_order", "list_orders"]),
  leer: (texto) => decode(texto), // Dropi responde en TOON, una tabla de texto más corta que JSON
  async comprobar(consultas) {
    const r = (await consultas.consultar("list_products", { page_size: 1 })) as { currency?: unknown };
    if (r.currency !== "COP") throw new ErrorConexion("otro_pais");
  },
});

const numero = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
const lista = (x: unknown): Record<string, unknown>[] => (Array.isArray(x) ? x.filter((v) => typeof v === "object" && v !== null) : []);

/** Dropi solo busca por un pedazo exacto del nombre: primero completo y después por su palabra más larga. */
export async function encontrar(consultas: Consultas, id: string, nombre: string): Promise<Record<string, unknown> | null> {
  const larga = nombre.split(/[^\p{L}\p{N}]+/u).sort((a, b) => b.length - a.length)[0];
  for (const [search, page_size] of [[nombre.trim(), 20], [larga, 100]] as const) {
    if (!search) continue;
    const r = (await consultas.consultar("list_products", { search, page_size, get_stock: true })) as { items?: unknown };
    const p = lista(r.items).find((x) => String(x.id) === id);
    if (p) return p;
  }
  return null;
}

/** En un producto con tallas o colores el stock general viene en 0: el que cuenta es el de sus variantes. */
export function leerProducto(p: Record<string, unknown>) {
  const variantes = lista(p.variations).map((v) => ({ id: numero(v.id), stock: numero(v.stock) ?? 0, costo: numero(v.sale_price), sugerido: numero(v.suggested_price) }));
  const costos = variantes.map((v) => v.costo).filter((x) => x !== null);
  return {
    nombre: String(p.name ?? ""),
    costo: costos.length > 0 ? Math.max(...costos) : numero(p.sale_price), // el más caro: así la cuenta no se queda corta
    sugerido: numero(p.suggested_price) ?? variantes[0]?.sugerido ?? null,
    stock: variantes.length > 0 ? variantes.reduce((s, v) => s + v.stock, 0) : numero(p.stock),
    variantes: variantes.length,
    agotadas: variantes.filter((v) => v.stock === 0).length,
    para_cotizar: variantes.sort((a, b) => b.stock - a.stock)[0]?.id ?? null,
  };
}

export function leerCotizacion(ciudad: string, cuerpo: unknown): EnvioACiudad {
  const todas = lista((cuerpo as { carriers?: unknown } | null)?.carriers).map((c) => ({ nombre: String(c.carrier ?? ""), valor: numero(c.shipping_cost), motivo: typeof c.error === "string" ? c.error : null }));
  const cotizan = todas.filter((c) => c.valor !== null && c.valor > 0).sort((a, b) => (a.valor as number) - (b.valor as number));
  return { ciudad, minimo: cotizan[0]?.valor ?? null, maximo: cotizan.at(-1)?.valor ?? null, transportadora: cotizan[0]?.nombre ?? null, cotizan: cotizan.length, motivo: cotizan.length > 0 ? null : (todas.find((c) => c.motivo)?.motivo ?? null) };
}

async function cotizar(consultas: Consultas, ciudad: (typeof ciudades)[number], producto: Record<string, unknown>): Promise<EnvioACiudad> {
  try {
    return leerCotizacion(ciudad.nombre, await consultas.consultar("quote_shipping", { cash_on_delivery: true, destination_city: { id: ciudad.id, dane_code: ciudad.dane, zip_code: null }, products: [producto] }));
  } catch (error) {
    // Si nadie cotiza, Dropi lo marca como error pero igual manda la tabla con los motivos.
    if (!(error instanceof ErrorConexion) || error.codigo !== "herramienta_fallo") throw error;
    let cuerpo: unknown = null;
    try {
      cuerpo = decode(error.respuesta);
    } catch {
      // Era solo un mensaje.
    }
    return leerCotizacion(ciudad.nombre, cuerpo);
  }
}

/** El nombre sale de la base, no de la pantalla. null si el producto nunca pasó por la lista. */
async function nombreDe(env: Env, producto: string): Promise<string | null> {
  const fila = await env.DB.prepare(`SELECT nombre FROM (SELECT nombre, fecha FROM candidatos WHERE id = ?1 UNION ALL SELECT datos ->> 'nombre', fecha FROM decisiones WHERE producto = ?1) WHERE nombre IS NOT NULL ORDER BY fecha DESC LIMIT 1`)
    .bind(producto).first<{ nombre: string }>();
  return fila?.nombre ?? null;
}

export async function verificar(env: Env, producto: string, precio: number, autor: string, buscar?: Buscar): Promise<Verificacion | null> {
  const nombre = await nombreDe(env, producto);
  if (!nombre) return null;
  const consultas = await dropi.conectar(env, { buscar });
  const encontrado = await encontrar(consultas, producto, nombre);
  const envios: EnvioACiudad[] = [];
  const { para_cotizar, ...datos } = encontrado ? leerProducto(encontrado) : { nombre, costo: null, sugerido: null, stock: null, variantes: 0, agotadas: 0, para_cotizar: null };
  if (encontrado) {
    const pedido = { id: Number(producto), type: datos.variantes > 0 ? "VARIABLE" : "SIMPLE", quantity: 1, price: precio, variation_id: para_cotizar };
    for (const ciudad of ciudades) envios.push(await cotizar(consultas, ciudad, pedido)); // de a una, para no llenar a Dropi de solicitudes
  }
  const verificacion: Verificacion = { producto, encontrado: encontrado !== null, ...datos, precio, envios, fecha: new Date().toISOString() };
  await env.DB.batch([
    env.DB.prepare("DELETE FROM verificaciones_dropi WHERE fecha < ?").bind(new Date(Date.now() - conservar_dias * 86_400_000).toISOString()),
    env.DB.prepare("INSERT INTO verificaciones_dropi (producto, datos, autor, fecha) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (producto) DO UPDATE SET datos = ?2, autor = ?3, fecha = ?4").bind(producto, JSON.stringify(verificacion), autor, verificacion.fecha),
  ]);
  return verificacion;
}

export async function leerVerificaciones(env: Env): Promise<Verificacion[]> {
  const { results } = await env.DB.prepare("SELECT datos FROM verificaciones_dropi ORDER BY fecha DESC LIMIT 200").bind().all<{ datos: string }>();
  return results.map((f) => JSON.parse(f.datos) as Verificacion);
}

const FOTOS = "https://d39ru7awumhhs2.cloudfront.net/"; // donde Dropi guarda las fotos del catálogo

export async function buscarProductos(env: Env, texto: string, buscar?: Buscar) {
  const consultas = await dropi.conectar(env, { buscar });
  const r = (await consultas.consultar("list_products", { search: texto, page_size: 40, get_stock: true })) as { items?: unknown };
  return lista(r.items).map((p) => {
    const { nombre, costo, stock } = leerProducto(p);
    const foto = lista(p.gallery).map((g) => String(g.urlS3 ?? "")).find((u) => u.startsWith(FOTOS)) ?? null;
    return { id: String(p.id), nombre, costo, stock, foto };
  });
}

const COPIAS = "https://cdndropkiller.com/"; // DropKiller guarda su copia de las mismas fotos

/** La misma foto, desde DropKiller. Gasta una consulta de su cupo, así que solo se usa si Dropi no la entrega. */
async function copiaEnDropkiller(env: Env, producto: string, nombre: string, buscar?: Buscar): Promise<string | null> {
  const consultas = await dropkiller.conectar(env, { buscar });
  const r = (await consultas.consultar("search_products", { countryCode: "CO", platformType: "DROPI", q: nombre, limit: 30 })) as { data?: unknown };
  const foto = lista(r.data).find((p) => String(p.externalId) === producto)?.primaryImageUrl;
  return typeof foto === "string" && URL.canParse(foto) && new URL(foto).href.startsWith(COPIAS) ? new URL(foto).href : null;
}

/** Solo fotos del catálogo: cualquier otra dirección se rechaza. */
export async function fotoDeProducto(env: Env, p: { direccion: string; producto: string; nombre: string }, buscar: Buscar = (d, o) => fetch(d, o)): Promise<FotoTraida> {
  if (!URL.canParse(p.direccion) || !new URL(p.direccion).href.startsWith(FOTOS)) return { detalle: "la dirección no es del catálogo de Dropi" };
  const directa = await traerFoto(buscar, new URL(p.direccion).href);
  if ("respuesta" in directa || !/^\d{1,12}$/.test(p.producto) || p.nombre.trim().length < 3) return directa;
  const copia = await copiaEnDropkiller(env, p.producto, p.nombre.slice(0, 120), buscar).catch(() => null);
  if (!copia) return { detalle: `Dropi: ${directa.detalle}; DropKiller no tiene copia` };
  const respaldo = await traerFoto(buscar, copia);
  return "respuesta" in respaldo ? respaldo : { detalle: `Dropi: ${directa.detalle}; DropKiller: ${respaldo.detalle}` };
}
