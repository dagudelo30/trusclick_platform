import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { baseReal } from "./base-de-prueba.mjs";
import { avanzar, hoyEnColombia } from "./captura";
import { crearFalso, type Falso } from "./dropkiller-de-prueba.mjs";
import { avanzarExploracion, CLAVES, deDropi, deTiktok } from "./explorar";
import { crearApp } from "./index";
import type { Buscar } from "./oauth";
import { CONFIGURADO, crearEmisor, entorno, pedir, type Emisor } from "./pruebas";
import type { Env } from "./tipos";

const RUTA = "/api/productos/explorar";
const HOY = hoyEnColombia();
let emisor: Emisor;
let sesion: string;
let falso: Falso;
let buscar: Buscar;
let app: ReturnType<typeof crearApp>;
let env: Env;

const producto = (i: number, cambios: Record<string, unknown> = {}) => ({
  id: `uuid-${i}`, externalId: String(i), name: `producto ${i}`, salePrice: 5.5, suggestedPrice: 10, stock: 5_000, soldUnitsLast7Days: 100 - i, soldUnitsLast30Days: 300, salesDays30d: 28, suspectedSalesAdjustment: false,
  salesConfidence: "high", stockStatus: "ok", categorySlug: "hogar-deco", providerName: "Proveedor", familyId: i, primaryImageUrl: "https://ejemplo.test/a.webp", createdAt: `${HOY}T01:00:00Z`, ...cambios,
});
const tiktok = (i: number, cambios: Record<string, unknown> = {}) => ({
  id: `tt-${i}`, productId: `9${i}`, title: `Product ${i}`, productUrl: `https://www.tiktok.com/shop/pdp/9${i}`, currentPrice: "14.99", soldUnits7d: i, soldUnits30d: i * 4, categoryName: "Umbrellas", sellerName: "Seller", coverBlobUrl: null, imageUrls: ["https://ejemplo.test/b.webp"], suspectedSalesAdjustment: false, ...cambios,
});

beforeAll(async () => {
  emisor = await crearEmisor();
});
beforeEach(async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  sesion = await emisor.sesion();
  falso = crearFalso();
  Object.assign(falso.caso, {
    catalogo: [producto(1, { externalId: "co-1", name: "Lámpara proyector", salePrice: 40_000, suggestedPrice: 90_000, soldUnitsLast7Days: 90, familyId: 77 }), producto(2, { externalId: "co-2", categorySlug: "moda-ropa", name: "Faja", familyId: 78 })],
    otros: { EC: [producto(3, { name: "Proyector lámpara de estrellas", familyId: 77 }), producto(4, { name: "Faja réplica", familyId: 78, createdAt: "2025-01-01T00:00:00Z" })], CL: [producto(5)] },
    tiktok: Array.from({ length: 250 }, (_, i) => tiktok(i + 1)),
  });
  buscar = (direccion, opciones) => falso.atender(new Request(direccion, opciones));
  app = crearApp({ llaves: emisor.llaves, buscar });
  env = entorno({ ...CONFIGURADO, LLAVE_CONEXIONES: "llave-de-prueba-0123456789-0123456789", DB: baseReal() }).env;
  const { ir } = (await (await enviar("/api/conexiones/dropkiller/conectar")).json()) as { ir: string };
  const regreso = new URL(falso.aprobar(ir));
  await app.request(pedir(regreso.pathname + regreso.search, sesion), {}, env);
});

const enviar = (ruta: string, quien = sesion, tipo = "application/json") =>
  app.request(new Request(pedir(ruta, quien), { method: "POST", body: "{}", headers: { "content-type": tipo, "cf-access-jwt-assertion": quien } }), {}, env);
const leer = async <T>(ruta: string) => (await (await app.request(pedir(ruta, sesion), {}, env)).json()) as T;
interface Consulta { productos: { nombre: string; puesto: number; pais: string; ventas_7d: number }[]; enColombia: { id: string }[] }
const completar = async () => { for (let i = 0; i < CLAVES.length; i++) await avanzarExploracion(env, buscar); };

