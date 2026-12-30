// Los pedidos: de la tienda a Dropi. Crear la orden despacha un paquete de verdad, así que solo pasa cuando un socio lo
// confirma en la pantalla, una vez por pedido, y nunca se repite sola: ante la duda, el pedido queda «por revisar».
import { Hono } from "hono";
import { ciudadDe, estadoSegunDropi, leerDatos, numeroDe, type Pedido } from "../../web/src/lib/tienda";
import { revisarPagos } from "./cobros";
import { dropi, encontrar, leerCotizacion, leerProducto } from "./dropi";
import { ErrorConexion, type Buscar } from "./oauth";
import type { Consultas } from "./servicio";
import type { Env, Variables } from "./tipos";

const SIN_CACHE = { "cache-control": "no-store" };
const CAMPOS = "id, pagina, producto, unidades, total, nombre, apellido, celular, ciudad, direccion, barrio, referencia, estado, prueba, repetido, dropi, dropi_estado, guia, aviso, fecha, actualizado, pago, total_al_recibir, enlace_pago";
const POR_TURNO = 15; // cada pedido es una consulta, y el plan gratis de Cloudflare permite 50 por solicitud

type Objeto = Record<string, unknown>;
const objeto = (x: unknown): Objeto => (typeof x === "object" && x !== null && !Array.isArray(x) ? (x as Objeto) : {});
const lista = (x: unknown): Objeto[] => (Array.isArray(x) ? x.map(objeto) : []);
const numero = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
const ahora = () => new Date().toISOString();

const leer = (env: Env, id: number) => env.TIENDA.prepare(`SELECT ${CAMPOS} FROM pedidos WHERE id = ?`).bind(id).first<Pedido>();
const anotar = (env: Env, id: number, quien: string, que: string) => env.TIENDA.prepare("INSERT INTO pedido_eventos (pedido, fecha, quien, que) VALUES (?, ?, ?, ?)").bind(id, ahora(), quien, que);

/** El producto sale de la página publicada: si se cambió de proveedor, los pedidos pendientes van al nuevo. */
async function productoDe(env: Env, pagina: number): Promise<{ id: string; nombre: string } | null> {
  const fila = await env.TIENDA.prepare("SELECT producto, producto_nombre, nombre FROM publicadas WHERE pagina = ?").bind(pagina).first<{ producto: string | null; producto_nombre: string | null; nombre: string }>();
  if (!fila?.producto) return null;
  if (fila.producto_nombre) return { id: fila.producto, nombre: fila.producto_nombre };
  const visto = await env.DB.prepare("SELECT nombre FROM candidatos WHERE id = ? ORDER BY fecha DESC LIMIT 1").bind(fila.producto).first<{ nombre: string }>();
  return { id: fila.producto, nombre: visto?.nombre ?? fila.nombre };
}

const nombreDeVariante = (v: Objeto): string => lista(v.attributes).map((a) => String(a.value ?? "")).filter(Boolean).join(", ") || `Variante ${String(v.id)}`;

/** Todo lo que conviene ver antes de despachar. Solo consulta. */
async function preparar(env: Env, p: Pedido, buscar?: Buscar) {
  const producto = await productoDe(env, p.pagina);
  if (!producto) return { codigo: "sin_producto" } as const;
  const ciudad = ciudadDe(p.ciudad);
  if (!ciudad) return { codigo: "respuesta_inesperada" } as const;
  const consultas = await dropi.conectar(env, { buscar });
  const encontrado = await encontrar(consultas, producto.id, producto.nombre);
  if (!encontrado) return { codigo: "no_esta_en_dropi" } as const;
  const leido = leerProducto(encontrado);
  const variantes = lista(encontrado.variations).map((v) => ({ id: Number(v.id), nombre: nombreDeVariante(v), stock: numero(v.stock) ?? 0, costo: numero(v.sale_price) }));
  const cotizacion = await consultas.consultar("quote_shipping", {
    cash_on_delivery: p.pago !== "pagado", destination_city: { id: ciudad.id, dane_code: ciudad.dane, zip_code: null },
    products: [{ id: Number(producto.id), type: variantes.length > 0 ? "VARIABLE" : "SIMPLE", quantity: p.unidades, price: Math.floor(p.total / p.unidades), variation_id: leido.para_cotizar }],
  }).then((x) => leerCotizacion(ciudad.nombre, x)).catch((error: unknown) => {
    if (error instanceof ErrorConexion && error.codigo === "herramienta_fallo") return null; // ninguna transportadora cotizó
    throw error;
  });
  // Qué tan seguido recibe sus pedidos ese celular, según Dropi. Si no lo sabe, no se dice nada.
  const comprador = objeto(await consultas.consultar("get_customer_fingerprint_profile", { phone: p.celular }).catch(() => null));
  return {
    producto: { id: producto.id, nombre: leido.nombre, costo: leido.costo, stock: leido.stock }, variantes,
    envio: cotizacion?.minimo ? { valor: cotizacion.minimo, transportadora: cotizacion.transportadora } : null,
    comprador: numero(comprador.delivery_probability) !== null ? { entrega: comprador.delivery_probability as number, devuelve: numero(comprador.return_probability) ?? 0, tipo: String(comprador.buyer_type ?? ""), riesgo: String(comprador.risk_label ?? "") } : null,
  };
}

