import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fichaDePrueba } from "../../web/src/lib/ficha-de-prueba";
import type { Pedido } from "../../web/src/lib/tienda";
import { baseReal } from "./base-de-prueba.mjs";
import { abrirCobro, lecturaDePago, revisarCobro, revisarPagos } from "./cobros";
import { crearFalso, type Falso } from "./dropkiller-de-prueba.mjs";
import { crearApp } from "./index";
import type { Buscar } from "./oauth";
import { CONFIGURADO, crearEmisor, entorno, pedir, type Emisor } from "./pruebas";
import { crearTienda, type EnvTienda } from "./tienda/index";
import type { Env } from "./tipos";
import { crearWhop, type WhopFalso } from "./whop-de-prueba.mjs";

const SITIO = "https://tienda.ejemplo.workers.dev";
const LAMINA = `data:image/webp;base64,${btoa("lamina")}`;
const PEDIDO = { ruta: "lampara-de-prueba", unidades: "2", nombre: "Luz", apellido: "Prueba", celular: "300 123 4567", ciudad: "1221", direccion: "Calle 10 # 23-45", barrio: "Centro", empresa: "", acepto: "on", pago: "ahora" };
const PRODUCTO = "items[1]:\n  - id: 123\n    name: lampara led x\n    sale_price: 18000\n    stock: 50\n    variations[0]:\ncount: 1";

let emisor: Emisor;
let sesion: string;
let env: Env;
let publica: EnvTienda;
let whop: WhopFalso;
let falso: Falso;
let app: ReturnType<typeof crearApp>;
let ordenes: Record<string, unknown>[];
let cotizadas: Record<string, unknown>[];
const tienda = crearTienda();
const buscar: Buscar = async (d, o) => { const s = new Request(d as string, o); return new URL(s.url).host === "api.whop.com" ? whop.atender(s) : falso.atender(s); };

beforeAll(async () => {
  emisor = await crearEmisor();
  sesion = await emisor.sesion();
});
beforeEach(async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  [whop, ordenes, cotizadas] = [crearWhop(), [], []];
  falso = crearFalso("https://mcp.dropi.co", { ruta: "/mcp", responder: ((h: string, a: Record<string, unknown>) => {
    if (h === "create_order") ordenes.push(a);
    if (h === "quote_shipping") cotizadas.push(a);
    return { texto: ({ list_products: PRODUCTO, create_order: "order_id: 555\nstatus: PENDIENTE" } as Record<string, string>)[h] ?? "items[0]:\ncount: 0" };
  }) as never });
  env = entorno({ ...CONFIGURADO, DB: baseReal(), TIENDA: baseReal("tienda"), LLAVE_CONEXIONES: "una-llave-de-prueba-de-mas-de-32-caracteres", WHOP_API_KEY: "llave-de-prueba" }).env;
  publica = { TIENDA: env.TIENDA, COBROS: { abrir: (id, sitio) => abrirCobro(env, id, sitio, buscar), revisar: (id) => revisarCobro(env, id, buscar) } };
  app = crearApp({ llaves: emisor.llaves, buscar });
  const { ir } = (await (await enviar("/api/conexiones/dropi/conectar", {})).json()) as { ir: string };
  const vuelta = new URL(falso.aprobar(ir));
  await app.request(pedir(vuelta.pathname + vuelta.search, sesion), {}, env);
  const { id } = (await (await enviar("/api/paginas", { ficha: fichaDePrueba(), foto: LAMINA, producto: "123", producto_nombre: "lampara led x" })).json()) as { id: number };
  await enviar("/api/tienda/vendedor", { marca: "Marca", nombre: "Ana", nit: "900123456-7", direccion: "Calle 1", whatsapp: "3009998877", correo: "a@ejemplo.test", entrega: "2 días", pixel: "1234567890" });
  for (const clave of ["portada", "par"]) await enviar("/api/tienda/lamina", { pagina: id, lote: "1700000000000", clave, datos: LAMINA });
  await enviar("/api/tienda/publicar", { pagina: id, lote: "1700000000000" });
});

