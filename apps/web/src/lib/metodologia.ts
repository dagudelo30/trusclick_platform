// Metodología de selección, en el navegador. Es un espejo de pipelines/trusclick/*.py:
// las mismas fórmulas y los mismos casos de prueba. Si cambias una, cambia la otra y docs/02.
import config from "../data/config.generated.json";

export interface Supuestos {
  flete: number;
  efectividad: number; // envíos que se entregan, como fracción
  costosAdmin: number;
  fulfillment: number;
  cpa: number; // costo por compra en el administrador de anuncios
  cancelaciones: number; // pedidos que se cancelan antes de despachar, como fracción
  margen: number; // utilidad sobre el precio de venta, como fracción
}

const c = config.parametros.calculadora;
/** Los valores por defecto del repositorio. Los socios pueden guardar otros: ver lib/valores.ts. */
export const SUPUESTOS: Supuestos = {
  flete: c.flete, efectividad: c.efectividad, costosAdmin: c.costos_admin, fulfillment: c.fulfillment,
  cpa: c.cpa, cancelaciones: c.cancelaciones, margen: c.margen,
};
export const PESOS_POS: Record<string, number> = config.parametros.pos.pesos;
export const PESOS_DCS: Record<string, number> = config.parametros.dcs.pesos;

// ---------- Calculadora de Andrés (por venta) ----------

export const fleteConDevoluciones = (s: Supuestos = SUPUESTOS): number => s.flete / s.efectividad;
export const cpaCosteado = (s: Supuestos = SUPUESTOS): number => s.cpa / (1 - s.cancelaciones);

/** Costo de una venta. Un paquete de varias unidades paga un solo flete y una sola pauta. */
export function costosTotales(costo: number, s: Supuestos = SUPUESTOS, unidades = 1): number {
  return unidades * costo + fleteConDevoluciones(s) + s.costosAdmin + s.fulfillment + cpaCosteado(s);
}

/** Precio que deja el margen buscado. */
export function precioSugerido(costo: number, s: Supuestos = SUPUESTOS, unidades = 1): number {
  return costosTotales(costo, s, unidades) / (1 - s.margen);
}

export const precioComparacion = (sugerido: number, recargo: number = c.recargo_comparacion): number => sugerido * (1 + recargo);

/** El precio más cercano hacia arriba que termina en 990: 130.349 pasa a 130.990. */
export const precioComercial = (precio: number, terminacion: number = c.terminacion_precio): number =>
  Math.ceil((precio - terminacion) / 1000) * 1000 + terminacion;

export const utilidad = (precio: number, costo: number, s: Supuestos = SUPUESTOS, unidades = 1): number => precio - costosTotales(costo, s, unidades);
export const margenDe = (precio: number, costo: number, s: Supuestos = SUPUESTOS, unidades = 1): number => utilidad(precio, costo, s, unidades) / precio;

/** CPA del administrador de anuncios con el que la utilidad queda en cero. Puede ser negativo. */
export function cpaMaximo(precio: number, costo: number, s: Supuestos = SUPUESTOS, unidades = 1): number {
  return (precio - (costosTotales(costo, s, unidades) - cpaCosteado(s))) * (1 - s.cancelaciones);
}

export function roasEquilibrio(precio: number, costo: number, s: Supuestos = SUPUESTOS): number | null {
  const maximo = cpaMaximo(precio, costo, s);
  return maximo > 0 ? precio / maximo : null;
}

// ---------- Matar, seguir o escalar ----------

export type Decision = "matar" | "seguir" | "escalar";

/** Probabilidad de que el CPA real sea menor que el CPA máximo, con previa Gamma(1, 1). */
export function probabilidadRentable(pedidos: number, gasto: number, cpaMax: number): number {
  if (cpaMax <= 0) return 0;
  const tasa = 1 + gasto / cpaMax;
  let termino = Math.exp(-tasa);
  let total = termino;
  for (let j = 1; j < 1 + pedidos; j++) {
    termino *= tasa / j;
    total += termino;
  }
  return Math.min(1, total);
}

export function decidir(pedidos: number, gasto: number, cpaMax: number): Decision {
  const p = probabilidadRentable(pedidos, gasto, cpaMax);
  if (p < config.parametros.prueba.umbral_matar) return "matar";
  return p >= config.parametros.prueba.umbral_escalar ? "escalar" : "seguir";
}

// ---------- POS y DCS ----------