const ordenDe = (r: Objeto): string | null => {
  const x = r.order_id ?? objeto(r.order).order_id ?? objeto(r.order).id ?? r.id;
  return (typeof x === "number" || typeof x === "string") && /^\d{1,15}$/.test(String(x)) ? String(x) : null;
};

/** Con estos errores se sabe que Dropi no alcanzó a crear nada. Con cualquier otro, no se sabe. */
const SIN_CREAR = ["sin_llave", "sin_conectar", "permiso_vencido", "sin_renovacion", "sin_plan", "rechazada", "ocupada", "sin_cupo"];
const DUDOSO = /time.?out|tiempo de espera|network|conexi[oó]n|50\d|unavailable|no respondi/i;

async function crearEnDropi(env: Env, id: number, variante: number | null, quien: string, buscar?: Buscar): Promise<{ codigo: string } | { orden: string }> {
  const antes = await leer(env, id);
  if (!antes) return { codigo: "no_existe" };
  const [producto, ciudad] = [await productoDe(env, antes.pagina), ciudadDe(antes.ciudad)];
  if (!producto || !ciudad) return { codigo: "sin_producto" };

  // Entre que pagó y que se despacha, el pago se pudo devolver. Si Whop no contesta, vale lo último que dijo.
  if (antes.pago === "pagado") {
    await revisarPagos(env, { dias: 30, buscar }).catch(() => null);
    if ((await leer(env, id))?.pago === "devuelto") return { codigo: "pago_devuelto" };
  }

  // Quien logra este cambio es el único que puede crear la orden: dos toques, o dos socios a la vez, no crean dos.
  const p = await env.TIENDA.prepare(`UPDATE pedidos SET estado = 'enviando', aviso = NULL, actualizado = ? WHERE id = ? AND estado = 'confirmado' AND dropi IS NULL AND pago IN ('contraentrega', 'pagado') RETURNING ${CAMPOS}`).bind(ahora(), id).first<Pedido>();
  if (!p) return { codigo: "ya_cambio" };
  const dejar = (estado: "confirmado" | "por_revisar", aviso: string) => env.TIENDA.batch([
    env.TIENDA.prepare("UPDATE pedidos SET estado = ?, aviso = ?, actualizado = ? WHERE id = ? AND estado = 'enviando'").bind(estado, aviso.slice(0, 300), ahora(), id),
    anotar(env, id, "dropi", estado === "confirmado" ? "No aceptó la orden" : "No se supo si quedó creada"),
  ]);

  let consultas: Consultas;
  try {
    consultas = await dropi.conectar(env, { buscar });
  } catch (error) {
    await dejar("confirmado", "No hubo conexión con Dropi. La orden no se creó.");
    return { codigo: error instanceof ErrorConexion ? error.codigo : "base" };
  }
  let respuesta: Objeto;
  try {
    respuesta = objeto(await consultas.consultar("create_order", {
      name: p.nombre, surname: p.apellido, phone: p.celular, dir: `${p.direccion}, barrio ${p.barrio}${p.referencia ? `. ${p.referencia}` : ""}`,
      state: ciudad.departamento_dropi, city: ciudad.dropi, colonia: p.barrio, rate_type: p.pago === "pagado" ? "SIN RECAUDO" : "CON RECAUDO",
      products: [{ id: Number(producto.id), price: Math.floor(p.total / p.unidades), quantity: p.unidades, ...(variante ? { variation_id: variante } : {}) }],
      shop_order_id: `TC-${numeroDe(id)}`, shop_order_number: String(numeroDe(id)), notes: `Trusclick ${numeroDe(id)}`,
    }));
  } catch (error) {
    const codigo = error instanceof ErrorConexion ? error.codigo : "sin_respuesta";
    const dicho = error instanceof ErrorConexion ? error.respuesta : "";
    if (SIN_CREAR.includes(codigo) || (codigo === "herramienta_fallo" && !DUDOSO.test(dicho))) {
      await dejar("confirmado", dicho || "Dropi no aceptó la orden.");
      return { codigo: codigo === "herramienta_fallo" ? "dropi_no_acepto" : codigo };
    }
    await dejar("por_revisar", "Dropi no respondió a tiempo. Puede que la orden sí haya quedado creada.");
    return { codigo: "por_revisar" };
  }
  const orden = ordenDe(respuesta);
  if (!orden) {
    await dejar("por_revisar", "Dropi respondió sin número de orden.");
    return { codigo: "por_revisar" };
  }
  await enlazar(env, id, orden, String(respuesta.status ?? objeto(respuesta.order).status ?? "PENDIENTE"), quien, `Creó la orden ${orden} en Dropi`);
  return { orden };
}

