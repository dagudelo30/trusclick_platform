// Cómo se escogen los productos del día. Existe una sola vez: el Worker usa «filtrar» al capturar y la
// pantalla usa «escoger» al mostrar, con los valores vigentes de la calculadora. Los números y las palabras
// están en config/seleccion_diaria.yaml; la explicación, en docs/02, sección 3.15.
import config from "../data/config.generated.json";
import { cpaMaximo, precioComercial, precioSugerido, utilidad, type Supuestos } from "./metodologia";

const c = config.seleccion_diaria;

export interface Candidato {
  id: string; uuid: string; nombre: string; categoria: string; proveedor: string | null; verificado: number; familia: number | null;
  imagen: string | null; creado: string | null; costo: number; sugerido: number; stock: number; ventas_7d: number; ventas_30d: number; dias_venta: number;
}

export type Motivo =
  | "datos_incompletos" | "ventas_dudosas" | "categoria" | "salud" | "pocos_dias" | "sin_stock" | "sin_precio" | keyof typeof c.palabras;

/** Minúsculas, sin tildes y sin espacios repetidos. */
export const normalizar = (t: string): string => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

function patron(palabras: string[]): RegExp {
  const partes = palabras.map((p) => {
    const comienzo = p.endsWith("*");
    const limpia = normalizar(comienzo ? p.slice(0, -1) : p).replace(/[.+?^${}()|[\]\\]/g, "\\$&");
    return comienzo ? `${limpia}[a-z]*` : limpia;
  });
  return new RegExp(`(?<![a-z0-9])(?:${partes.join("|")})(?![a-z0-9])`);
}
const PATRONES = Object.entries(c.palabras).map(([motivo, palabras]) => [motivo as Motivo, patron(palabras)] as const);
const SALUD_PERMITIDO = patron(c.salud_permitido);

const numero = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
const cadena = (x: unknown): string | null => (typeof x === "string" && x.trim() ? x.trim() : null);

/** Lo que se sabe de un producto solo por su nombre y su categoría. Aquí descarta; en «Qué se mueve» solo avisa. */
export function avisoDe(nombre: string, categoria: string): Motivo | null {
  const n = normalizar(nombre);
  if (c.categorias_excluidas.includes(categoria)) return "categoria";
  for (const [motivo, palabras] of PATRONES) if (palabras.test(n)) return motivo;
  return categoria === "salud-bienestar" && !SALUD_PERMITIDO.test(n) ? "salud" : null;
}

/** Un producto tal como lo entrega DropKiller: queda como candidato o sale con su motivo. */
export function filtrar(p: Record<string, unknown>): Candidato | Motivo {
  const [id, uuid, nombre] = [cadena(p.externalId), cadena(p.id), cadena(p.name)];
  const [costo, sugerido, stock, v7, v30, dias] = [p.salePrice, p.suggestedPrice, p.stock, p.soldUnitsLast7Days, p.soldUnitsLast30Days, p.salesDays30d].map(numero);
  // Un dato faltante no es un cero: sin ellos no se puede juzgar.
  if (!id || !uuid || !nombre || !costo || sugerido === null || stock === null || v7 === null || v30 === null || dias === null) return "datos_incompletos";

  const categoria = cadena(p.categorySlug) ?? "otros";
  const aviso = avisoDe(nombre, categoria);
  if (aviso) return aviso;
  if (normalizar(nombre).length < 5) return "nombre_vago";
  if (p.suspectedSalesAdjustment === true || p.salesConfidence === "low") return "ventas_dudosas";
  if (dias < c.filtros.dias_con_venta_minimos) return "pocos_dias";
  if (stock < v7 * c.filtros.semanas_de_stock || (typeof p.stockStatus === "string" && p.stockStatus !== "ok")) return "sin_stock";
  if (sugerido < costo * c.filtros.sugerido_informa_desde) return "sin_precio";

  const imagen = cadena(p.primaryImageUrl);
  return {
    id, uuid, nombre, categoria, proveedor: cadena(p.providerName), verificado: p.providerVerified === true ? 1 : 0, familia: numero(p.familyId),
    imagen: imagen?.startsWith("https://") ? imagen : null, creado: cadena(p.createdAt)?.slice(0, 10) ?? null,
    costo: Math.round(costo), sugerido: Math.round(sugerido), stock: Math.round(stock), ventas_7d: Math.round(v7), ventas_30d: Math.round(v30), dias_venta: Math.round(dias),
  };
}

// Palabras que no dicen qué es el producto.
const RELLENO = new Set("set kit combo juego par duo trio pack paquete unidad und pieza pza con sin para por del los las una uno mini super pro premium original nuevo oferta grande pequeno recargable portatil electrico electrica inalambrico inalambrica".split(" "));
const claves = (nombre: string): Set<string> =>
  new Set(normalizar(nombre).split(/[^a-z]+/).map((p) => p.replace(/(?:es|s)$/, "")).filter((p) => p.length > 2 && !RELLENO.has(p)).map((p) => p.slice(0, 6)));

