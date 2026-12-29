// DATOS SINTÉTICOS. Nada de lo que hay aquí es real: son ejemplos inventados para poder
// evaluar la interfaz antes de conectar las fuentes. Los puntajes sí se calculan con la
// metodología real (lib/metodologia.ts) sobre estos datos inventados.
import config from "./config.generated.json";
import {
  ESTRATEGIAS, SUPUESTOS, cpaMaximo, dcs, evaluarEstrategia, lecturaDcs, pos, precioSugerido,
  type LecturaDcs, type ResultadoEstrategia, type ResultadoPos,
} from "../lib/metodologia";

export const ES_SINTETICO = true;
export const SEMANA = "Semana 6";

interface Base {
  id: string; nombre: string; categoria: string; proveedor: string; edadDias: number;
  costo: number; precio: number; stock: number; ventas7d: number; ventas30d: number;
  diasConVenta30d: number; diasConVenta7d: number; proveedoresDropi: number;
  anunciantesCo: number | null; persistenciaDias: number | null; copias: number | null;
  diasParaTemporada?: number; claridad: number | null; marcas: string[];
  // puntaje 0–100 de cada dimensión; null = sin datos
  dim: [number | null, number | null, number | null, number | null, number | null, number | null, number | null, number | null];
  evidencia: { diasHistoria: number; frescura: number; familias: number; calidad: number };
}

const DIMENSIONES = Object.keys(config.parametros.pos.pesos);

