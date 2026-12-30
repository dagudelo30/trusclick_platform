import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { baseReal, dondeSeUsa } from "./base-de-prueba.mjs";
import { dropi, leerCotizacion, leerProducto } from "./dropi";
import { crearFalso, type Falso } from "./dropkiller-de-prueba.mjs";
import { crearApp } from "./index";
import type { Buscar } from "./oauth";
import { CONFIGURADO, crearEmisor, entorno, pedir, type Emisor } from "./pruebas";
import type { Env } from "./tipos";

// Con la misma forma que responde Dropi (TOON); los productos son inventados.
const SIMPLE = `items[2]:
  - id: 77
    sku: "06"
    name: quitamotas de mesa
    sale_price: 18000
    suggested_price: 30000
    stock: 99
    variations[0]:
  - id: 123
    sku: V-1
    name: Quitamotas eléctrico
    sale_price: 16000
    suggested_price: 41000
    stock: 528
    variations[0]:
count: 2
currency: COP`;
const CON_TALLAS = `items[1]:
  - id: 123
    sku: null
    name: Chaqueta
    sale_price: 83000
    suggested_price: null
    stock: 0
    variations[3]:
      - id: 1
        stock: 0
        sale_price: 83000
        suggested_price: 130000
        attributes[1]{name,value}:
          TALLA,M
      - id: 2
        stock: 7
        sale_price: 86000
        suggested_price: 130000
        attributes[1]{name,value}:
          TALLA,L
      - id: 3
        stock: 2
        sale_price: 83000
        suggested_price: 130000
        attributes[1]{name,value}:
          TALLA,XL
count: 1
currency: COP`;
const NADA = "items[0]:\ncount: 0\ncurrency: COP";
const COTIZACION = `carriers[4]{carrier,service,shipping_cost,insurance,trajectory,error}:
  VELOCES,normal,13250,null,"",null
  ENVIA,normal,13148,null,URBANO,null
  INTERRAPIDISIMO,normal,null,null,"",Esta transportadora solo acepta envíos con pago contra entrega desde $45.000 COP.
  TCC,normal,14595,705,URBANO,null
count: 4
currency: COP`;
const SIN_COTIZAR = `carriers[1]{carrier,service,shipping_cost,insurance,trajectory,error}:
  DOMINA,normal,null,null,"",La transportadora no está disponible para este envío.
count: 1
currency: COP`;

let emisor: Emisor;
let sesion: string;
let falso: Falso;
let env: Env;
let app: ReturnType<typeof crearApp>;
let buscar: Buscar;
let productos: (busqueda: string) => string;
let cotizar: (ciudad: number) => { texto: string; fallo?: boolean };

beforeAll(async () => {
  emisor = await crearEmisor();
  sesion = await emisor.sesion();
});
beforeEach(async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  productos = () => SIMPLE;
  cotizar = () => ({ texto: COTIZACION });
  falso = crearFalso("https://mcp.dropi.co", { ruta: "/mcp", responder: (h, a) => (h === "quote_shipping" ? cotizar((a.destination_city as { id: number }).id) : { texto: productos(String(a.search ?? "")) }) });
  buscar = (d, o) => falso.atender(new Request(d, o));
  env = entorno({ ...CONFIGURADO, LLAVE_CONEXIONES: "llave-de-prueba-0123456789-0123456789", DB: baseReal() }).env;
  app = crearApp({ llaves: emisor.llaves, buscar });
  await env.DB.prepare("INSERT INTO corridas (fecha, estado, inicio) VALUES ('2026-12-29', 'lista', '2026-12-29')").bind().run();
  await env.DB.prepare("INSERT INTO candidatos (fecha, id, uuid, nombre, categoria, costo, sugerido, stock, ventas_7d, ventas_30d, dias_venta) VALUES ('2026-12-29', '123', 'u', 'Quitamotas eléctrico', 'hogar-deco', 16000, 41000, 500, 1, 1, 1)").bind().run();
});

const enviar = (ruta: string, cuerpo: unknown = {}, tipo = "application/json") => app.request(new Request(pedir(ruta, sesion), { method: "POST", body: JSON.stringify(cuerpo), headers: { "content-type": tipo, "cf-access-jwt-assertion": sesion } }), {}, env);
const conectar = async () => {
  const { ir } = (await (await enviar("/api/conexiones/dropi/conectar")).json()) as { ir: string };
  const regreso = new URL(falso.aprobar(ir));
  return app.request(pedir(regreso.pathname + regreso.search, sesion), {}, env);
};
const verificar = (cuerpo: unknown = { producto: "123", precio: 75_900 }) => enviar("/api/dropi/verificar", cuerpo);

