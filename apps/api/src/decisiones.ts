// Elegir o descartar un producto. La decisión la comparten los socios y se puede deshacer.
import config from "../../web/src/data/config.generated.json";
import { hoyEnColombia } from "./captura";
import type { Env } from "./tipos";

const { descarte } = config.seleccion_diaria;
const CAMPOS = "id, uuid, nombre, categoria, proveedor, verificado, familia, imagen, creado, costo, sugerido, stock, ventas_7d, ventas_30d, dias_venta";

export interface Pedido { producto: string; decision: "elegido" | "descartado"; motivo: string | null; siempre: boolean }

export function validarPedido(cuerpo: unknown): Pedido | null {
  if (typeof cuerpo !== "object" || cuerpo === null) return null;
  const { producto, decision, motivo, siempre } = cuerpo as Record<string, unknown>;
  if (typeof producto !== "string" || !/^[\w-]{1,64}$/.test(producto)) return null;
  if (decision === "elegido") return { producto, decision, motivo: null, siempre: false };
  if (decision !== "descartado" || typeof motivo !== "string" || !Object.hasOwn(descarte.motivos, motivo)) return null;
  return { producto, decision, motivo, siempre: siempre === true };
}

const sumarDias = (fecha: string, dias: number) => new Date(Date.parse(`${fecha}T12:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);

interface Fila { producto: string; decision: string; motivo: string | null; vence: string | null; datos: string; autor: string; fecha: string }

/** Las decisiones vigentes hoy, de la más reciente a la más antigua. */
export async function leerDecisiones(env: Env) {
  const { results } = await env.DB.prepare(
    "SELECT producto, decision, motivo, vence, datos, autor, fecha FROM decisiones WHERE anulada_en IS NULL AND (vence IS NULL OR vence > ?) ORDER BY id DESC",
  ).bind(hoyEnColombia()).all<Fila>();
  return results.map(({ datos, ...d }) => ({ ...d, datos: JSON.parse(datos) as unknown }));
}

/** «no_existe» si nunca fue candidato; «ya_decidido» si tiene una decisión vigente, propia o de otro socio. */
export async function decidir(env: Env, p: Pedido, autor: string): Promise<"ok" | "no_existe" | "ya_decidido"> {
  // Los datos salen de la base, no de lo que mande la pantalla.
  const candidato = await env.DB.prepare(`SELECT ${CAMPOS} FROM candidatos WHERE id = ? ORDER BY fecha DESC LIMIT 1`).bind(p.producto).first();
  if (!candidato) return "no_existe";
  const hoy = hoyEnColombia();
  const momento = new Date().toISOString();
  await env.DB.prepare("UPDATE decisiones SET anulada_en = ?, anulada_por = 'vencimiento' WHERE producto = ? AND anulada_en IS NULL AND vence <= ?").bind(momento, p.producto, hoy).run();
  const nueva = await env.DB.prepare(
    `INSERT INTO decisiones (producto, decision, motivo, vence, datos, autor, fecha) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (producto) WHERE anulada_en IS NULL DO NOTHING RETURNING id`,
  ).bind(p.producto, p.decision, p.motivo, p.decision === "descartado" && !p.siempre ? sumarDias(hoy, descarte.dias) : null, JSON.stringify(candidato), autor, momento).first();
  return nueva ? "ok" : "ya_decidido";
}

export async function deshacer(env: Env, producto: string, autor: string): Promise<void> {
  await env.DB.prepare("UPDATE decisiones SET anulada_en = ?, anulada_por = ? WHERE producto = ? AND anulada_en IS NULL").bind(new Date().toISOString(), autor, producto).run();
}