const BASE: Base[] = [
  { id: "corrector-postura", nombre: "Corrector de postura ajustable", categoria: "salud", proveedor: "Bodega Andina", edadDias: 64, costo: 28000, precio: 89900, stock: 1140, ventas7d: 132, ventas30d: 410, diasConVenta30d: 21, diasConVenta7d: 7, proveedoresDropi: 2, anunciantesCo: 6, persistenciaDias: 19, copias: 4, claridad: 4, marcas: ["politica_publicitaria"], dim: [92, 80, 70, 74, 85, 62, 88, 90], evidencia: { diasHistoria: 30, frescura: 100, familias: 3, calidad: 78 } },
  { id: "organizador-giratorio", nombre: "Organizador giratorio de cocina", categoria: "cocina", proveedor: "Distribuciones Sol", edadDias: 12, costo: 24000, precio: 79900, stock: 620, ventas7d: 58, ventas30d: 96, diasConVenta30d: 9, diasConVenta7d: 5, proveedoresDropi: 1, anunciantesCo: 2, persistenciaDias: 9, copias: 2, claridad: 4, marcas: [], dim: [70, 88, 92, 48, 72, 78, 74, 76], evidencia: { diasHistoria: 12, frescura: 100, familias: 3, calidad: 75 } },
  { id: "cepillo-mascotas", nombre: "Cepillo quitapelusas para mascotas", categoria: "mascotas", proveedor: "PetMayor", edadDias: 140, costo: 18000, precio: 59900, stock: 2300, ventas7d: 96, ventas30d: 380, diasConVenta30d: 26, diasConVenta7d: 7, proveedoresDropi: 3, anunciantesCo: 11, persistenciaDias: 31, copias: 6, diasParaTemporada: 38, claridad: 5, marcas: [], dim: [84, 55, 52, 90, 80, 70, 66, 95], evidencia: { diasHistoria: 30, frescura: 100, familias: 4, calidad: 76 } },
  { id: "masajeador-cervical", nombre: "Masajeador cervical recargable", categoria: "bienestar", proveedor: "Bodega Andina", edadDias: 35, costo: 61000, precio: 149900, stock: 410, ventas7d: 44, ventas30d: 150, diasConVenta30d: 14, diasConVenta7d: 4, proveedoresDropi: 2, anunciantesCo: null, persistenciaDias: null, copias: null, claridad: 4, marcas: ["fragil_liquido_o_bateria"], dim: [60, 62, null, null, 78, 55, 80, 58], evidencia: { diasHistoria: 30, frescura: 60, familias: 1, calidad: 65 } },
  { id: "lampara-atardecer", nombre: "Lámpara proyector de atardecer", categoria: "hogar", proveedor: "Importadora Luz", edadDias: 6, costo: 21000, precio: 69900, stock: 380, ventas7d: 47, ventas30d: 47, diasConVenta30d: 6, diasConVenta7d: 6, proveedoresDropi: 1, anunciantesCo: 3, persistenciaDias: 5, copias: 3, claridad: 3, marcas: [], dim: [66, 95, 86, 40, 58, 82, 70, 60], evidencia: { diasHistoria: 6, frescura: 100, familias: 2, calidad: 70 } },
  { id: "serum-vitamina-c", nombre: "Sérum facial con vitamina C", categoria: "belleza", proveedor: "BellaPro", edadDias: 210, costo: 16000, precio: 64900, stock: 3400, ventas7d: 260, ventas30d: 1180, diasConVenta30d: 29, diasConVenta7d: 7, proveedoresDropi: 4, anunciantesCo: 24, persistenciaDias: 45, copias: 9, claridad: 4, marcas: ["registro_sanitario_sin_verificar", "politica_publicitaria"], dim: [96, 50, 22, 95, 70, 60, 72, 98], evidencia: { diasHistoria: 30, frescura: 100, familias: 4, calidad: 80 } },
  { id: "mini-selladora", nombre: "Mini selladora de bolsas", categoria: "cocina", proveedor: "Distribuciones Sol", edadDias: 300, costo: 9000, precio: 34900, stock: 5200, ventas7d: 310, ventas30d: 1300, diasConVenta30d: 30, diasConVenta7d: 7, proveedoresDropi: 6, anunciantesCo: 31, persistenciaDias: 60, copias: 12, claridad: 4, marcas: [], dim: [95, 40, 8, 96, 60, 40, 0, 99], evidencia: { diasHistoria: 30, frescura: 100, familias: 4, calidad: 80 } },
  { id: "soporte-celular", nombre: "Soporte magnético de celular para carro", categoria: "tecnologia", proveedor: "TecnoImport", edadDias: 90, costo: 14000, precio: 49900, stock: 1800, ventas7d: 75, ventas30d: 300, diasConVenta30d: 24, diasConVenta7d: 6, proveedoresDropi: 3, anunciantesCo: 14, persistenciaDias: 22, copias: 5, claridad: 3, marcas: [], dim: [72, 48, 44, 78, 55, 50, 40, 88], evidencia: { diasHistoria: 30, frescura: 80, familias: 3, calidad: 74 } },
  { id: "faja-lumbar", nombre: "Faja lumbar con soporte", categoria: "salud", proveedor: "OrtoMayor", edadDias: 55, costo: 33000, precio: 99900, stock: 760, ventas7d: 105, ventas30d: 330, diasConVenta30d: 22, diasConVenta7d: 7, proveedoresDropi: 2, anunciantesCo: 8, persistenciaDias: 17, copias: 4, claridad: 5, marcas: ["registro_sanitario_sin_verificar"], dim: [88, 76, 62, 70, 82, 58, 84, 80], evidencia: { diasHistoria: 30, frescura: 100, familias: 3, calidad: 76 } },
  { id: "guantes-exfoliantes", nombre: "Guantes exfoliantes corporales, pack de 3", categoria: "cuidado_personal", proveedor: "BellaPro", edadDias: 400, costo: 7000, precio: 39900, stock: 4100, ventas7d: 150, ventas30d: 640, diasConVenta30d: 28, diasConVenta7d: 7, proveedoresDropi: 5, anunciantesCo: 9, persistenciaDias: 26, copias: 3, claridad: 3, marcas: [], dim: [86, 45, 55, 80, 66, 45, 38, 97], evidencia: { diasHistoria: 30, frescura: 100, familias: 3, calidad: 76 } },
  { id: "aspiradora-portatil", nombre: "Aspiradora portátil inalámbrica", categoria: "hogar", proveedor: "Importadora Luz", edadDias: 20, costo: 78000, precio: 189900, stock: 260, ventas7d: 36, ventas30d: 110, diasConVenta30d: 12, diasConVenta7d: 5, proveedoresDropi: 2, anunciantesCo: 4, persistenciaDias: 12, copias: 2, claridad: 4, marcas: ["fragil_liquido_o_bateria"], dim: [58, 70, 80, 52, 74, 85, 82, 50], evidencia: { diasHistoria: 20, frescura: 100, familias: 3, calidad: 74 } },
  { id: "cinta-led", nombre: "Cinta LED con control, 5 metros", categoria: "hogar", proveedor: "Importadora Luz", edadDias: 500, costo: 12000, precio: 39900, stock: 6000, ventas7d: 20, ventas30d: 140, diasConVenta30d: 11, diasConVenta7d: 2, proveedoresDropi: 7, anunciantesCo: null, persistenciaDias: null, copias: null, claridad: 2, marcas: [], dim: [30, 12, null, null, 40, 35, 30, 90], evidencia: { diasHistoria: 30, frescura: 40, familias: 1, calidad: 60 } },
];