const enlazar = (env: Env, id: number, orden: string, estado: string, quien: string, que: string) => env.TIENDA.batch([
  env.TIENDA.prepare("UPDATE pedidos SET estado = ?, dropi = ?, dropi_estado = ?, aviso = NULL, actualizado = ? WHERE id = ?").bind(estadoSegunDropi(estado), orden, estado, ahora(), id),
  anotar(env, id, quien, que),
]);

/** Busca en Dropi una orden de este cliente que no esté enlazada a otro pedido. */
async function buscarOrden(env: Env, p: Pedido, quien: string, buscar?: Buscar): Promise<{ codigo: string } | { orden: string }> {
  const consultas = await dropi.conectar(env, { buscar });
  const desde = new Date(Math.max(Date.parse(p.fecha), Date.now() - 80 * 86_400_000)).toISOString().slice(0, 10);
  const r = objeto(await consultas.consultar("list_orders", { from: desde, text_to_search: p.nombre, result_number: 50 }));
  for (const o of lista(r.items)) {
    const orden = ordenDe(o);
    const suyo = String(o.shop_order_id ?? "") === `TC-${numeroDe(p.id)}` || String(o.customer_phone ?? o.phone ?? "").replace(/\D/g, "").endsWith(p.celular);
    if (!orden || !suyo || (await env.TIENDA.prepare("SELECT id FROM pedidos WHERE dropi = ?").bind(orden).first())) continue;
    await enlazar(env, p.id, orden, String(o.status ?? "PENDIENTE"), quien, `Encontró la orden ${orden} en Dropi`);
    return { orden };
  }
  return { codigo: "no_aparece" };
}

/** Pregunta cómo van las que están en camino, empezando por las que llevan más tiempo sin mirarse. */
export async function actualizarPedidos(env: Env, buscar?: Buscar): Promise<number> {
  const { results } = await env.TIENDA.prepare("SELECT id, dropi, dropi_estado, guia FROM pedidos WHERE estado = 'en_dropi' AND dropi IS NOT NULL ORDER BY actualizado LIMIT ?").bind(POR_TURNO).all<{ id: number; dropi: string; dropi_estado: string | null; guia: string | null }>();
  if (results.length === 0) return 0;
  const consultas = await dropi.conectar(env, { buscar });
  let cambios = 0;
  for (const p of results) {
    const r = objeto(await consultas.consultar("get_order", { id: p.dropi }).catch((error: unknown) => {
      if (error instanceof ErrorConexion && error.codigo === "herramienta_fallo") return null; // esa orden no se dejó leer; las demás sí
      throw error;
    }));
    const estado = typeof r.status === "string" && r.status ? r.status : p.dropi_estado;
    const guia = typeof r.tracking_code === "string" && r.tracking_code ? r.tracking_code : p.guia;
    const cambio = estado !== p.dropi_estado;
    await env.TIENDA.batch([
      env.TIENDA.prepare("UPDATE pedidos SET estado = ?, dropi_estado = ?, guia = ?, actualizado = ? WHERE id = ?").bind(estadoSegunDropi(estado ?? ""), estado, guia, ahora(), p.id),
      ...(cambio ? [anotar(env, p.id, "dropi", `Pasó a ${estado}`)] : []),
    ]);
    if (cambio) cambios++;
  }
  return cambios;
}

/** Los cambios que hace una persona, y desde qué estados. Lo que ya está en Dropi se cancela en Dropi. */
const CAMBIOS: Record<string, { desde: string[]; que: string }> = {
  confirmado: { desde: ["nuevo", "cancelado"], que: "Confirmó con el cliente" },
  cancelado: { desde: ["nuevo", "confirmado"], que: "Canceló el pedido" },
  nuevo: { desde: ["confirmado", "cancelado"], que: "Lo devolvió a nuevos" },
};