const enviar = (ruta: string, cuerpo: unknown) => app.request(new Request(pedir(ruta, sesion), { method: "POST", body: JSON.stringify(cuerpo), headers: { "content-type": "application/json", "cf-access-jwt-assertion": sesion } }), {}, env);
const encender = (descuento = 0.05) => enviar("/api/tienda/pago", { activo: true, descuento });
const visitar = async (ruta: string) => (await tienda.request(new Request(SITIO + ruta), {}, publica)).text();
let turno = 0;
const comprar = (cambio: object = {}) => tienda.request(new Request(`${SITIO}/pedido`, { method: "POST", body: JSON.stringify({ ...PEDIDO, intento: `intento-de-prueba-${String(++turno).padStart(6, "0")}`, ...cambio }), headers: { "content-type": "application/json", origin: SITIO } }), {}, publica);
const pedidos = async () => ((await (await app.request(pedir("/api/pedidos", sesion), {}, env)).json()) as { pedidos: Pedido[] }).pedidos;
const confirmar = () => enviar("/api/pedidos/1/estado", { estado: "confirmado" });
/** Pasa el tiempo suficiente para que la página de regreso vuelva a preguntar. */
const esperar = () => env.TIENDA.prepare("UPDATE pedidos SET pago_revisado = NULL").bind().run();

describe("ofrecer el pago adelantado", () => {
  it("está apagado hasta que un socio lo enciende, y la página cambia sola", async () => {
    expect(await visitar("/lampara-de-prueba")).not.toContain("Pagar ahora");
    expect(await (await comprar()).json()).toEqual({ campo: "pago" });
    expect((await encender()).status).toBe(200);
    const html = await visitar("/lampara-de-prueba");
    for (const x of ["Pagar ahora con 5 % menos", "¿Cómo quieres pagar?", "$ 72.110", "Nequi"]) expect(html).toContain(x);
    expect(await visitar("/privacidad")).toContain("Whop");
    await enviar("/api/tienda/pago", { activo: false, descuento: 0.05 });
    expect(await visitar("/lampara-de-prueba")).not.toContain("¿Cómo quieres pagar?");
    expect(await visitar("/privacidad")).not.toContain("Whop");
  });
  it("no se enciende si Whop no contesta bien, y dice por qué", async () => {
    whop.caso.fallar = { ruta: "/checkout_configurations", estado: 403, mensaje: "Missing scope" };
    expect(await (await encender()).json()).toEqual({ codigo: "whop_permiso", detalle: "Missing scope" });
    whop.caso.fallar = { ruta: "/checkout_configurations", estado: 400, mensaje: "Currency not supported" };
    expect(await (await encender()).json()).toEqual({ codigo: "whop_fallo", detalle: "Currency not supported" });
    whop.caso.llave = "otra";
    expect(await (await encender()).json()).toMatchObject({ codigo: "whop_llave" });
    delete env.WHOP_API_KEY;
    expect(await (await encender()).json()).toEqual({ codigo: "sin_whop" });
    for (const descuento of [0, 0.5, "5"]) expect((await enviar("/api/tienda/pago", { activo: true, descuento })).status).toBe(400);
    expect(await visitar("/lampara-de-prueba")).not.toContain("Pagar ahora");
  });
  it("la prueba dice de qué cuenta es la llave, si se deja leer", async () => {
    expect(await (await enviar("/api/tienda/whop", {})).json()).toMatchObject({ termina: "ueba", cuenta: { nombre: "Cuenta de prueba", verificada: true, cobra: true }, enlace: expect.stringContaining("whop.com/checkout") });
    expect(whop.visto.cobros.at(-1)?.datos).toMatchObject({ account_id: "biz_prueba" });
    whop.caso.sinCuenta = true;
    expect(await (await enviar("/api/tienda/whop", {})).json()).toMatchObject({ cuenta: null, enlace: expect.any(String) });
    expect((await encender()).status).toBe(200); // no hace falta para cobrar
  });
  it("dice cuál de los permisos falta, sin mostrar la llave", async () => {
    whop.caso.fallar = { ruta: "/checkout_configurations", estado: 403, mensaje: "You are not authorized" };
    const texto = await (await enviar("/api/tienda/whop", {})).text();
    expect(texto).not.toContain("llave-de-prueba");
    const { pasos, enlace } = JSON.parse(texto) as { pasos: { ok: boolean; permisos: string[]; detalle?: string }[]; enlace: null };
    expect([pasos.map((p) => p.ok), pasos[0].detalle, pasos[0].permisos.includes("plan:create"), enlace]).toEqual([[false, true, true], "You are not authorized", true, null]);
    whop.caso.fallar = { ruta: "/payments", estado: 403 };
    expect(await (await enviar("/api/tienda/whop", {})).json()).toMatchObject({ pasos: [{ ok: true }, { ok: false, codigo: "whop_permiso" }, { ok: true }] });
    expect((await encender()).status).toBe(502);
  });
});

