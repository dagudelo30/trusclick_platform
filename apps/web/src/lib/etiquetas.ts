// Nombres legibles para las claves de la configuración.
import { num } from "./formato";
export const DIMENSION: Record<string, string> = {
  traccion: "Tracción",
  impulso_y_temporada: "Impulso y temporada",
  saturacion: "Saturación (menos es mejor)",
  persistencia_publicitaria: "Persistencia publicitaria",
  problema_y_recompra: "Problema y recompra",
  radar_internacional: "Radar internacional",
  rentabilidad: "Rentabilidad",
  oferta_y_logistica: "Oferta y logística",
};

export const BLOQUES: { nombre: string; dimensiones: string[] }[] = [
  { nombre: "Demanda en Colombia", dimensiones: ["traccion", "impulso_y_temporada"] },
  { nombre: "Validación y ventana", dimensiones: ["saturacion", "persistencia_publicitaria"] },
  { nombre: "Producto y radar", dimensiones: ["problema_y_recompra", "radar_internacional"] },
  { nombre: "Viabilidad", dimensiones: ["rentabilidad", "oferta_y_logistica"] },
];

export const MARCA: Record<string, string> = {
  registro_sanitario_sin_verificar: "Registro sanitario sin verificar",
  politica_publicitaria: "Riesgo de política publicitaria",
  fragil_liquido_o_bateria: "Frágil, líquido o con batería",
};

export const INDICADOR: Record<string, string> = {
  ventas_7d: "Ventas estimadas, 7 días",
  ventas_30d: "Ventas estimadas, 30 días",
  stock: "Stock",
  costo: "Costo",
  categoria: "Categoría",
  proporcion_7d_30d: "Ventas de 7 días sobre las de 30",
  dias_con_venta_30d: "Días con venta, de 30",
  dias_con_venta_7d: "Días con venta, de 7",
  edad_dias: "Días desde que se creó",
  anunciantes_co: "Anunciantes en Colombia",
  copias_anunciante: "Copias del anunciante",
  anuncio_co_dias_activo: "Días activo del anuncio en Colombia",
  anuncio_afuera_dias_activo: "Días activo del anuncio afuera",
  en_dropi: "Está en Dropi",
  proveedores_dropi: "Proveedores en Dropi",
  dias_para_temporada: "Días para la temporada",
  precio_sugerido: "Precio sugerido",
  pais: "País",
};

const OPERADOR: Record<string, string> = { ">=": "al menos", "<=": "máximo", ">": "más de", "<": "menos de", "==": "igual a", entre: "entre", en: "en", no_en: "fuera de" };

const texto = (v: unknown): string => (typeof v === "number" ? (v < 1 && v > 0 ? `${Math.round(v * 100)} %` : num(v)) : v === true ? "sí" : String(v).replace("_", " "));

export function condicionLegible(c: { indicador: string; op: string; valor: unknown }): string {
  const valor = Array.isArray(c.valor) ? c.valor.map(texto).join(c.op === "entre" ? " y " : ", ") : texto(c.valor);
  return `${INDICADOR[c.indicador] ?? c.indicador}: ${OPERADOR[c.op] ?? c.op} ${valor}`;
}