describe("qué se mueve", () => {
  it("hace una consulta por paso hasta tener todos los países, y después no gasta más", async () => {
    expect(await avanzarExploracion(env, buscar)).toMatchObject({ hechas: 1, total: 13 });
    await completar();
    await completar();
    expect(falso.visto.consultas).toHaveLength(13);
    expect(await leer(RUTA)).toMatchObject({ hoy: HOY, fecha: HOY, avance: { hechas: 13, total: 13, error: null } });
    expect(new Set(falso.visto.consultas.map((c) => c.countryCode ?? "US"))).toEqual(new Set(["CO", "EC", "CL", "MX", "GT", "US"]));
  });

  it("no descarta nada: también trae ropa y réplicas", async () => {
    await completar();
    const { productos } = await leer<Consulta>(`${RUTA}/${HOY}/vendidos-EC`);
    expect(productos.map((p) => p.nombre)).toEqual(["Proyector lámpara de estrellas", "Faja réplica"]);
  });

  it("los recién llegados son solo los que aparecieron hace poco", async () => {
    await completar();
    expect((await leer<Consulta>(`${RUTA}/${HOY}/nuevos-EC`)).productos.map((p) => p.nombre)).toEqual(["Proyector lámpara de estrellas"]);
  });

  it("TikTok Shop queda ordenado por las ventas de la semana, no por las de siempre", async () => {
    await completar();
    const { productos } = await leer<Consulta>(`${RUTA}/${HOY}/vendidos-US-0`);
    expect(productos.slice(0, 2)).toMatchObject([{ puesto: 1, ventas_7d: 100, pais: "US" }, { puesto: 2, ventas_7d: 99 }]);
    expect((await leer<Consulta>(`${RUTA}/${HOY}/vendidos-US-2`)).productos).toHaveLength(50);
  });

  it("sugiere los de Colombia que podrían ser el mismo, aunque los filtros los hayan sacado", async () => {
    await avanzar(env, buscar);
    await completar();
    expect((await leer<Consulta>(`${RUTA}/${HOY}/vendidos-EC`)).enColombia.map((p) => p.id).sort()).toEqual(["co-1", "co-2"]);
    expect((await leer<Consulta>(`${RUTA}/${HOY}/vendidos-CL`)).enColombia).toEqual([]);
    expect((await leer<Consulta>(`${RUTA}/${HOY}/vendidos-CO`)).enColombia).toEqual([]);
  });

  it("si un país falla, sigue con los demás y no se queda insistiendo", async () => {
    falso.caso.rotos = ["MX"];
    for (let i = 0; i < 40; i++) await avanzarExploracion(env, buscar).catch(() => null);
    expect(await leer(RUTA)).toMatchObject({ avance: { hechas: 11, error: "respuesta_inesperada" } });
    expect(falso.visto.consultas.filter((c) => c.countryCode === "MX")).toHaveLength(12); // dos consultas, seis intentos cada una
    falso.caso.rotos = [];
    await enviar(`${RUTA}/avanzar`);
    expect(await (await enviar(`${RUTA}/avanzar`)).json()).toMatchObject({ hechas: 13, error: null }); // a mano sí insiste
  });

  it("dos a la vez hacen consultas distintas", async () => {
    await avanzarExploracion(env, buscar);
    await Promise.all([avanzarExploracion(env, buscar), avanzarExploracion(env, buscar)]);
    expect(new Set(falso.visto.consultas.map((c) => c.countryCode)).size).toBe(3);
  });

  it("borra lo de hace más de 30 días", async () => {
    await env.DB.prepare("INSERT INTO explorados (fecha, clave, puesto, pais, id, uuid, nombre) VALUES ('2026-01-01', 'nuevos-EC', 1, 'EC', '1', 'u', 'viejo')").bind().run();
    await avanzarExploracion(env, buscar);
    expect(await env.DB.prepare("SELECT count(*) AS n FROM explorados WHERE nombre = 'viejo'").bind().first()).toEqual({ n: 0 });
  });

  it("solo entran los socios, y una dirección inventada no existe", async () => {
    const extrano = await emisor.sesion({ correo: "extrano@correo-publico.test" });
    expect((await app.request(pedir(RUTA, extrano), {}, env)).status).toBe(403);
    expect((await enviar(`${RUTA}/avanzar`, sesion, "text/plain")).status).toBe(415);
    for (const mala of [`${HOY}/vendidos-XX`, "ayer/nuevos-EC"]) expect((await app.request(pedir(`${RUTA}/${mala}`, sesion), {}, env)).status, mala).toBe(404);
  });
});

describe("lectura de cada fuente", () => {
  it("un dato faltante queda vacío, no en cero", () => {
    expect(deDropi(producto(1, { soldUnitsLast7Days: null, salePrice: undefined }), "EC")).toMatchObject({ ventas_7d: null, precio: null });
    expect(deTiktok(tiktok(1, { soldUnits7d: null, currentPrice: null }))).toMatchObject({ ventas_7d: null, precio: null });
    expect(deDropi(producto(1, { name: "" }), "EC")).toBeNull();
  });
  it("solo guarda enlaces de TikTok y fotos seguras", () => {
    expect(deTiktok(tiktok(1, { productUrl: "https://otro.test/tiktok.com", imageUrls: ["javascript:alert(1)"] }))).toMatchObject({ url: null, imagen: null });
    expect(deTiktok(tiktok(1))).toMatchObject({ url: "https://www.tiktok.com/shop/pdp/91", imagen: "https://ejemplo.test/b.webp" });
  });
});
