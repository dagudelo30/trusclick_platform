import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { baseReal } from "./base-de-prueba.mjs";
import { avanzar, hoyEnColombia } from "./captura";
import { crearFalso, type Falso } from "./dropkiller-de-prueba.mjs";
import trabajador, { crearApp } from "./index";
import type { Buscar } from "./oauth";
import { CONFIGURADO, crearEmisor, entorno, pedir, type Emisor } from "./pruebas";
import type { Env } from "./tipos";

const RUTA = "/api/productos";
let emisor: Emisor;
let sesion: string;
let falso: Falso;
let buscar: Buscar;
let app: ReturnType<typeof crearApp>;
let env: Env;

// Un catálogo inventado: 450 productos, uno de cada tres de ropa.
const catalogo = () => Array.from({ length: 450 }, (_, i) => ({
  id: `uuid-${i}`, externalId: String(1000 + i), name: `producto "especial" ñ ${i}`, salePrice: 40_000 + i, suggestedPrice: 110_000, stock: 5_000, soldUnitsLast7Days: 600 - i, soldUnitsLast30Days: 2_000, salesDays30d: 28,
  suspectedSalesAdjustment: false, salesConfidence: "high", stockStatus: "ok", categorySlug: i % 3 === 0 ? "moda-ropa" : "hogar-deco", providerName: "Proveedor", providerVerified: true, familyId: i, primaryImageUrl: null, createdAt: "2026-11-02T10:00:00Z", relleno: "x".repeat(900),
}));

beforeAll(async () => {
  emisor = await crearEmisor();
});
beforeEach(async () => {
  sesion = await emisor.sesion();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  falso = crearFalso();
  falso.caso.catalogo = catalogo();
  buscar = (direccion, opciones) => falso.atender(new Request(direccion, opciones));
  app = crearApp({ llaves: emisor.llaves, buscar });
  env = entorno({ ...CONFIGURADO, LLAVE_CONEXIONES: "llave-de-prueba-0123456789-0123456789", DB: baseReal() }).env;
});
afterEach(() => vi.useRealTimers());

const enviar = (ruta: string, quien = sesion, tipo = "application/json") =>
  app.request(new Request(pedir(ruta, quien), { method: "POST", body: "{}", headers: { "content-type": tipo, "cf-access-jwt-assertion": quien } }), {}, env);
async function conectarDropkiller() {
  const { ir } = (await (await enviar("/api/conexiones/dropkiller/conectar")).json()) as { ir: string };
  const regreso = new URL(falso.aprobar(ir));
  await app.request(pedir(regreso.pathname + regreso.search, sesion), {}, env);
}
interface Hoy { hoy: string; corrida: { estado: string; paginas: number; error: string | null } | null; lista: { fecha: string; revisados: number; total: number; descartes: Record<string, number>; candidatos: { id: string; nombre: string }[] } | null }
const hoy = async () => (await (await app.request(pedir(`${RUTA}/hoy`, sesion), {}, env)).json()) as Hoy;