export interface ResultadoPos {
  pos: number;
  cobertura: number;
  penalizacion: number;
  aportes: Record<string, number>; // puntos que aporta cada dimensión con datos
}

export function pos(dimensiones: Record<string, number | null>, penalizaciones: number[] = [], pesos = PESOS_POS): ResultadoPos {
  const total = Object.values(pesos).reduce((a, b) => a + b, 0);
  const conDato = Object.entries(dimensiones).filter((par): par is [string, number] => par[1] !== null);
  const pesoConDato = conDato.reduce((a, [d]) => a + pesos[d], 0);
  const cobertura = pesoConDato / total;
  const base = conDato.length ? conDato.reduce((a, [d, v]) => a + pesos[d] * v, 0) / pesoConDato : 50;
  const penalizacion = Math.min(config.parametros.pos.tope_penalizacion, penalizaciones.reduce((a, b) => a + b, 0));
  const ajustado = cobertura * base + (1 - cobertura) * 50; // sin datos, el puntaje se acerca a 50
  return {
    pos: redondear(ajustado * (1 - penalizacion)),
    cobertura,
    penalizacion,
    aportes: Object.fromEntries(conDato.map(([d, v]) => [d, redondear((pesos[d] * v) / total)])),
  };
}

export interface EvidenciaDcs { cobertura: number; diasHistoria: number; frescura: number; familias: number; calidad: number }

const CORROBORACION = [0, 25, 60, 85, 100];

export function dcs(e: EvidenciaDcs, pesos = PESOS_DCS): number {
  const componentes: Record<string, number> = {
    cobertura: 100 * e.cobertura,
    historia: 100 * Math.min(1, e.diasHistoria / 30),
    frescura: e.frescura,
    corroboracion: CORROBORACION[Math.min(4, e.familias)],
    calidad: e.calidad,
  };
  const total = Object.values(pesos).reduce((a, b) => a + b, 0);
  return redondear(Object.entries(componentes).reduce((a, [k, v]) => a + pesos[k] * v, 0) / total);
}

export type LecturaDcs = "solida" | "parcial" | "insuficiente";

export function lecturaDcs(valor: number): LecturaDcs {
  if (valor >= config.parametros.dcs.solida) return "solida";
  return valor >= config.parametros.dcs.minima ? "parcial" : "insuficiente";
}

// ---------- Estrategias ----------

export interface Condicion { indicador: string; op: string; valor: unknown }
export interface Estrategia { id: number; nombre: string; orden_por?: string; marca_riesgo?: string; condiciones: Condicion[] }
export type EstadoEstrategia = "califica" | "no_califica" | "sin_datos";
export interface ResultadoEstrategia { id: number; nombre: string; estado: EstadoEstrategia; incumplidas: Condicion[]; faltantes: string[] }

export const ESTRATEGIAS = config.estrategias as Estrategia[];

function cumple(valor: unknown, op: string, x: unknown): boolean {
  const lista = Array.isArray(x) ? (x as unknown[]) : [];
  switch (op) {
    case ">=": return (valor as number) >= (x as number);
    case "<=": return (valor as number) <= (x as number);
    case ">": return (valor as number) > (x as number);
    case "<": return (valor as number) < (x as number);
    case "==": return valor === x;
    case "entre": return (valor as number) >= (lista[0] as number) && (valor as number) <= (lista[1] as number);
    case "en": return lista.includes(valor);
    case "no_en": return !lista.includes(valor);
    default: throw new Error(`operador desconocido: ${op}`);
  }
}

/** Un indicador que falta deja la estrategia «sin datos»: un faltante nunca se trata como cero. */
export function evaluarEstrategia(e: Estrategia, indicadores: Record<string, unknown>): ResultadoEstrategia {
  const incumplidas: Condicion[] = [];
  const faltantes: string[] = [];
  for (const cond of e.condiciones) {
    const valor = indicadores[cond.indicador];
    if (valor === undefined || valor === null) faltantes.push(cond.indicador);
    else if (!cumple(valor, cond.op, cond.valor)) incumplidas.push(cond);
  }
  const estado: EstadoEstrategia = incumplidas.length ? "no_califica" : faltantes.length ? "sin_datos" : "califica";
  return { id: e.id, nombre: e.nombre, estado, incumplidas, faltantes };
}

function redondear(x: number): number {
  return Math.round(x * 10) / 10;
}
