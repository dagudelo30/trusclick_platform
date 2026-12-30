import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fichaDePrueba } from "../../web/src/lib/ficha-de-prueba";
import type { Pedido } from "../../web/src/lib/tienda";
import { baseReal } from "./base-de-prueba.mjs";
import { crearFalso, type Falso } from "./dropkiller-de-prueba.mjs";
import { crearApp } from "./index";
import type { Buscar } from "./oauth";
import { actualizarPedidos } from "./pedidos";
import { CONFIGURADO, crearEmisor, entorno, pedir, type Emisor } from "./pruebas";
import { direccionDeLaTienda } from "./rutas-tienda";
import { crearTienda } from "./tienda/index";
import type { Env } from "./tipos";

const FOTO = `data:image/jpeg;base64,${btoa("foto real")}`;
const LAMINA = `data:image/webp;base64,${btoa("lámina".normalize("NFD").replace(/[^a-z]/g, ""))}`;
const LOTE = "1700000000000";
const VENDEDOR = { marca: "Marca", nombre: "Ana Prueba", nit: "900123456-7", direccion: "Calle 1 # 2-3", whatsapp: "3009998877", correo: "ventas@ejemplo.test", entrega: "2 a 6 días hábiles", pixel: "" };
const SITIO = "https://tienda.ejemplo.workers.dev";
const PEDIDO = { ruta: "lampara-de-prueba", unidades: "2", nombre: "Luz", apellido: "Prueba", celular: "300 123 4567", departamento: "Valle del Cauca", ciudad: "1221", direccion: "Calle 10 # 23-45", barrio: "Centro", referencia: "Portería", empresa: "", acepto: "on", origen: { utm_source: "facebook", otra: "x" } };

let emisor: Emisor;
let sesion: string;
let env: Env;
let falso: Falso;
let app: ReturnType<typeof crearApp>;
const tienda = crearTienda();
let responder: (herramienta: string, argumentos: Record<string, unknown>) => { texto: string; fallo?: boolean } | Promise<never>;

const PRODUCTO = `items[1]:\n  - id: 123\n    name: lampara led x\n    sale_price: 18000\n    suggested_price: 40000\n    stock: 50\n    variations[0]:\ncount: 1\ncurrency: COP`;
const COTIZA = `carriers[1]{carrier,service,shipping_cost,insurance,trajectory,error}:\n  ENVIA,normal,13148,null,URBANO,null\ncount: 1\ncurrency: COP`;
const COMPRADOR = "buyer_type: Frecuente\nrisk_label: Baja\ndelivery_probability: 80.5\nreturn_probability: 10";
const normal = (h: string) => ({ texto: ({ list_products: PRODUCTO, quote_shipping: COTIZA, get_customer_fingerprint_profile: COMPRADOR, create_order: "order_id: 555\nstatus: PENDIENTE\ntotal: 133900", get_order: "order_id: 555\nstatus: GUIA_GENERADA\ntracking_code: G-9" } as Record<string, string>)[h] ?? "items[0]:\ncount: 0" });

beforeAll(async () => {
  emisor = await crearEmisor();
  sesion = await emisor.sesion();
});
beforeEach(async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  responder = normal;
  falso = crearFalso("https://mcp.dropi.co", { ruta: "/mcp", responder: ((h: string, a: Record<string, unknown>) => responder(h, a)) as never });
  const buscar: Buscar = async (d, o) => falso.atender(new Request(d as string, o));
  env = entorno({ ...CONFIGURADO, DB: baseReal(), TIENDA: baseReal("tienda"), LLAVE_CONEXIONES: "una-llave-de-prueba-de-mas-de-32-caracteres" }).env;
  app = crearApp({ llaves: emisor.llaves, buscar });
  // Conecta el Dropi simulado, como lo haría un socio.
  const { ir } = (await (await enviar("/api/conexiones/dropi/conectar", {})).json()) as { ir: string };
  await app.request(pedir(new URL(falso.aprobar(ir)).pathname + new URL(falso.aprobar(ir)).search, sesion), {}, env);
});

