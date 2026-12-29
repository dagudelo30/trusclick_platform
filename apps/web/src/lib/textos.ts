// Nombres en español de lo que entrega DropKiller, y el motivo de cada descarte. Los usan las dos vistas de productos.
import config from "../data/config.generated.json";
import { dec1 } from "./formato";

const c = config.seleccion_diaria;

export const CATEGORIAS: Record<string, string> = {
  "salud-bienestar": "Salud y bienestar", belleza: "Belleza", tecnologia: "Tecnología", "hogar-deco": "Hogar", cocina: "Cocina", "aseo-limpieza": "Aseo y limpieza",
  "moda-ropa": "Ropa y moda", "sex-shop": "Sex shop", "defensa-personal": "Defensa personal", herramientas: "Herramientas", "ninos-bebes": "Niños y bebés", mascotas: "Mascotas", "deportes-outdoor": "Deportes", automotriz: "Vehículos", otros: "Otros",
};
export const MOTIVOS: Record<string, string> = {
  categoria: "Ropa, sex shop o defensa personal", salud: "Suplementos y remedios", salud_o_riesgo: "Salud o política de Meta", marca_o_replica: "Marca o réplica", lleva_tallas: "Lleva tallas",
  voluminoso: "Muy grande para el flete base", liquido_pesado: "Líquido pesado", temporada_pasada: "Temporada que ya pasó", nombre_vago: "El nombre no dice qué es", pocos_dias: `Vendió menos de ${c.filtros.dias_con_venta_minimos} días de 30`,
  sin_stock: `Stock para menos de ${c.filtros.semanas_de_stock} semanas`, sin_precio: "El proveedor no da un precio de referencia", ventas_dudosas: "Ventas dudosas", datos_incompletos: "Datos incompletos",
  caros: `Habría que venderlo a más de ${dec1(c.orden.sobreprecio_maximo)} veces lo que sugiere el proveedor`, repetidos: "El mismo producto con otro proveedor",
};