describe("pagar", () => {
  beforeEach(async () => { await encender(); whop.visto.cobros.length = 0; });

  it("el valor sale de la página publicada y a Whop no va ningún dato del cliente", async () => {
    const r = (await (await comprar({ total: 1 })).json()) as { pagar: string };
    const [cobro] = whop.visto.cobros;
    expect(r.pagar).toBe(cobro.enlace);
    expect(cobro.datos).toMatchObject({ variant: { initial_price: 127_210, currency: "cop", billing_type: "one_time", title: "Pedido 1001: 2 lámparas" }, redirect_url: expect.stringMatching(/^https:\/\/tienda\.ejemplo\.workers\.dev\/pago\/intento/) });
    expect(JSON.stringify(cobro.datos)).not.toMatch(/Luz|3001234567|Calle 10/);
    expect((await pedidos())[0]).toMatchObject({ pago: "pendiente", total: 127_210, total_al_recibir: 133_900, estado: "nuevo" });
  });
  it("el mismo toque dos veces abre un solo cobro", async () => {
    const intento = "el-mismo-intento-de-siempre";
    const [a, b] = [await (await comprar({ intento })).json(), await (await comprar({ intento })).json()];
    expect(a).toEqual(b);
    expect([whop.visto.cobros.length, (await pedidos()).length]).toEqual([1, 1]);
  });
  it("si Whop no abre el cobro no queda pedido, y el cliente puede pagar al recibir", async () => {
    whop.caso.fallar = { ruta: "/checkout_configurations", estado: 500 };
    const intento = "un-intento-que-primero-falla";
    expect(await (await comprar({ intento })).json()).toEqual({ campo: "pago" });
    expect(await pedidos()).toEqual([]);
    expect(await (await comprar({ intento, pago: "recibir" })).json()).toMatchObject({ total: 133_900 });
    expect((await pedidos())[0]).toMatchObject({ pago: "contraentrega", total: 133_900 });
  });
  it("si se arrepiente en el mismo formulario, vuelve al precio completo", async () => {
    const intento = "un-intento-que-se-arrepiente";
    await comprar({ intento });
    await comprar({ intento, pago: "recibir" });
    expect(await pedidos()).toMatchObject([{ pago: "contraentrega", total: 133_900 }]);
  });
  it("volver a la tienda no prueba que pagó: lo dice Whop", async () => {
    const intento = "intento-que-vuelve-sin-pagar";
    await comprar({ intento });
    expect(await visitar(`/pago/${intento}`)).toContain("Esperando la confirmación");
    whop.pagar(whop.visto.cobros[0].id, { status: "open", substatus: "failed" });
    await esperar();
    expect(await visitar(`/pago/${intento}`)).toContain("Esperando la confirmación");
    expect((await confirmar()).status).toBe(409);
    whop.pagar(whop.visto.cobros[0].id);
    const consultas = whop.visto.consultas;
    await visitar(`/pago/${intento}`); // acaba de preguntar: no insiste
    expect(whop.visto.consultas).toBe(consultas);
    await esperar();
    const html = await visitar(`/pago/${intento}`);
    for (const x of ["Recibimos tu pago", "$127.210", "Purchase"]) expect(html).toContain(x);
    expect(html).not.toMatch(/Calle 10|3001234567/);
    expect((await pedidos())[0].pago).toBe("pagado");
    expect(await visitar("/pago/un-intento-que-no-existe-1")).toContain("No encontramos ese pago");
  });
  it("si Whop no contesta, el pedido sigue esperando", async () => {
    await comprar();
    whop.caso.fallar = { ruta: "/payments", estado: 500 };
    expect(await (await enviar("/api/pedidos/pagos", {})).json()).toMatchObject({ codigo: "whop_ocupado" });
    expect((await pedidos())[0].pago).toBe("pendiente");
  });
  it("encuentra el pago aunque haya más de cien después", async () => {
    await comprar();
    whop.pagar(whop.visto.cobros[0].id);
    for (let i = 0; i < 130; i++) whop.pagar("ch_otro");
    expect(await revisarPagos(env, { buscar })).toEqual({ cambios: 1 });
  });
  it("sabe leer cada estado", () => {
    expect([{ status: "paid", substatus: "succeeded" }, { status: "open" }, { status: "pending" }, { status: "paid", substatus: "refunded" }, { status: "paid", substatus: "dispute_lost" }, { status: "paid", substatus: "partially_refunded" }].map(lecturaDePago)).toEqual(["pagado", null, null, "devuelto", "devuelto", "pagado"]);
  });
});