describe("conexión con Dropi", () => {
  it("se autoriza en su página, vuelve a Data Center y no toca la de DropKiller", async () => {
    expect((await conectar()).headers.get("location")).toBe("/data-center?dropi=ok");
    expect(falso.visto.registros[0]).toMatchObject({ redirect_uris: ["https://control.ejemplo.workers.dev/api/conexiones/dropi/regreso"], scope: "mcp" });
    const estado = async (s: string) => ((await (await app.request(pedir(`/api/conexiones/${s}`, sesion), {}, env)).json()) as { estado: string }).estado;
    expect([await estado("dropi"), await estado("dropkiller")]).toEqual(["conectada", "sin_conectar"]);
  });
  it("avisa si la cuenta es de otro país", async () => {
    productos = () => NADA.replace("COP", "MXN");
    expect((await conectar()).headers.get("location")).toContain("otro_pais");
  });
  it("solo usa las herramientas de la lista, y crear una orden está en un solo archivo", async () => {
    await conectar();
    const consultas = await dropi.conectar(env, { buscar });
    for (const prohibida of ["cancel_order", "update_order", "delete_product"]) expect(() => consultas.consultar(prohibida)).toThrow(/no usa la herramienta/);
    expect(dondeSeUsa('consultar("create_order"')).toEqual(["pedidos.ts"]);
  });
});

describe("revisar un producto", () => {
  it("trae existencias, costo y el envío más barato por ciudad, y lo deja guardado", async () => {
    await conectar();
    const v = (await (await verificar()).json()) as Record<string, unknown> & { envios: unknown[] };
    expect(v).toMatchObject({ encontrado: true, costo: 16_000, stock: 528, variantes: 0, precio: 75_900 });
    expect(v.envios).toHaveLength(5);
    expect(v.envios[0]).toEqual({ ciudad: "Bogotá", minimo: 13_148, maximo: 14_595, transportadora: "ENVIA", cotizan: 3, motivo: null });
    expect(falso.visto.consultas.at(-1)).toMatchObject({ name: "quote_shipping", arguments: { cash_on_delivery: true, products: [{ id: 123, type: "SIMPLE", quantity: 1, price: 75_900, variation_id: null }] } });
    expect(await (await app.request(pedir("/api/dropi/verificaciones", sesion), {}, env)).json()).toEqual({ verificaciones: [v] });
  });
  it("con tallas suma las variantes, cuenta el costo más alto y cotiza la que más tiene", async () => {
    productos = () => CON_TALLAS;
    await conectar();
    expect(await (await verificar()).json()).toMatchObject({ stock: 9, variantes: 3, agotadas: 1, costo: 86_000 });
    expect(falso.visto.consultas.at(-1)).toMatchObject({ arguments: { products: [{ type: "VARIABLE", variation_id: 2 }] } });
  });
  it("si el nombre cambió, busca por la palabra más larga; si no está, lo dice sin cotizar", async () => {
    productos = (b) => (b === "Quitamotas" ? SIMPLE : NADA);
    await conectar();
    expect(await (await verificar()).json()).toMatchObject({ encontrado: true });
    productos = () => NADA;
    expect(await (await verificar()).json()).toMatchObject({ encontrado: false, stock: null, envios: [] });
  });
  it("una ciudad sin cobertura no daña las demás ni cuenta como cero", async () => {
    cotizar = (ciudad) => (ciudad === 321 ? { texto: SIN_COTIZAR, fallo: true } : ciudad === 42 ? { texto: "Algo falló", fallo: true } : { texto: COTIZACION });
    await conectar();
    const { envios } = (await (await verificar()).json()) as { envios: { minimo: number | null; motivo: string | null }[] };
    expect(envios.map((e) => e.minimo)).toEqual([13_148, 13_148, 13_148, null, null]);
    expect(envios[4].motivo).toContain("no está disponible");
  });
  it("rechaza lo que no reconoce y dice si falta conectar", async () => {
    expect(await (await verificar()).json()).toEqual({ codigo: "sin_conectar" });
    await conectar();
    for (const malo of [{ producto: "12; DROP", precio: 9_000 }, { producto: "123", precio: 1 }, { producto: 123, precio: 9_000 }, null]) expect((await verificar(malo)).status).toBe(400);
    expect((await verificar({ producto: "999", precio: 9_000 })).status).toBe(404);
    expect((await enviar("/api/dropi/verificar", {}, "text/plain")).status).toBe(415);
  });
});

it("lee sin inventar cuando Dropi no manda un dato", () => {
  expect(leerProducto({ name: "x" })).toMatchObject({ costo: null, stock: null, sugerido: null, para_cotizar: null });
  expect(leerCotizacion("Cali", null)).toEqual({ ciudad: "Cali", minimo: null, maximo: null, transportadora: null, cotizan: 0, motivo: null });
});