export interface Concepto extends Base {
  compuertaFalla?: string;
  cpaMax: number;
  precioSugerido: number;
  dimensiones: Record<string, number | null>;
  puntaje: ResultadoPos;
  banda: [number, number];
  dcs: number;
  lectura: LecturaDcs;
  estrategias: ResultadoEstrategia[];
  califica: number[];
  serieStock: number[];
}

/** Serie de stock de 30 días coherente con las ventas estimadas del concepto. */
function serieStock(b: Base): number[] {
  const diasSinVenta = 30 - b.diasConVenta30d;
  const antes = Math.max(0, b.ventas30d - b.ventas7d);
  const diasAntes = Math.max(1, 23 - diasSinVenta);
  let stock = b.stock + b.ventas30d;
  const serie = [stock];
  for (let dia = 1; dia <= 30; dia++) {
    const ultimaSemana = dia > 23;
    const sinVenta = !ultimaSemana && dia % Math.max(2, Math.round(23 / Math.max(1, diasSinVenta))) === 0 && diasSinVenta > 0;
    const baja = ultimaSemana ? b.ventas7d / 7 : sinVenta ? 0 : antes / diasAntes;
    stock = Math.max(b.stock, stock - baja);
    serie.push(Math.round(stock));
  }
  serie[30] = b.stock;
  return serie;
}

function analizar(b: Base): Concepto {
  const dimensiones = Object.fromEntries(DIMENSIONES.map((d, i) => [d, b.dim[i]]));
  const penalizaciones = b.marcas.map((m) => (config.parametros.pos.penalizaciones as Record<string, number>)[m] ?? 0);
  const puntaje = pos(dimensiones, penalizaciones);
  const confianza = dcs({ cobertura: puntaje.cobertura, ...b.evidencia });
  const sugerido = precioSugerido(b.costo);
  const indicadores: Record<string, unknown> = {
    ventas_7d: b.ventas7d, ventas_30d: b.ventas30d, stock: b.stock, costo: b.costo, categoria: b.categoria,
    proporcion_7d_30d: b.ventas7d / b.ventas30d, dias_con_venta_30d: b.diasConVenta30d, dias_con_venta_7d: b.diasConVenta7d,
    edad_dias: b.edadDias, anunciantes_co: b.anunciantesCo, pais: "CO", proveedores_dropi: b.proveedoresDropi,
    precio_sugerido: sugerido, en_dropi: true, copias_anunciante: b.copias, dias_para_temporada: b.diasParaTemporada,
  };
  const estrategias = ESTRATEGIAS.map((e) => evaluarEstrategia(e, indicadores));
  const ancho = 3 + (100 - confianza) / 6; // banda más ancha cuanto menor es la confianza
  const cpaMax = cpaMaximo(b.precio, b.costo);
  return {
    ...b, dimensiones, puntaje, dcs: confianza, lectura: lecturaDcs(confianza), estrategias,
    califica: estrategias.filter((e) => e.estado === "califica").map((e) => e.id),
    compuertaFalla: cpaMax <= SUPUESTOS.cpa ? "G5 Economía: el CPA máximo no alcanza el CPA esperado" : undefined,
    cpaMax, precioSugerido: sugerido,
    banda: [Math.max(0, Math.round(puntaje.pos - ancho)), Math.min(100, Math.round(puntaje.pos + ancho))],
    serieStock: serieStock(b),
  };
}