describe("captura diaria", () => {
  it("recorre el catálogo por páginas y deja la lista completa", async () => {
    await conectarDropkiller();
    expect(await hoy()).toMatchObject({ corrida: null, lista: null });
    expect(await avanzar(env, buscar)).toMatchObject({ estado: "en_curso", paginas: 1, revisados: 200, total: 450 });
    expect((await hoy()).lista).toBeNull(); // una lista a medias no se muestra
    await avanzar(env, buscar);
    expect(await avanzar(env, buscar)).toMatchObject({ estado: "lista", paginas: 3, revisados: 450, error: null });

    const { lista } = await hoy();
    expect(lista?.descartes).toEqual({ categoria: 150 });
    expect(lista?.candidatos).toHaveLength(300);
    expect(lista?.candidatos.find((p) => p.id === "1001")?.nombre).toBe('producto "especial" ñ 1');
    expect(falso.visto.consultas).toHaveLength(3);
    expect(falso.visto.consultas[0]).toMatchObject({ countryCode: "CO", platformType: "DROPI", minSold7d: 30, limit: 200 });
  });

  it("cuando ya está lista no gasta más consultas", async () => {
    await conectarDropkiller();
    for (let i = 0; i < 6; i++) await avanzar(env, buscar);
    expect(falso.visto.consultas).toHaveLength(3);
    expect(await env.DB.prepare("SELECT count(*) AS n FROM ejecuciones WHERE filas = 450").bind().first()).toEqual({ n: 1 });
  });

  it("si DropKiller se cae a mitad, retoma donde iba", async () => {
    await conectarDropkiller();
    await avanzar(env, buscar);
    falso.caso.caido = true;
    await expect(avanzar(env, buscar)).rejects.toThrow("sin_respuesta");
    expect((await hoy()).corrida).toMatchObject({ estado: "en_curso", paginas: 1, error: "sin_respuesta" });
    falso.caso.caido = false;
    await avanzar(env, buscar);
    expect(await avanzar(env, buscar)).toMatchObject({ estado: "lista", revisados: 450, error: null });
    expect((await hoy()).lista?.candidatos).toHaveLength(300);
  });

  it("dos a la vez no traen la misma página", async () => {
    await conectarDropkiller();
    await Promise.all([avanzar(env, buscar), avanzar(env, buscar)]);
    expect(falso.visto.consultas).toHaveLength(1);
  });

  it("al otro día empieza una lista nueva y conserva la anterior mientras tanto", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-30T10:15:00Z"), toFake: ["Date"] });
    sesion = await emisor.sesion();
    await conectarDropkiller();
    for (let i = 0; i < 3; i++) await avanzar(env, buscar);
    vi.setSystemTime(new Date("2026-12-31T04:59:00Z")); // 11:59 p. m. en Colombia: sigue siendo 30
    sesion = await emisor.sesion();
    expect(await hoy()).toMatchObject({ hoy: "2026-12-30", lista: { fecha: "2026-12-30" } });
    vi.setSystemTime(new Date("2026-12-31T10:12:00Z"));
    sesion = await emisor.sesion();
    await avanzar(env, buscar);
    expect(await hoy()).toMatchObject({ hoy: "2026-12-31", corrida: { paginas: 1 }, lista: { fecha: "2026-12-30" } });
  });

  it("sin conexión lo dice y no inventa productos", async () => {
    const r = await enviar(`${RUTA}/avanzar`);
    expect([r.status, await r.json()]).toEqual([502, { codigo: "sin_conectar" }]);
    expect(await hoy()).toMatchObject({ corrida: { error: "sin_conectar" }, lista: null });
  });

  it("una respuesta con otra forma no borra ni completa la lista", async () => {
    await conectarDropkiller();
    falso.caso.catalogo = { length: 0, slice: () => null } as unknown as Record<string, unknown>[];
    await expect(avanzar(env, buscar)).rejects.toThrow("respuesta_inesperada");
    expect((await hoy()).corrida).toMatchObject({ estado: "en_curso", paginas: 0 });
  });

  it("lee una página grande que llega en trozos, con respuestas en JSON o en SSE", async () => {
    await conectarDropkiller();
    const enTrozos: Buscar = async (d, o) => {
      const r = await buscar(d, o);
      const bytes = new Uint8Array(await r.arrayBuffer());
      if (bytes.length < 1000) return new Response(bytes.length ? bytes : null, r);
      let i = 0;
      return new Response(new ReadableStream({ pull: (c) => (i < bytes.length ? c.enqueue(bytes.slice(i, (i += 1_021))) : c.close()) }), r);
    };
    await avanzar(env, enTrozos);
    falso.caso.sse = false;
    expect(await avanzar(env, enTrozos)).toMatchObject({ paginas: 2, revisados: 400 });
  });
});

describe("horario y acceso", () => {
  const evento = (cron: string) => ({ cron, scheduledTime: 0, noRetry: () => {} }) as ScheduledController;
  it("cada horario hace lo suyo, y un fallo no rompe el proceso", async () => {
    await trabajador.scheduled(evento("10 10 * * *"), env);
    expect(await env.DB.prepare("SELECT count(*) AS n FROM corridas").bind().first()).toEqual({ n: 0 });
    await trabajador.scheduled(evento("12-31 10 * * *"), env); // sin conexión: queda anotado
    expect(await env.DB.prepare("SELECT error FROM corridas").bind().first()).toEqual({ error: "sin_conectar" });
  });

  it("solo entran los socios, y otra página no puede gastar consultas", async () => {
    const extrano = await emisor.sesion({ correo: "extrano@correo-publico.test" });
    expect((await app.request(pedir(`${RUTA}/hoy`, extrano), {}, env)).status).toBe(403);
    expect((await enviar(`${RUTA}/avanzar`, extrano)).status).toBe(403);
    expect((await enviar(`${RUTA}/avanzar`, sesion, "text/plain")).status).toBe(415);
  });

  it("la fecha es la de Colombia", () => {
    expect(hoyEnColombia(Date.parse("2026-12-30T04:59:59Z"))).toBe("2026-12-29");
    expect(hoyEnColombia(Date.parse("2026-12-30T05:00:00Z"))).toBe("2026-12-30");
  });
});