export function rutasDePedidos(buscar?: Buscar) {
  const rutas = new Hono<{ Bindings: Env; Variables: Variables }>();
  rutas.use("*", async (c, next) => {
    if (c.req.method !== "GET" && !(c.req.header("content-type") ?? "").toLowerCase().startsWith("application/json")) return c.json({ codigo: "respuesta_inesperada" }, 415, SIN_CACHE);
    return next();
  });
  rutas.onError((error, c) => {
    const codigo = error instanceof ErrorConexion ? error.codigo : "base";
    console.warn(`Pedidos: ${codigo}`); // sin datos del cliente
    return c.json({ codigo }, codigo === "base" ? 503 : 502, SIN_CACHE);
  });
  const quien = (correo: string) => correo.split("@")[0];
  const cuerpo = async (c: { req: { json(): Promise<unknown> } }) => objeto(await c.req.json().catch(() => null));

  rutas.get("/", async (c) => {
    const [pedidos, paginas] = await Promise.all([
      c.env.TIENDA.prepare(`SELECT ${CAMPOS} FROM pedidos ORDER BY id DESC LIMIT 300`).bind().all(),
      c.env.TIENDA.prepare("SELECT pagina, nombre, ruta, producto FROM publicadas").bind().all(),
    ]);
    return c.json({ pedidos: pedidos.results, paginas: paginas.results }, 200, SIN_CACHE);
  });

  rutas.get("/:id{[0-9]+}/eventos", async (c) => {
    const { results } = await c.env.TIENDA.prepare("SELECT fecha, quien, que FROM pedido_eventos WHERE pedido = ? ORDER BY id").bind(Number(c.req.param("id"))).all();
    return c.json({ eventos: results }, 200, SIN_CACHE);
  });

  rutas.post("/actualizar", async (c) => c.json({ cambios: await actualizarPedidos(c.env, buscar) }, 200, SIN_CACHE));

  rutas.post("/:id{[0-9]+}/estado", async (c) => {
    const id = Number(c.req.param("id"));
    const { estado } = await cuerpo(c);
    if (estado === "confirmado" && (await leer(c.env, id))?.pago === "pendiente") return c.json({ codigo: "falta_pago" }, 409, SIN_CACHE);
    const cambio = Object.hasOwn(CAMBIOS, String(estado)) ? CAMBIOS[String(estado)] : null;
    if (!cambio) return c.json({ codigo: "respuesta_inesperada" }, 400, SIN_CACHE);
    const fila = await c.env.TIENDA.prepare(`UPDATE pedidos SET estado = ?, actualizado = ? WHERE id = ? AND dropi IS NULL AND estado IN (${cambio.desde.map(() => "?").join(", ")}) RETURNING id`).bind(String(estado), ahora(), id, ...cambio.desde).first();
    if (!fila) return c.json({ codigo: "ya_cambio" }, 409, SIN_CACHE);
    await anotar(c.env, id, quien(c.get("correo")), cambio.que).run();
    return c.json(await leer(c.env, id), 200, SIN_CACHE);
  });

  // Los pagos que hayan entrado. La pantalla lo pide mientras haya alguien pagando.
  rutas.post("/pagos", async (c) => {
    const r = await revisarPagos(c.env, { buscar });
    return "codigo" in r ? c.json(r, 502, SIN_CACHE) : c.json(r, 200, SIN_CACHE);
  });

  // El cliente se arrepintió de pagar antes: vuelve al precio completo y se cobra al entregar.
  rutas.post("/:id{[0-9]+}/al-recibir", async (c) => {
    const id = Number(c.req.param("id"));
    await revisarPagos(c.env, { buscar }).catch(() => null); // por si acaba de pagar
    const fila = await c.env.TIENDA.prepare("UPDATE pedidos SET pago = 'contraentrega', total = COALESCE(total_al_recibir, total), actualizado = ? WHERE id = ? AND pago IN ('pendiente', 'devuelto') AND dropi IS NULL RETURNING id").bind(ahora(), id).first();
    if (!fila) return c.json({ codigo: "ya_cambio" }, 409, SIN_CACHE);
    await anotar(c.env, id, quien(c.get("correo")), "Lo pasó a pago al recibir").run();
    return c.json(await leer(c.env, id), 200, SIN_CACHE);
  });

  rutas.post("/:id{[0-9]+}/datos", async (c) => {
    const id = Number(c.req.param("id"));
    const r = leerDatos(await cuerpo(c));
    if ("campo" in r) return c.json({ codigo: "dato_malo", detalle: r.campo }, 400, SIN_CACHE);
    const d = r.datos;
    const fila = await c.env.TIENDA.prepare("UPDATE pedidos SET nombre = ?, apellido = ?, celular = ?, ciudad = ?, direccion = ?, barrio = ?, referencia = ?, actualizado = ? WHERE id = ? AND estado IN ('nuevo', 'confirmado') RETURNING id")
      .bind(d.nombre, d.apellido, d.celular, d.ciudad, d.direccion, d.barrio, d.referencia, ahora(), id).first();
    if (!fila) return c.json({ codigo: "ya_cambio" }, 409, SIN_CACHE);
    await anotar(c.env, id, quien(c.get("correo")), "Corrigió los datos de entrega").run();
    return c.json(await leer(c.env, id), 200, SIN_CACHE);
  });

  rutas.post("/:id{[0-9]+}/preparar", async (c) => {
    const p = await leer(c.env, Number(c.req.param("id")));
    if (!p) return c.json({ codigo: "no_existe" }, 404, SIN_CACHE);
    const r = await preparar(c.env, p, buscar);
    return c.json(r, "codigo" in r ? 409 : 200, SIN_CACHE);
  });

  // El único lugar que despacha. La pantalla manda «despachar: true» desde el botón de confirmar, con el total a la vista.
  rutas.post("/:id{[0-9]+}/crear", async (c) => {
    const { variante, despachar, total } = await cuerpo(c);
    const id = Number(c.req.param("id"));
    const p = await leer(c.env, id);
    if (!p) return c.json({ codigo: "no_existe" }, 404, SIN_CACHE);
    if (despachar !== true || total !== p.total || (variante != null && !Number.isInteger(variante))) return c.json({ codigo: "respuesta_inesperada" }, 400, SIN_CACHE);
    const r = await crearEnDropi(c.env, id, (variante as number | null) ?? null, quien(c.get("correo")), buscar);
    return c.json({ ...r, pedido: await leer(c.env, id) }, "codigo" in r ? 409 : 200, SIN_CACHE);
  });

  rutas.post("/:id{[0-9]+}/buscar", async (c) => {
    const p = await leer(c.env, Number(c.req.param("id")));
    if (!p || !["enviando", "por_revisar"].includes(p.estado)) return c.json({ codigo: "ya_cambio" }, 409, SIN_CACHE);
    const r = await buscarOrden(c.env, p, quien(c.get("correo")), buscar);
    return c.json({ ...r, pedido: await leer(c.env, p.id) }, "codigo" in r ? 409 : 200, SIN_CACHE);
  });

  // Alguien miró en Dropi y la orden no está: el pedido vuelve a quedar listo para enviar.
  rutas.post("/:id{[0-9]+}/soltar", async (c) => {
    const id = Number(c.req.param("id"));
    // Un envío de hace menos de dos minutos todavía puede estar en curso.
    const fila = await c.env.TIENDA.prepare("UPDATE pedidos SET estado = 'confirmado', aviso = NULL, actualizado = ?1 WHERE id = ?2 AND dropi IS NULL AND (estado = 'por_revisar' OR (estado = 'enviando' AND actualizado < ?3)) RETURNING id").bind(ahora(), id, new Date(Date.now() - 120_000).toISOString()).first();
    if (!fila) return c.json({ codigo: "ya_cambio" }, 409, SIN_CACHE);
    await anotar(c.env, id, quien(c.get("correo")), "Revisó en Dropi: la orden no estaba").run();
    return c.json(await leer(c.env, id), 200, SIN_CACHE);
  });

  // Para las pruebas y para cuando un cliente pide que borren sus datos.
  rutas.post("/:id{[0-9]+}/borrar", async (c) => {
    const id = Number(c.req.param("id"));
    await c.env.TIENDA.batch([
      c.env.TIENDA.prepare("DELETE FROM pedido_eventos WHERE pedido = (SELECT id FROM pedidos WHERE id = ? AND estado = 'cancelado' AND pago <> 'pagado')").bind(id),
      c.env.TIENDA.prepare("DELETE FROM pedidos WHERE id = ? AND estado = 'cancelado' AND pago <> 'pagado'").bind(id),
    ]);
    const queda = await leer(c.env, id);
    return queda ? c.json({ codigo: "ya_cambio" }, 409, SIN_CACHE) : c.json({ ok: true }, 200, SIN_CACHE);
  });

  return rutas;
}