export const CONCEPTOS: Concepto[] = BASE.map(analizar).sort((a, b) => b.puntaje.pos - a.puntaje.pos);
export const CATEGORIAS = [...new Set(BASE.map((b) => b.categoria))].sort();
export const PROVEEDORES = [...new Set(BASE.map((b) => b.proveedor))].sort();

export interface Elegido { concepto: Concepto; exploracion: boolean; decision: "Por decidir" | "Aprobado" | "Elegido al azar" }

/** Top de la semana: por puntaje con diversificación, más un cupo de exploración (docs/02, sección 3.9). */
function seleccionar(): Elegido[] {
  const s = config.parametros.seleccion;
  const pasan = CONCEPTOS.filter((c) => !c.compuertaFalla && c.califica.length > 0);
  const top: Concepto[] = [];
  for (const c of pasan.filter((x) => x.lectura === "solida")) {
    if (top.length >= s.tamano_top - s.cupos_exploracion) break;
    const mismaCategoria = top.filter((t) => t.categoria === c.categoria).length;
    const conMarcaRegulatoria = top.filter((t) => t.marcas.includes("registro_sanitario_sin_verificar")).length;
    const regulatoria = c.marcas.includes("registro_sanitario_sin_verificar");
    if (mismaCategoria >= s.max_por_categoria || (regulatoria && conMarcaRegulatoria >= s.max_con_marca_regulatoria)) continue;
    top.push(c);
  }
  const resto = pasan.filter((c) => !top.includes(c) && c.dcs >= config.parametros.dcs.minima);
  const semilla = 4; // en producción la semilla se sortea y queda registrada
  const azar = resto.length ? resto[semilla % resto.length] : undefined;
  const elegidos: Elegido[] = top.map((concepto, i) => ({ concepto, exploracion: false, decision: i === 0 ? "Por decidir" : "Aprobado" }));
  if (azar) elegidos.push({ concepto: azar, exploracion: true, decision: "Elegido al azar" });
  return elegidos;
}

export const TOP_SEMANA = seleccionar();

export const PRUEBAS = [
  { concepto: "Faja lumbar con soporte", inicio: "hace 6 días", cpaMax: 26400, gasto: 132000, pedidos: 9, entregas: 4 },
  { concepto: "Organizador giratorio de cocina", inicio: "hace 4 días", cpaMax: 22100, gasto: 66300, pedidos: 3, entregas: 1 },
  { concepto: "Guantes exfoliantes corporales, pack de 3", inicio: "hace 5 días", cpaMax: 9800, gasto: 49000, pedidos: 2, entregas: 1 },
  { concepto: "Lámpara proyector de atardecer", inicio: "hace 2 días", cpaMax: 18700, gasto: 37400, pedidos: 2, entregas: 0 },
];

export const FUENTES = [
  { fuente: "Dropi, catálogo y stock", modo: "Token propio", estado: "ok", ultima: "hace 6 horas", plazo: "2 días", detalle: "1.284 productos en seguimiento" },
  { fuente: "Mercado Libre, tendencias", modo: "API oficial", estado: "ok", ultima: "hace 2 días", plazo: "7 días", detalle: "50 términos de la semana" },
  { fuente: "Meta Ad Library, España", modo: "API oficial", estado: "fallo", ultima: "hace 9 días", plazo: "7 días", detalle: "El token venció. Genera uno nuevo y guárdalo en los secretos." },
  { fuente: "Meta Ad Library, Colombia y México", modo: "Captura manual", estado: "vencida", ultima: "hace 8 días", plazo: "7 días", detalle: "Faltan 12 de los 30 conceptos de esta semana" },
  { fuente: "Amazon, listas públicas", modo: "Captura manual", estado: "ok", ultima: "hace 3 días", plazo: "7 días", detalle: "30 conceptos anotados" },
  { fuente: "Google Trends", modo: "Captura manual", estado: "vencida", ultima: "hace 15 días", plazo: "14 días", detalle: "Vence hoy: sube el CSV de la semana" },
  { fuente: "TikTok Creative Center", modo: "Captura manual", estado: "ok", ultima: "hace 5 días", plazo: "7 días", detalle: "18 anuncios anotados" },
  { fuente: "Pedidos propios", modo: "Importación", estado: "sin_conectar", ultima: "nunca", plazo: "1 día", detalle: "Se conecta con la primera prueba" },
];

