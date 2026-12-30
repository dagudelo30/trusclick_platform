// El pago adelantado: abrir el cobro de un pedido y averiguar si ya entró la plata. Un pedido solo se marca como pagado
// cuando Whop lo dice; que el cliente haya vuelto a la tienda no prueba nada.
import { leerPago, numeroDe, PAGOS, SIN_PAGO, type AjustePago } from "../../web/src/lib/tienda";
import type { Buscar } from "./oauth";
import type { Env } from "./tipos";
import { pedirAWhop, type CodigoWhop } from "./whop";

const DE_WHOP = /^https:\/\/([a-z0-9-]+\.)?whop\.com\//;
const ahora = () => new Date().toISOString();
const anotar = (env: Env, id: number, que: string) => env.TIENDA.prepare("INSERT INTO pedido_eventos (pedido, fecha, quien, que) VALUES (?, ?, 'whop', ?)").bind(id, ahora(), que);

export async function leerAjusteDePago(env: Pick<Env, "TIENDA">): Promise<AjustePago> {
  const fila = await env.TIENDA.prepare("SELECT valor FROM ajustes WHERE clave = 'pago'").first<{ valor: string }>();
  return (fila && leerPago(JSON.parse(fila.valor))) || SIN_PAGO;
}

/** Abre el cobro. El valor sale de la base, no de quien llama. Devuelve la dirección de Whop, o null si no se pudo. */
export async function abrirCobro(env: Env, id: number, tienda: string, buscar: Buscar = (d, o) => fetch(d, o)): Promise<string | null> {
  if (!/^https:\/\/tienda\.[a-z0-9.-]+$|^http:\/\/localhost:\d+$/.test(tienda)) return null;
  const p = await env.TIENDA.prepare("SELECT intento, producto, total, pago, enlace_pago FROM pedidos WHERE id = ?").bind(id).first<{ intento: string; producto: string; total: number; pago: string; enlace_pago: string | null }>();
  if (p?.pago !== "pendiente") return null;
  if (p.enlace_pago) return p.enlace_pago;
  const r = await pedirAWhop(env, buscar, "/checkout_configurations", {
    mode: "payment", redirect_url: `${tienda}/pago/${p.intento}`, metadata: { pedido: String(numeroDe(id)), intento: p.intento },
    variant: { title: `Pedido ${numeroDe(id)}: ${p.producto}`.slice(0, 80), billing_type: "one_time", initial_price: p.total, currency: "cop", visibility: "hidden" },
  }, `${p.intento}-${id}`);
  if ("codigo" in r) return null;
  const [cobro, enlace] = [String(r.cuerpo.id ?? ""), String(r.cuerpo.purchase_url ?? "")];
  if (!cobro || !DE_WHOP.test(enlace)) return null;
  await env.TIENDA.prepare("UPDATE pedidos SET cobro = ?, enlace_pago = ? WHERE id = ?").bind(cobro, enlace, id).run();
  return enlace;
}

interface Pago { status?: unknown; substatus?: unknown; checkout_configuration_id?: unknown; metadata?: { intento?: unknown } | null }
const DEVUELTO = ["refunded", "auto_refunded", "dispute_lost"];
/** Lo que dice un pago, para nosotros. null: todavía nada. */
export function lecturaDePago(p: Pago): "pagado" | "devuelto" | null {
  if (DEVUELTO.includes(String(p.substatus))) return "devuelto";
  return p.status === "paid" ? "pagado" : null;
}