const enviar = (ruta: string, cuerpo: unknown, tipo = "application/json") => app.request(new Request(pedir(ruta, sesion), { method: "POST", body: JSON.stringify(cuerpo), headers: { "content-type": tipo, "cf-access-jwt-assertion": sesion } }), {}, env);
const leer = async (ruta: string) => (await (await app.request(pedir(ruta, sesion), {}, env)).json()) as Record<string, never>;
const visitar = (ruta: string) => tienda.request(new Request(SITIO + ruta), {}, env);
let turno = 0;
const comprar = (cambio: object = {}, cabeceras: Record<string, string> = {}) => tienda.request(new Request(`${SITIO}/pedido`, { method: "POST", body: JSON.stringify({ ...PEDIDO, intento: `intento-de-prueba-${String(++turno).padStart(6, "0")}`, ...cambio }), headers: { "content-type": "application/json", origin: SITIO, "cf-connecting-ip": `10.0.0.${turno % 250}`, ...cabeceras } }), {}, env);
async function publicar({ vendedor = VENDEDOR as object | null, producto = "123" as string | null } = {}) {
  const { id } = (await (await enviar("/api/paginas", { ficha: fichaDePrueba(), foto: FOTO, producto, producto_nombre: "lampara led x" })).json()) as { id: number };
  if (vendedor) await enviar("/api/tienda/vendedor", vendedor);
  for (const clave of ["portada", "par"]) await enviar("/api/tienda/lamina", { pagina: id, lote: LOTE, clave, datos: LAMINA });
  expect((await enviar("/api/tienda/publicar", { pagina: id, lote: LOTE })).status).toBe(200);
  return id;
}
const primero = async () => ((await leer("/api/pedidos")) as unknown as { pedidos: Pedido[] }).pedidos[0];

describe("publicar", () => {
  it("la página sale con los datos de quien vende y sin las instrucciones de las fotos", async () => {
    await publicar();
    const r = await visitar("/lampara-de-prueba");
    const html = await r.text();
    expect([r.status, r.headers.get("content-security-policy")?.includes("frame-ancestors 'none'")]).toEqual([200, true]);
    for (const x of ["Luz donde la necesitas", "900123456-7", `/f/1/${LOTE}/portada`, "Confirmar mi pedido"]) expect(html).toContain(x);
    expect(html).not.toContain("Página de prueba");
    const foto = await visitar(`/f/1/${LOTE}/portada`);
    expect([foto.headers.get("content-type"), await foto.text()]).toEqual(["image/webp", "lamina"]);
    const guardada = await env.TIENDA.prepare("SELECT ficha FROM publicadas").bind().first<{ ficha: string }>();
    expect(guardada?.ficha).not.toContain("same lamp on");
  });
  it("no publica a medias; al cambiarla conserva la dirección y bota lo viejo", async () => {
    const id = await publicar();
    await enviar("/api/tienda/lamina", { pagina: id, lote: "1700000000001", clave: "portada", datos: LAMINA });
    expect(await (await enviar("/api/tienda/publicar", { pagina: id, lote: "1700000000001" })).json()).toEqual({ codigo: "faltan_laminas" });
    expect((await visitar(`/f/${id}/${LOTE}/portada`)).status).toBe(200); // la publicada sigue entera
    await enviar("/api/tienda/lamina", { pagina: id, lote: "1700000000001", clave: "par", datos: LAMINA });
    expect(await (await enviar("/api/tienda/publicar", { pagina: id, lote: "1700000000001" })).json()).toEqual({ ruta: "lampara-de-prueba" });
    expect((await visitar(`/f/${id}/${LOTE}/portada`)).status).toBe(404);
    const otra = await publicar(); // mismo nombre, otra página
    expect((await leer("/api/tienda") as unknown as { publicadas: { ruta: string }[] }).publicadas.map((p) => p.ruta)).toEqual([`lampara-de-prueba-${otra}`, "lampara-de-prueba"]);
  });
  it("sin los datos de ley sale como prueba, y pausada deja de vender", async () => {
    const id = await publicar({ vendedor: null });
    expect(await (await visitar("/lampara-de-prueba")).text()).toContain("Página de prueba");
    await comprar();
    expect((await primero()).prueba).toBe(1);
    await enviar("/api/tienda/activa", { pagina: id, activa: false });
    expect((await visitar("/lampara-de-prueba")).status).toBe(410);
    expect(await (await comprar()).json()).toEqual({ campo: "cerrada" });
  });
  it("las páginas legales existen y los socios son los únicos que cambian la tienda", async () => {
    await enviar("/api/tienda/vendedor", VENDEDOR);
    expect(await (await visitar("/condiciones")).text()).toContain("quince días calendario");
    expect(await (await visitar("/privacidad")).text()).toContain("Ana Prueba");
    expect((await visitar("/no-existe")).status).toBe(404);
    expect(await (await enviar("/api/tienda/vendedor", { ...VENDEDOR, correo: "x" })).json()).toEqual({ codigo: "dato_malo", detalle: "correo" });
    expect((await enviar("/api/tienda/vendedor", VENDEDOR, "text/plain")).status).toBe(415);
    expect((await app.request(pedir("/api/pedidos"), {}, env)).status).toBe(403);
    expect((await visitar("/api/pedidos")).status).toBe(404); // la tienda no conoce esas rutas
    expect(direccionDeLaTienda("https://control.algo.workers.dev/api/tienda")).toBe("https://tienda.algo.workers.dev");
  });
});

