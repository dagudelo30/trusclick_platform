// El pago adelantado: abrir el cobro de un pedido y averiguar si ya entró la plata. Un pedido solo se marca como pagado
// cuando Whop lo dice; que el cliente haya vuelto a la tienda no prueba nada.
import { leerPago, numeroDe, PAGOS, SIN_PAGO, type AjustePago } from "../../web/src/lib/tienda";
import type { Buscar } from "./oauth";
import type { Env } from "./tipos";
import { pedirAWhop, type CodigoWhop, type RespuestaDeWhop } from "./whop";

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
  const cuenta = await env.TIENDA.prepare("SELECT valor FROM ajustes WHERE clave = 'whop_cuenta'").first<{ valor: string }>();
  const r = await pedirAWhop(env, buscar, "/checkout_configurations", {
    mode: "payment", ...(cuenta ? { account_id: cuenta.valor } : {}), redirect_url: `${tienda}/pago/${p.intento}`, metadata: { pedido: String(numeroDe(id)), intento: p.intento },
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
/** Una consulta de prueba: qué se intentó, qué permisos usa y qué contestó Whop si no se pudo. */
export interface PasoWhop { que: string; ok: boolean; necesario: boolean; permisos: string[]; codigo?: CodigoWhop; detalle?: string }
export interface PruebaWhop { pasos: PasoWhop[]; termina: string; cuenta: CuentaWhop | null; enlace: string | null }

/** Comprueba, sin cobrarle a nadie, lo que la llave puede hacer. Prueba todo aunque algo falle, para decir qué falta de una vez. */
export async function probarWhop(env: Env, buscar: Buscar = (d, o) => fetch(d, o)): Promise<PruebaWhop | { codigo: "sin_whop" }> {
  const llave = env.WHOP_API_KEY?.trim();
  if (!llave) return { codigo: "sin_whop" };
  const paso = (que: string, necesario: boolean, permisos: string[], r: RespuestaDeWhop): PasoWhop => ({ que, necesario, permisos, ok: !("codigo" in r), ...("codigo" in r ? { codigo: r.codigo, ...(r.detalle ? { detalle: r.detalle } : {}) } : {}) });

  const yo = await pedirAWhop(env, buscar, "/accounts/me");
  const id = "cuerpo" in yo && /^biz_\w+$/.test(String(yo.cuerpo.id)) ? String(yo.cuerpo.id) : null;
  const pagos = await pedirAWhop(env, buscar, "/payments?first=1");
  const cobro = await pedirAWhop(env, buscar, "/checkout_configurations", { mode: "payment", ...(id ? { account_id: id } : {}), metadata: { prueba: "si" }, variant: { title: "Prueba de Trusclick", billing_type: "one_time", initial_price: 10_000, currency: "cop", visibility: "hidden" } }, crypto.randomUUID());
  const direccion = "cuerpo" in cobro ? String(cobro.cuerpo.purchase_url ?? "") : "";
  const enlace = DE_WHOP.test(direccion) ? direccion : null;
  if (id) await env.TIENDA.prepare("INSERT INTO ajustes (clave, valor) VALUES ('whop_cuenta', ?1) ON CONFLICT (clave) DO UPDATE SET valor = ?1").bind(id).run();

  let cuenta: CuentaWhop | null = null;
  if ("cuerpo" in yo) {
    const v = yo.cuerpo.verification as { individual?: { status?: unknown } | null; business?: { status?: unknown } | null } | null | undefined;
    const rieles = Object.entries((yo.cuerpo.capabilities ?? {}) as Record<string, unknown>).filter(([k]) => k.startsWith("accept_"));
    cuenta = { nombre: String(yo.cuerpo.title ?? ""), verificada: v ? [v.individual?.status, v.business?.status].includes("approved") : null, cobra: rieles.length > 0 ? rieles.some(([, x]) => x === "active") : null };
  }
  return {
    termina: llave.slice(-4), cuenta, enlace,
    pasos: [
      paso("Abrir un cobro en pesos", true, ["checkout_configuration:create", "checkout_configuration:basic:read", "plan:create", "access_pass:create", "access_pass:update"], "cuerpo" in cobro && !enlace ? { codigo: "whop_fallo", detalle: "Whop no devolvió el enlace de pago" } : cobro),
      paso("Saber si un pago entró", true, ["payment:basic:read"], pagos),
      paso("Ver de qué cuenta es la llave", false, ["company:basic:read"], yo),
    ],
  };
}

/** Para la página a la que vuelve el cliente. */
export async function revisarCobro(env: Env, id: number, buscar?: Buscar): Promise<void> {
  const p = await env.TIENDA.prepare("SELECT pago_revisado FROM pedidos WHERE id = ? AND pago = 'pendiente'").bind(id).first<{ pago_revisado: string | null }>();
  if (!p || (p.pago_revisado && Date.now() - Date.parse(p.pago_revisado) < CADA)) return;
  await revisarPagos(env, buscar ? { buscar } : {});
}
