// La tienda: quién vende, cómo se lee un pedido y qué se le escribe al cliente. Lo usan la pantalla, la plataforma y la
// tienda pública, para que las tres entiendan lo mismo.
import config from "../data/config.generated.json";
import DEPARTAMENTOS from "../data/ciudades.json";
import type { Ficha } from "./pagina";

// ---------- Quién vende ----------

/** Lo que exige la Ley 1480 (artículo 50) y lo que hace falta para medir los anuncios. */
export interface Vendedor { marca: string; nombre: string; nit: string; direccion: string; whatsapp: string; correo: string; entrega: string; pixel: string }
export const SIN_VENDEDOR: Vendedor = { marca: "Trusclick", nombre: "", nit: "", direccion: "", whatsapp: "", correo: "", entrega: "", pixel: "" };
const LARGOS: Record<keyof Vendedor, number> = { marca: 40, nombre: 120, nit: 20, direccion: 160, whatsapp: 20, correo: 120, entrega: 80, pixel: 20 };

/** Un celular colombiano en sus diez dígitos, o null. Acepta espacios, guiones y el +57. */
export function celular(x: unknown): string | null {
  const digitos = String(x ?? "").replace(/\D/g, "").replace(/^57(?=3\d{9}$)/, "");
  return /^3\d{9}$/.test(digitos) ? digitos : null;
}

/** Se puede guardar incompleto. Lo que esté escrito debe tener sentido. */
export function leerVendedor(x: unknown): { vendedor: Vendedor } | { campo: keyof Vendedor } {
  const o = (typeof x === "object" && x !== null ? x : {}) as Record<string, unknown>;
  const v = { ...SIN_VENDEDOR };
  for (const k of Object.keys(LARGOS) as (keyof Vendedor)[]) {
    const t = typeof o[k] === "string" ? (o[k] as string).trim() : "";
    if (t.length > LARGOS[k]) return { campo: k };
    v[k] = t;
  }
  v.marca ||= "Trusclick";
  if (v.whatsapp) { const c = celular(v.whatsapp); if (!c) return { campo: "whatsapp" }; v.whatsapp = c; }
  if (v.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.correo)) return { campo: "correo" };
  if (v.nit && !/^[\d.]{5,15}(-\d)?$/.test(v.nit)) return { campo: "nit" };
  if (v.pixel && !/^\d{10,20}$/.test(v.pixel)) return { campo: "pixel" };
  return { vendedor: v };
}

const EXIGIDOS: [keyof Vendedor, string][] = [["nombre", "nombre de quien vende"], ["nit", "NIT"], ["direccion", "dirección"], ["whatsapp", "WhatsApp"], ["correo", "correo"], ["entrega", "tiempo de entrega"]];
/** Mientras falte algo de esto, la tienda funciona solo como prueba. */
export const faltaDelVendedor = (v: Vendedor): string[] => EXIGIDOS.filter(([k]) => !v[k]).map(([, nombre]) => nombre);

/** La ficha con los datos vigentes de quien vende. */
export const conVendedor = (f: Ficha, v: Vendedor): Ficha => ({
  ...f, entrega: v.entrega || undefined,
  vendedor: { marca: v.marca, nombre: v.nombre, nit: v.nit, direccion: v.direccion, telefono: v.whatsapp, correo: v.correo },
});

// ---------- Pago adelantado ----------

export const PAGOS = config.pagos;
/** Si la tienda ofrece pagar antes, y con cuánto descuento. Lo deciden los socios. */
export interface AjustePago { activo: boolean; descuento: number }
export const SIN_PAGO: AjustePago = { activo: false, descuento: PAGOS.descuento_sugerido };
export function leerPago(x: unknown): AjustePago | null {
  const o = (typeof x === "object" && x !== null ? x : {}) as Record<string, unknown>;
  return typeof o.activo === "boolean" && typeof o.descuento === "number" && o.descuento >= 0.01 && o.descuento <= PAGOS.descuento_maximo ? { activo: o.activo, descuento: o.descuento } : null;
}
/** A la decena, para que no salgan precios como 74.091. */
export const precioAdelantado = (precio: number, descuento: number): number => Math.round((precio * (1 - descuento)) / 10) * 10;
/** Lo que se queda Whop de un pago, aproximado. */
export const comisionDe = (total: number): number => Math.round(total * PAGOS.comision + PAGOS.comision_fija);
export const MEDIOS = "Nequi, PSE, Bancolombia, Bre-B o tarjeta";

/** La ficha con las formas de pago vigentes. */
export const conPago = (f: Ficha, p: AjustePago): Ficha => (!p.activo ? { ...f, adelantado: 0 } : {
  ...f, adelantado: p.descuento, franja: "Pagas al recibir, o antes con descuento",
  preguntas: f.preguntas.map((q) => (q.p === "¿Cómo pago?" ? { ...q, r: `Como prefieras. Al recibir: le pagas al mensajero cuando lo tengas en la mano. O por adelantado, con ${Math.round(p.descuento * 100)} % de descuento, usando ${MEDIOS}.` } : q)),
});

/** «Quitamotas Eléctrico» → «quitamotas-electrico». */
export const rutaDe = (nombre: string): string => nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "") || "producto";