describe("comprar", () => {
  it("cobra lo que dice la página, no lo que mande el navegador", async () => {
    await publicar();
    const r = await comprar({ total: 1, precio: 1 });
    expect(await r.json()).toMatchObject({ numero: 1001, producto: "2 lámparas", total: 133_900, whatsapp: expect.stringContaining("wa.me/573009998877") });
    expect(await primero()).toMatchObject({ total: 133_900, celular: "3001234567", ciudad: 1221, estado: "nuevo", prueba: 0, repetido: 0 });
    const fila = await env.TIENDA.prepare("SELECT origen, huella FROM pedidos").bind().first<{ origen: string; huella: string }>();
    expect(fila?.origen).toBe('{"utm_source":"facebook"}');
    expect(fila?.huella).toMatch(/^[0-9a-f]{24}$/);
  });
  it("el mismo toque dos veces es un pedido; otro del mismo celular queda señalado", async () => {
    await publicar();
    const intento = "el-mismo-intento-de-siempre";
    const [a, b] = [await (await comprar({ intento })).json(), await (await comprar({ intento })).json()] as { numero: number }[];
    expect(a.numero).toBe(b.numero);
    await comprar();
    expect((await leer("/api/pedidos") as unknown as { pedidos: Pedido[] }).pedidos.map((p) => p.repetido)).toEqual([1, 0]);
  });
  it("frena a los programas y a los pedidos en cadena", async () => {
    await publicar();
    expect((await comprar({ empresa: "robot" })).status).toBe(400);
    expect((await comprar({}, { origin: "https://otro.test" })).status).toBe(415);
    expect((await comprar({}, { "content-type": "text/plain" })).status).toBe(415);
    expect(await (await comprar({ acepto: undefined })).json()).toEqual({ campo: "acepto" });
    expect(await (await comprar({ ciudad: "" })).json()).toEqual({ campo: "ciudad" });
    expect((await comprar({ unidades: "7" })).status).toBe(400);
    expect((await comprar({ referencia: "x".repeat(7_000) })).status).toBe(400);
    const misma = { "cf-connecting-ip": "10.9.9.9" };
    const estados = [];
    for (let i = 0; i < 21; i++) estados.push((await comprar({ celular: `30012300${10 + i}` }, misma)).status);
    expect(estados).toEqual([...Array(20).fill(200), 429]);
  });
});