describe("despachar lo que ya está pago", () => {
  const pagado = async () => {
    await encender();
    whop.visto.cobros.length = 0;
    await comprar();
    whop.pagar(whop.visto.cobros[0].id);
    await enviar("/api/pedidos/pagos", {});
    expect((await confirmar()).status).toBe(200);
  };
  const crear = (total: number) => enviar("/api/pedidos/1/crear", { despachar: true, total, variante: null });

  it("sale sin recaudo: el mensajero no le cobra otra vez", async () => {
    await pagado();
    await enviar("/api/pedidos/1/preparar", {});
    expect(cotizadas[0]).toMatchObject({ cash_on_delivery: false });
    expect((await crear(127_210)).status).toBe(200);
    expect(ordenes).toMatchObject([{ rate_type: "SIN RECAUDO" }]);
  });
  it("si el pago se devolvió antes de despachar, no sale", async () => {
    await pagado();
    whop.pagos[0].substatus = "refunded";
    expect(await (await crear(127_210)).json()).toMatchObject({ codigo: "pago_devuelto", pedido: { pago: "devuelto", estado: "confirmado" } });
    expect(ordenes).toEqual([]);
    expect(await (await enviar("/api/pedidos/1/al-recibir", {})).json()).toMatchObject({ pago: "contraentrega", total: 133_900 });
    expect((await crear(133_900)).status).toBe(200);
    expect(ordenes).toMatchObject([{ rate_type: "CON RECAUDO" }]);
  });
  it("quien pasó a pagar al recibir y al final pagó queda señalado, y sale sin recaudo", async () => {
    await encender();
    whop.visto.cobros.length = 0;
    await comprar();
    expect((await enviar("/api/pedidos/1/al-recibir", {})).status).toBe(200);
    whop.pagar(whop.visto.cobros[0].id);
    await enviar("/api/pedidos/pagos", {});
    expect((await pedidos())[0]).toMatchObject({ pago: "pagado", aviso: expect.stringContaining("Pagó por adelantado") });
    expect((await enviar("/api/pedidos/1/al-recibir", {})).status).toBe(409); // ya pagó
  });
  it("un pedido cancelado que está pago no se puede borrar", async () => {
    await pagado();
    await enviar("/api/pedidos/1/estado", { estado: "cancelado" });
    expect((await enviar("/api/pedidos/1/borrar", {})).status).toBe(409);
    expect(await pedidos()).toHaveLength(1);
  });
});
