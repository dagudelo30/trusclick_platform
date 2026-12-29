// Valores por defecto de la calculadora que guardan los socios. Se escriben en la tabla «parametros», que
// conserva cada versión con su autor y su fecha. Si nadie ha guardado, la web usa los de config/parameters.yaml.
import type { Env } from "./tipos";

const CLAVE = "calculadora";
const TOPE_COSTO = 5_000_000;

export interface Valores {
  flete: number;
  efectividad: number;
  costosAdmin: number;
  fulfillment: number;
  cpa: number;
  cancelaciones: number;
  margen: number;
}

/** Los mismos límites de apps/web/src/lib/valores.ts. Devuelve null si algo falta o no tiene sentido. */
export function validar(cuerpo: unknown): Valores | null {
  if (typeof cuerpo !== "object" || cuerpo === null) return null;
  const v = cuerpo as Record<string, unknown>;
  const numero = (clave: string, minimo: number, maximo: number): number | null => {
    const x = v[clave];
    return typeof x === "number" && Number.isFinite(x) && x >= minimo && x <= maximo ? x : null;
  };
  const valores = {
    flete: numero("flete", 0, TOPE_COSTO),
    efectividad: numero("efectividad", 0.01, 1),
    costosAdmin: numero("costosAdmin", 0, TOPE_COSTO),
    fulfillment: numero("fulfillment", 0, TOPE_COSTO),
    cpa: numero("cpa", 0, TOPE_COSTO),
    cancelaciones: numero("cancelaciones", 0, 0.95),
    margen: numero("margen", 0, 0.95),
  };
  return Object.values(valores).some((x) => x === null) ? null : (valores as Valores);
}

interface Fila { version: number; valor: string; autor: string; fecha: string }

export async function leerValores(env: Env) {
  const fila = await env.DB.prepare("SELECT version, valor, autor, fecha FROM parametros WHERE clave = ? ORDER BY version DESC LIMIT 1").bind(CLAVE).first<Fila>();
  const valores = fila ? validar(JSON.parse(fila.valor)) : null;
  return fila && valores ? { valores, version: fila.version, autor: fila.autor, fecha: fila.fecha } : { valores: null, version: 0, autor: null, fecha: null };
}

export async function guardarValores(env: Env, valores: Valores, autor: string) {
  // El número de versión se calcula dentro de la misma instrucción: dos guardados seguidos no se pisan.
  const fila = await env.DB.prepare(
    `INSERT INTO parametros (clave, version, valor, autor)
     SELECT ?1, COALESCE(MAX(version), 0) + 1, ?2, ?3 FROM parametros WHERE clave = ?1
     RETURNING version, fecha`,
  ).bind(CLAVE, JSON.stringify(valores), autor).first<{ version: number; fecha: string }>();
  if (!fila) throw new Error("no se guardó");
  return { valores, version: fila.version, autor, fecha: fila.fecha };
}