// ---------- Dónde se entrega ----------

export interface Ciudad { id: number; nombre: string; dropi: string; dane: string; departamento: string; departamento_dropi: string }
const CIUDADES = new Map<number, Ciudad>();
for (const d of DEPARTAMENTOS) for (const [id, nombre, dropi, dane] of d.ciudades as [number, string, string, string][]) CIUDADES.set(id, { id, nombre, dropi, dane, departamento: d.nombre, departamento_dropi: d.dropi });
export const ciudadDe = (id: number): Ciudad | undefined => CIUDADES.get(id);
/** Lo que baja el navegador del cliente: solo identificador y nombre. */
export const CIUDADES_PUBLICAS = DEPARTAMENTOS.map((d) => [d.nombre, (d.ciudades as [number, string, string, string][]).map(([id, nombre]) => [id, nombre])]);

// ---------- El pedido ----------

export interface DatosDelPedido { nombre: string; apellido: string; celular: string; ciudad: number; direccion: string; barrio: string; referencia: string }
const CAMPOS: [keyof DatosDelPedido & string, number, number][] = [["nombre", 2, 50], ["apellido", 2, 50], ["direccion", 6, 120], ["barrio", 2, 60], ["referencia", 0, 120]];

/** Revisa lo que escribió el cliente, o lo que corrigió un socio. Dice qué campo está mal. */
export function leerDatos(x: unknown): { datos: DatosDelPedido } | { campo: string } {
  const o = (typeof x === "object" && x !== null ? x : {}) as Record<string, unknown>;
  const datos: Record<string, unknown> = {};
  for (const [k, minimo, maximo] of CAMPOS) {
    // Los saltos de línea y los símbolos de etiqueta no tienen lugar en una guía de envío.
    const t = (typeof o[k] === "string" ? (o[k] as string) : "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim();
    if (t.length < minimo || t.length > maximo) return { campo: k };
    datos[k] = t;
  }
  datos.celular = celular(o.celular);
  if (!datos.celular) return { campo: "celular" };
  datos.ciudad = Number(o.ciudad);
  if (!ciudadDe(datos.ciudad as number)) return { campo: "ciudad" };
  return { datos: datos as unknown as DatosDelPedido };
}

export type EstadoDelPedido = "nuevo" | "confirmado" | "enviando" | "por_revisar" | "en_dropi" | "entregado" | "devuelto" | "cancelado";
export interface Pedido extends DatosDelPedido {
  id: number; pagina: number; producto: string; unidades: number; total: number; estado: EstadoDelPedido; prueba: number; repetido: number;
  pago: "contraentrega" | "pendiente" | "pagado" | "devuelto"; total_al_recibir: number | null; enlace_pago: string | null;
  dropi: string | null; dropi_estado: string | null; guia: string | null; aviso: string | null; fecha: string; actualizado: string;
}
/** El número que ven el cliente y Dropi. */
export const numeroDe = (id: number): number => 1000 + id;
export const pesosCo = (n: number): string => `$${Math.round(n).toLocaleString("es-CO")}`;

export const enWhatsapp = (numero: string, texto: string): string => `https://wa.me/57${numero}?text=${encodeURIComponent(texto)}`;
/** Lo que le escribe el socio al cliente para confirmar. */
export function mensajeParaConfirmar(p: Pedido, marca: string): string {
  const c = ciudadDe(p.ciudad);
  if (p.pago === "pendiente") return `Hola ${p.nombre}, te escribimos de ${marca}. Vimos que ibas a pagar ${p.producto} y no terminó de pasar. Si quieres, sigues aquí: ${p.enlace_pago ?? ""}\n\nO te lo enviamos y pagas ${pesosCo(p.total_al_recibir ?? p.total)} cuando lo recibas. ¿Qué prefieres?`;
  return `Hola ${p.nombre}, te escribimos de ${marca}. Recibimos tu pedido ${numeroDe(p.id)}: ${p.producto} por ${pesosCo(p.total)}, ${p.pago === "pagado" ? "que ya está pago" : "y lo pagas al recibir"}.\n\nLo enviamos a: ${p.direccion}, barrio ${p.barrio}${p.referencia ? ` (${p.referencia})` : ""}, ${c?.nombre}, ${c?.departamento}.\n\n¿Nos confirmas que los datos están bien y que vas a estar para recibirlo?`;
}
/** Lo que manda el cliente desde la página, cuando quiere adelantar la confirmación. */
export const mensajeDelCliente = (id: number, producto: string): string => `Hola, confirmo mi pedido ${numeroDe(id)}: ${producto}.`;

/** Qué significa para nosotros lo que dice Dropi. Lo que no se reconoce sigue en camino. */
export function estadoSegunDropi(dropi: string): EstadoDelPedido {
  const e = dropi.toUpperCase().trim();
  if (/^ENTREGAD[OA]$/.test(e)) return "entregado";
  if (/^DEVOLUCI[OÓ]N$|^DEVUELT[OA]$/.test(e)) return "devuelto";
  if (/^(CANCELAD[OA]|RECHAZAD[OA]|ANULAD[OA]|GUIA_ANULADA)$/.test(e)) return "cancelado";
  return "en_dropi";
}