/** Le pregunta a Whop por los pagos recientes y pone al día los pedidos. Una sola consulta sirve para todos. */
export async function revisarPagos(env: Env, { dias = PAGOS.dias_para_pagar, buscar = (d, o) => fetch(d, o) }: { dias?: number; buscar?: Buscar } = {}): Promise<{ cambios: number } | { codigo: CodigoWhop; detalle?: string }> {
  const desde = new Date(Date.now() - dias * 86_400_000).toISOString();
  const { results } = await env.TIENDA.prepare("SELECT id, intento, cobro, pago, dropi FROM pedidos WHERE cobro IS NOT NULL AND pago <> 'devuelto' AND fecha > ?").bind(desde).all<{ id: number; intento: string; cobro: string; pago: string; dropi: string | null }>();
  if (results.length === 0) return { cambios: 0 };
  const pagos: Pago[] = [];
  for (let despues: string | null = null, vuelta = 0; vuelta < 5; vuelta++) {
    const r = await pedirAWhop(env, buscar, `/payments?${new URLSearchParams({ created_after: desde, first: "100", order: "created_at", direction: "desc", ...(despues ? { after: despues } : {}) })}`);
    if ("codigo" in r) return r;
    if (Array.isArray(r.cuerpo.data)) pagos.push(...(r.cuerpo.data as Pago[]));
    const sigue = r.cuerpo.page_info as { has_next_page?: unknown; end_cursor?: unknown } | undefined;
    if (sigue?.has_next_page !== true || typeof sigue.end_cursor !== "string") break;
    despues = sigue.end_cursor;
  }
  const suyos = (p: { cobro: string; intento: string }) => pagos.filter((x) => x.checkout_configuration_id === p.cobro || x.metadata?.intento === p.intento).map(lecturaDePago);
  let cambios = 0;
  for (const p of results) {
    const lecturas = suyos(p);
    // Puede haber varios intentos del mismo cobro: uno que pasó vale más que otro que falló o se devolvió.
    const nuevo = lecturas.includes("pagado") ? "pagado" : lecturas.includes("devuelto") ? "devuelto" : null;
    if (!nuevo || nuevo === p.pago) continue;
    // «contraentrega» con cobro: empezó a pagar, se pasó a recibir y al final sí pagó.
    const aviso = nuevo === "devuelto" ? "Whop devolvió este pago." : p.pago === "contraentrega" ? "Pagó por adelantado después de pasarlo a pago al recibir. Revisa que Dropi no le cobre otra vez." : null;
    const fila = await env.TIENDA.prepare("UPDATE pedidos SET pago = ?, aviso = COALESCE(?, aviso), actualizado = ? WHERE id = ? AND pago = ? RETURNING id").bind(nuevo, aviso, ahora(), p.id, p.pago).first();
    if (!fila) continue;
    await anotar(env, p.id, nuevo === "pagado" ? "Recibió el pago" : "Devolvió el pago").run();
    cambios++;
  }
  const revisados = results.map((p) => p.id);
  await env.TIENDA.prepare(`UPDATE pedidos SET pago_revisado = ? WHERE id IN (${revisados.slice(0, 90).map(() => "?").join(",")})`).bind(ahora(), ...revisados.slice(0, 90)).run();
  return { cambios };
}

const CADA = 8_000; // la página de regreso se recarga sola: no hace falta preguntar más seguido
export interface CuentaWhop { nombre: string; verificada: boolean | null; cobra: boolean | null }
/** Comprueba, sin cobrarle a nadie, que la llave abre cobros en pesos y lee pagos. Deja un enlace para ver cómo se ve. */
export async function probarWhop(env: Env, buscar: Buscar = (d, o) => fetch(d, o)): Promise<{ cuenta: CuentaWhop | null; enlace: string } | { codigo: CodigoWhop; detalle?: string }> {
  const lectura = await pedirAWhop(env, buscar, "/payments?first=1");
  if ("codigo" in lectura) return lectura;
  const cobro = await pedirAWhop(env, buscar, "/checkout_configurations", { mode: "payment", metadata: { prueba: "si" }, variant: { title: "Prueba de Trusclick", billing_type: "one_time", initial_price: 10_000, currency: "cop", visibility: "hidden" } }, `prueba-${ahora().slice(0, 10)}`);
  if ("codigo" in cobro) return cobro;
  const enlace = String(cobro.cuerpo.purchase_url ?? "");
  if (!DE_WHOP.test(enlace)) return { codigo: "whop_fallo" };
  // El nombre de la cuenta es para que los socios vean que es la correcta. Si la llave no lo deja leer, no importa.
  const r = await pedirAWhop(env, buscar, "/accounts/me");
  if ("codigo" in r) return { cuenta: null, enlace };
  const v = r.cuerpo.verification as { individual?: { status?: unknown } | null; business?: { status?: unknown } | null } | null | undefined;
  const rieles = Object.entries((r.cuerpo.capabilities ?? {}) as Record<string, unknown>).filter(([k]) => k.startsWith("accept_"));
  return { enlace, cuenta: { nombre: String(r.cuerpo.title ?? ""), verificada: v ? [v.individual?.status, v.business?.status].includes("approved") : null, cobra: rieles.length > 0 ? rieles.some(([, x]) => x === "active") : null } };
}

/** Para la página a la que vuelve el cliente. */
export async function revisarCobro(env: Env, id: number, buscar?: Buscar): Promise<void> {
  const p = await env.TIENDA.prepare("SELECT pago_revisado FROM pedidos WHERE id = ? AND pago = 'pendiente'").bind(id).first<{ pago_revisado: string | null }>();
  if (!p || (p.pago_revisado && Date.now() - Date.parse(p.pago_revisado) < CADA)) return;
  await revisarPagos(env, buscar ? { buscar } : {});
}