export const TENDENCIAS = {
  semanas: ["S-11", "S-10", "S-9", "S-8", "S-7", "S-6", "S-5", "S-4", "S-3", "S-2", "S-1", "Esta semana"],
  termino: "corrector de postura",
  estadosUnidos: [38, 44, 52, 61, 70, 78, 83, 86, 84, 80, 77, 74],
  colombia: [12, 13, 15, 18, 22, 27, 33, 41, 50, 58, 66, 73],
  mercadoLibre: [
    { termino: "corrector de postura", semanas: 5, cambio: 3 },
    { termino: "organizador giratorio", semanas: 2, cambio: 9 },
    { termino: "lampara atardecer", semanas: 1, cambio: 14 },
    { termino: "faja lumbar", semanas: 7, cambio: 0 },
    { termino: "cinta led", semanas: 12, cambio: -6 },
  ],
};

export const PROBLEMAS = [
  { problema: "Dolor de espalda por trabajar sentado", necesidad: "Corregir la postura sin ir al fisioterapeuta", conceptos: ["Corrector de postura ajustable", "Faja lumbar con soporte"], evidencias: 14, cita: "Llevo ocho horas en la silla y termino con la espalda destrozada." },
  { problema: "La cocina pequeña no alcanza para guardar nada", necesidad: "Aprovechar esquinas y alacenas", conceptos: ["Organizador giratorio de cocina"], evidencias: 9, cita: "Tengo todo amontonado y nunca encuentro las especias." },
  { problema: "Pelo de mascota en la ropa y los muebles", necesidad: "Quitarlo rápido sin rollos desechables", conceptos: ["Cepillo quitapelusas para mascotas"], evidencias: 11, cita: "Los rollos adhesivos se me acaban en una semana." },
  { problema: "Tensión en el cuello al final del día", necesidad: "Alivio en casa, sin cita", conceptos: ["Masajeador cervical recargable"], evidencias: 3, cita: "Me duele el cuello de tanto mirar el celular." },
];

export const VENTAS = [
  { concepto: "Faja lumbar con soporte", pedidos: 41, entregados: 29, utilidad: 412000 },
  { concepto: "Guantes exfoliantes corporales, pack de 3", pedidos: 63, entregados: 50, utilidad: 268000 },
  { concepto: "Organizador giratorio de cocina", pedidos: 18, entregados: 11, utilidad: -36000 },
];

export const LOGISTICA = {
  transportadoras: [
    { nombre: "Transportadora A", despachos: 74, entrega: 0.81, novedades: 0.12, dias: 2.6 },
    { nombre: "Transportadora B", despachos: 39, entrega: 0.69, novedades: 0.22, dias: 3.9 },
    { nombre: "Transportadora C", despachos: 9, entrega: 0.56, novedades: 0.33, dias: 5.1 },
  ],
  ciudades: [
    { nombre: "Bogotá", despachos: 38, entrega: 0.84 },
    { nombre: "Medellín", despachos: 21, entrega: 0.81 },
    { nombre: "Cali", despachos: 16, entrega: 0.75 },
    { nombre: "Barranquilla", despachos: 12, entrega: 0.67 },
    { nombre: "Municipios pequeños", despachos: 35, entrega: 0.57 },
  ],
};