/**
 * ¿Es el mismo producto con otro proveedor? La «familia» de DropKiller junta a veces cosas distintas (un champú
 * con unos juguetes), así que además los nombres deben compartir la mitad de sus palabras.
 */
export function mismoProducto(a: Pick<Candidato, "id" | "nombre" | "familia">, b: Pick<Candidato, "id" | "nombre" | "familia">): boolean {
  if (a.id === b.id || normalizar(a.nombre) === normalizar(b.nombre)) return true;
  if (a.familia === null || a.familia !== b.familia) return false;
  const [x, y] = [claves(a.nombre), claves(b.nombre)];
  const comunes = [...x].filter((p) => y.has(p)).length;
  return comunes > 0 && comunes * 2 >= Math.min(x.size, y.size);
}

/** Probabilidad de que venda 100 o más en los 30 días siguientes. */
export function sigueVendiendo(ventas7d: number, diasVenta: number): number {
  const s = c.orden.sigue_vendiendo;
  return 1 / (1 + Math.exp(-(s.base + s.ventas_7d * Math.log1p(ventas7d) + s.dias_con_venta * Math.log1p(diasVenta))));
}

export interface Escogido extends Candidato {
  precio: number; // el de la calculadora, terminado en 990
  utilidad: number;
  cpaMax: number;
  sobreprecio: number; // cuántas veces el precio que sugiere el proveedor
  probabilidad: number;
  puntaje: number; // utilidad por probabilidad de que siga vendiendo
  invima: boolean;
  rango: string; // precio bajo, medio o alto
}

export interface Seleccion { top: Escogido[]; siguientes: Escogido[]; elegibles: number; caros: number; repetidos: number }

const RANGOS = c.orden.cupos_por_precio;
const rangoDe = (precio: number) => RANGOS.find((r) => precio < r.hasta) ?? RANGOS[RANGOS.length - 1];

/** Precio, utilidad y puntaje de un candidato con los valores de la calculadora. */
export function evaluar(p: Candidato, s: Supuestos): Escogido {
  const precio = precioComercial(precioSugerido(p.costo, s));
  const queda = utilidad(precio, p.costo, s);
  const probabilidad = sigueVendiendo(p.ventas_7d, p.dias_venta);
  return { ...p, precio, utilidad: queda, cpaMax: cpaMaximo(precio, p.costo, s), sobreprecio: precio / p.sugerido, probabilidad, puntaje: queda * probabilidad, invima: c.avisar_invima.includes(p.categoria), rango: rangoDe(precio).nombre };
}

/** «decididos» son los elegidos y los descartados vigentes: ni ellos ni sus copias vuelven a proponerse. */
export function escoger(candidatos: Candidato[], s: Supuestos, decididos: Pick<Candidato, "id" | "nombre" | "familia">[] = []): Seleccion {
  const porRevisar = candidatos.filter((p) => !decididos.some((d) => mismoProducto(p, d)));
  const evaluados = porRevisar.map((p) => evaluar(p, s));
  const alcanzables = evaluados.filter((p) => p.sobreprecio <= c.orden.sobreprecio_maximo);
  alcanzables.sort((a, b) => b.puntaje - a.puntaje || a.id.localeCompare(b.id));

  const unicos: Escogido[] = []; // el mismo producto con otro proveedor cuenta una vez
  for (const p of alcanzables) if (!unicos.some((u) => mismoProducto(p, u))) unicos.push(p);
  const top: Escogido[] = [];
  const porCategoria = new Map<string, number>();
  const tomar = (lista: Escogido[], cuantos: number) => {
    let van = 0;
    for (const p of lista) {
      const deSuCategoria = porCategoria.get(p.categoria) ?? 0;
      if (van === cuantos || top.length === c.orden.tamano) break;
      if (top.includes(p) || deSuCategoria >= c.orden.max_por_categoria) continue;
      porCategoria.set(p.categoria, deSuCategoria + 1);
      top.push(p);
      van++;
    }
  };
  for (const r of RANGOS) tomar(unicos.filter((p) => p.rango === r.nombre), r.cupos);
  tomar(unicos, c.orden.tamano); // cupos que algún rango no llenó
  top.sort((a, b) => b.probabilidad - a.probabilidad || a.id.localeCompare(b.id)); // primero, el que más seguro sigue vendiendo
  return {
    top, siguientes: unicos.filter((p) => !top.includes(p)).slice(0, c.orden.siguientes),
    elegibles: unicos.length, caros: evaluados.length - alcanzables.length, repetidos: alcanzables.length - unicos.length,
  };
}