describe("buscar para una página", () => {
  const FOTO = "https://d39ru7awumhhs2.cloudfront.net/colombia/products/123/a%20b.webp";
  it("trae nombre, costo, existencias y foto", async () => {
    productos = () => SIMPLE.replace("    stock: 528", `    stock: 528\n    gallery[1]{urlS3}:\n      "${FOTO}"`);
    await conectar();
    expect(await (await app.request(pedir("/api/dropi/buscar?q=quitamotas", sesion), {}, env)).json()).toEqual({ productos: [{ id: "77", nombre: "quitamotas de mesa", costo: 18_000, stock: 99, foto: null }, { id: "123", nombre: "Quitamotas eléctrico", costo: 16_000, stock: 528, foto: FOTO }] });
    expect((await app.request(pedir("/api/dropi/buscar?q=a", sesion), {}, env)).status).toBe(400);
  });
  it("solo trae fotos del catálogo de Dropi", async () => {
    const vistas: string[] = [];
    app = crearApp({ llaves: emisor.llaves, buscar: async (d) => { vistas.push(d); return new Response("bytes", { headers: { "content-type": "image/webp" } }); } });
    const foto = async (u: string) => (await app.request(pedir(`/api/dropi/foto?u=${encodeURIComponent(u)}`, sesion), {}, env)).status;
    expect(await foto(FOTO)).toBe(200);
    for (const mala of ["https://otro.test/a.webp", "http://d39ru7awumhhs2.cloudfront.net/a.webp", "https://d39ru7awumhhs2.cloudfront.net@otro.test/a", "https://d39ru7awumhhs2.cloudfront.net.otro.test/a", "", "file:///etc/passwd"]) expect(await foto(mala), mala).toBe(404);
    expect(vistas).toEqual([FOTO]);
  });
  it("dice quién es al pedirla, y si Dropi la niega usa la copia de DropKiller del mismo producto", async () => {
    const COPIA = "https://cdndropkiller.com/products/u/a.webp";
    const dk = crearFalso();
    dk.caso.catalogo = [{ externalId: "999", primaryImageUrl: "https://cdndropkiller.com/otro.webp" }, { externalId: "123", primaryImageUrl: COPIA }];
    const vistas: [string, string | null][] = [];
    app = crearApp({ llaves: emisor.llaves, buscar: async (d, o) => {
      if (d === FOTO || d.startsWith("https://cdndropkiller.com/")) {
        vistas.push([d, new Headers(o?.headers).get("user-agent")]);
        return d === FOTO ? new Response("no", { status: 403 }) : new Response("copia", { headers: { "content-type": "image/webp" } });
      }
      return dk.atender(new Request(d, o));
    } });
    const pedirla = (id: string) => app.request(pedir(`/api/dropi/foto?${new URLSearchParams({ u: FOTO, id, nombre: "Quitamotas" })}`, sesion), {}, env);
    expect(((await (await pedirla("123")).json()) as { detalle: string }).detalle).toContain("403"); // sin DropKiller conectado
    const { ir } = (await (await enviar("/api/conexiones/dropkiller/conectar")).json()) as { ir: string };
    const regreso = new URL(dk.aprobar(ir));
    await app.request(pedir(regreso.pathname + regreso.search, sesion), {}, env);
    const r = await pedirla("123");
    expect([r.status, await r.text()]).toEqual([200, "copia"]);
    expect(vistas.at(-1)).toEqual([COPIA, "Trusclick/1.0"]);
    expect((await pedirla("555")).status).toBe(404); // nunca la de otro producto
  });
  it("acepta la foto venga con la etiqueta que venga, y dice por qué cuando no se puede", async () => {
    let respuesta = new Response("bytes");
    app = crearApp({ llaves: emisor.llaves, buscar: async () => respuesta });
    const pedirla = async (tipo: string, estado = 200) => {
      respuesta = new Response("bytes", { status: estado, headers: tipo ? { "content-type": tipo } : {} });
      if (!tipo) respuesta.headers.delete("content-type");
      const r = await app.request(pedir(`/api/dropi/foto?u=${encodeURIComponent(FOTO)}`, sesion), {}, env);
      return r.ok ? r.headers.get("content-type") : ((await r.json()) as { detalle: string }).detalle;
    };
    expect(await pedirla("image/jpg")).toBe("image/jpeg");
    expect(await pedirla("IMAGE/PNG; charset=binary")).toBe("image/png");
    for (const raro of ["", "application/octet-stream", "multipart/form-data", "image/*"]) expect(await pedirla(raro), raro).toBe("application/octet-stream");
    expect(await pedirla("image/svg+xml")).toContain("no es una foto"); // podría traer código adentro
    expect(await pedirla("text/html")).toContain("no es una foto");
    expect(await pedirla("image/png", 403)).toContain("403");
  });
});
