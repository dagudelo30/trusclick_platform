// Captura diaria: recorre el catálogo de Dropi Colombia en DropKiller, una página por llamada, y guarda los
// que pasan los filtros. Va por pasos porque el plan gratuito de Cloudflare da 10 ms de procesador por corrida.
// Si un paso falla, el siguiente intento retoma desde la misma página.
import config from "../../web/src/data/config.generated.json";
import { filtrar, type Candidato } from "../../web/src/lib/seleccion";
import { conectar } from "./dropkiller";
import { ahora, ErrorConexion, type Buscar } from "./oauth";
import type { Env } from "./tipos";

const { consulta } = config.seleccion_diaria;
const CANDADO = 120;

export interface Corrida { fecha: string; estado: "en_curso" | "lista"; paginas: number; cursor: string | null; total: number | null; revisados: number; descartes: string; error: string | null; inicio: string; fin: string | null }

/** La fecha en Colombia, que no cambia de hora en el año. */
export const hoyEnColombia = (momento = Date.now()): string => new Date(momento - 5 * 3_600_000).toISOString().slice(0, 10);

export const leerCorrida = (env: Env, fecha: string) => env.DB.prepare("SELECT * FROM corridas WHERE fecha = ?").bind(fecha).first<Corrida>();

interface Pagina { data: Record<string, unknown>[]; pagination: { total?: unknown; hasNext?: unknown; nextCursor?: unknown } }
function validarPagina(cuerpo: unknown): Pagina {
  const p = cuerpo as Partial<Pagina> | null;
  if (!Array.isArray(p?.data) || typeof p.pagination !== "object" || p.pagination === null) throw new ErrorConexion("respuesta_inesperada", "catálogo");
  return p as Pagina;
}

/** Trae la página que sigue de hoy. Devuelve cómo quedó la corrida; si ya estaba lista, no hace nada. */
export async function avanzar(env: Env, buscar?: Buscar): Promise<Corrida> {
  const fecha = hoyEnColombia();
  await env.DB.prepare("INSERT INTO corridas (fecha, inicio) VALUES (?, ?) ON CONFLICT (fecha) DO NOTHING").bind(fecha, new Date().toISOString()).run();
  const corrida = await env.DB.prepare("UPDATE corridas SET ocupada_hasta = ? WHERE fecha = ? AND estado = 'en_curso' AND ocupada_hasta < ? RETURNING *")
    .bind(ahora() + CANDADO, fecha, ahora()).first<Corrida>();
  if (!corrida) return (await leerCorrida(env, fecha)) as Corrida; // lista, o alguien más está trayendo esta página

  try {
    const dropkiller = await conectar(env, { buscar });
    const { data, pagination } = validarPagina(await dropkiller.consultar("search_products", {
      countryCode: "CO", platformType: "DROPI", status: "ACTIVE", sort: "soldUnitsLast7Days", order: "desc", limit: consulta.por_pagina,
      minSold7d: consulta.ventas_7d_minimas, minStock: consulta.stock_minimo, minPrice: consulta.costo_minimo, maxPrice: consulta.costo_maximo,
      ...(corrida.cursor ? { cursor: corrida.cursor } : {}),
    }));

    const todos = data.flatMap((p) => (typeof p.externalId === "string" && typeof p.name === "string" ? [[p.externalId, p.name, p.familyId ?? null, p.salePrice ?? null, p.soldUnitsLast7Days ?? null]] : []));
    const descartes = JSON.parse(corrida.descartes) as Record<string, number>;
    const pasan: Candidato[] = [];
    for (const producto of data) {
      const resultado = filtrar(producto);
      if (typeof resultado === "string") descartes[resultado] = (descartes[resultado] ?? 0) + 1;
      else pasan.push(resultado);
    }
    const cursor = pagination.hasNext === true && typeof pagination.nextCursor === "string" && corrida.paginas + 1 < consulta.paginas_maximas ? pagination.nextCursor : null;
    const fin = cursor ? null : new Date().toISOString();
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO candidatos (fecha, id, uuid, nombre, categoria, proveedor, verificado, familia, imagen, creado, costo, sugerido, stock, ventas_7d, ventas_30d, dias_venta)
         SELECT ?1, v ->> 'id', v ->> 'uuid', v ->> 'nombre', v ->> 'categoria', v ->> 'proveedor', v ->> 'verificado', v ->> 'familia', v ->> 'imagen', v ->> 'creado',
                v ->> 'costo', v ->> 'sugerido', v ->> 'stock', v ->> 'ventas_7d', v ->> 'ventas_30d', v ->> 'dias_venta'
         FROM (SELECT value AS v FROM json_each(?2)) WHERE true
         ON CONFLICT (fecha, id) DO NOTHING`,
      ).bind(fecha, JSON.stringify(pasan)),
      env.DB.prepare(
        `INSERT INTO catalogo_colombia (fecha, id, nombre, familia, costo, ventas_7d)
         SELECT ?1, v ->> 0, v ->> 1, v ->> 2, v ->> 3, v ->> 4 FROM (SELECT value AS v FROM json_each(?2)) WHERE true ON CONFLICT (fecha, id) DO NOTHING`,
      ).bind(fecha, JSON.stringify(todos)),
      env.DB.prepare("UPDATE corridas SET estado = ?, paginas = paginas + 1, cursor = ?, total = ?, revisados = revisados + ?, descartes = ?, error = NULL, fin = ?, ocupada_hasta = 0 WHERE fecha = ?")
        .bind(fin ? "lista" : "en_curso", cursor, typeof pagination.total === "number" ? pagination.total : null, data.length, JSON.stringify(descartes), fin, fecha),
      ...(fin ? [env.DB.prepare("DELETE FROM catalogo_colombia WHERE fecha < ?").bind(fecha), env.DB.prepare("INSERT INTO ejecuciones (fuente, inicio, fin, estado, filas, mensaje) VALUES ('dropkiller', ?, ?, 'ok', ?, ?)")
        .bind(corrida.inicio, fin, corrida.revisados + data.length, JSON.stringify({ tipo: "captura", paginas: corrida.paginas + 1 }))] : []),
    ]);
  } catch (error) {
    const codigo = error instanceof ErrorConexion ? error.codigo : "base";
    await env.DB.prepare("UPDATE corridas SET error = ?, ocupada_hasta = 0 WHERE fecha = ?").bind(codigo, fecha).run();
    throw error instanceof ErrorConexion ? error : new ErrorConexion("base", "captura");
  }
  return (await leerCorrida(env, fecha)) as Corrida;
}