describe("despachar", () => {
  const listo = async () => {
    await publicar();
    await comprar();
    await enviar("/api/pedidos/1/estado", { estado: "confirmado" });
  };
  const crear = (cambio: object = {}) => enviar("/api/pedidos/1/crear", { despachar: true, total: 133_900, variante: null, ...cambio });

  it("primero muestra existencias, envío y qué tal recibe el cliente, sin crear nada", async () => {
    await listo();
    expect(await (await enviar("/api/pedidos/1/preparar", {})).json()).toEqual({ producto: { id: "123", nombre: "lampara led x", costo: 18_000, stock: 50 }, variantes: [], envio: { valor: 13_148, transportadora: "ENVIA" }, comprador: { entrega: 80.5, devuelve: 10, tipo: "Frecuente", riesgo: "Baja" } });
    expect((await primero()).estado).toBe("confirmado");
  });
  it("crea la orden una sola vez, con los nombres que usa Dropi y contra entrega", async () => {
    await listo();
    const vistas: Record<string, unknown>[] = [];
    responder = (h, a) => { if (h === "create_order") vistas.push(a); return normal(h); };
    const respuestas = await Promise.all([crear(), crear()]);
    expect(respuestas.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(vistas).toHaveLength(1);
    expect(vistas[0]).toMatchObject({ name: "Luz", surname: "Prueba", phone: "3001234567", state: "VALLE", city: "CALI", rate_type: "CON RECAUDO", dir: "Calle 10 # 23-45, barrio Centro. Portería", shop_order_id: "TC-1001", products: [{ id: 123, price: 66_950, quantity: 2 }] });
    expect(await primero()).toMatchObject({ estado: "en_dropi", dropi: "555", dropi_estado: "PENDIENTE" });
    expect((await crear()).status).toBe(409);
    expect((await enviar("/api/pedidos/1/estado", { estado: "cancelado" })).status).toBe(409); // ya salió: se cancela en Dropi
  });
  it("no despacha sin confirmar, sin la orden explícita ni con otro total", async () => {
    await publicar();
    await comprar();
    let creadas = 0;
    responder = (h) => { if (h === "create_order") creadas++; return normal(h); };
    expect((await crear()).status).toBe(409); // sigue «nuevo»
    await enviar("/api/pedidos/1/estado", { estado: "confirmado" });
    for (const malo of [{ despachar: false }, { despachar: "true" }, { total: 1 }, { variante: "x" }]) expect((await crear(malo)).status, JSON.stringify(malo)).toBe(400);
    expect(creadas).toBe(0);
  });
  it("si Dropi la rechaza, vuelve a quedar lista y dice por qué", async () => {
    await listo();
    responder = (h) => (h === "create_order" ? { texto: "La ciudad no tiene cobertura", fallo: true } : normal(h));
    expect(await (await crear()).json()).toMatchObject({ codigo: "dropi_no_acepto", pedido: { estado: "confirmado", aviso: "La ciudad no tiene cobertura" } });
  });
  it("si no se sabe qué pasó, no la repite: la busca, o espera a que una persona la mire", async () => {
    await listo();
    responder = (h) => { if (h === "create_order") throw new TypeError("conexión perdida"); return normal(h); };
    expect(await (await crear()).json()).toMatchObject({ codigo: "por_revisar", pedido: { estado: "por_revisar" } });
    expect((await crear()).status).toBe(409);
    expect(await (await enviar("/api/pedidos/1/buscar", {})).json()).toMatchObject({ codigo: "no_aparece" });
    responder = (h) => (h === "list_orders" ? { texto: 'items[2]:\n  - order_id: 700\n    customer_phone: "3110000000"\n    status: PENDIENTE\n  - order_id: 777\n    customer_phone: "3001234567"\n    status: PENDIENTE\ncount: 2' } : normal(h));
    expect(await (await enviar("/api/pedidos/1/buscar", {})).json()).toMatchObject({ orden: "777", pedido: { estado: "en_dropi", dropi: "777" } });
  });
  it("una respuesta dudosa de Dropi tampoco se repite, y se puede soltar a mano", async () => {
    await listo();
    responder = (h) => (h === "create_order" ? { texto: "gateway timeout", fallo: true } : normal(h));
    expect(await (await crear()).json()).toMatchObject({ pedido: { estado: "por_revisar" } });
    expect(await (await enviar("/api/pedidos/1/soltar", {})).json()).toMatchObject({ estado: "confirmado" });
    responder = normal;
    expect((await crear()).status).toBe(200);
  });
  it("sin producto enlazado lo dice; al enlazarlo, los pedidos pendientes salen de ahí", async () => {
    const id = await publicar({ producto: null });
    await comprar();
    expect(await (await enviar("/api/pedidos/1/preparar", {})).json()).toEqual({ codigo: "sin_producto" });
    await enviar("/api/tienda/producto", { pagina: id, producto: "123", nombre: "lampara led x" });
    expect((await enviar("/api/pedidos/1/preparar", {})).status).toBe(200);
  });
  it("pregunta cómo van y guarda la guía", async () => {
    await listo();
    await crear();
    const buscar: Buscar = async (d, o) => falso.atender(new Request(d as string, o));
    expect(await actualizarPedidos(env, buscar)).toBe(1);
    expect(await primero()).toMatchObject({ estado: "en_dropi", dropi_estado: "GUIA_GENERADA", guia: "G-9" });
    responder = (h) => (h === "get_order" ? { texto: "order_id: 555\nstatus: ENTREGADO" } : normal(h));
    await actualizarPedidos(env, buscar);
    expect(await primero()).toMatchObject({ estado: "entregado", guia: "G-9" });
    expect(await actualizarPedidos(env, buscar)).toBe(0);
  });
  it("corrige los datos antes de despachar y borra los de un pedido cancelado", async () => {
    await publicar();
    await comprar();
    expect(await (await enviar("/api/pedidos/1/datos", { ...PEDIDO, ciudad: 50, barrio: "Chapinero" })).json()).toMatchObject({ ciudad: 50, barrio: "Chapinero" });
    expect((await enviar("/api/pedidos/1/datos", { ...PEDIDO, celular: "1" })).status).toBe(400);
    expect((await enviar("/api/pedidos/1/borrar", {})).status).toBe(409);
    await enviar("/api/pedidos/1/estado", { estado: "cancelado" });
    expect((await enviar("/api/pedidos/1/borrar", {})).status).toBe(200);
    expect(await primero()).toBeUndefined();
  });
});
