import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { baseReal } from "./base-de-prueba.mjs";
import { crearApp } from "./index";
import { CONFIGURADO, crearEmisor, entorno, pedir, type Emisor } from "./pruebas";
import type { Env } from "./tipos";

const RUTA = "/api/productos";
let emisor: Emisor;
let app: ReturnType<typeof crearApp>;
let env: Env;
let diego: string;
let andres: string;

beforeAll(async () => {
  emisor = await crearEmisor();
  app = crearApp({ llaves: emisor.llaves });
});
const el = async (momento: string) => {
  vi.setSystemTime(new Date(momento));
  diego = await emisor.sesion();
  andres = await emisor.sesion({ correo: "otra.socia@ejemplo.test" });
};
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  await el("2026-12-30T15:00:00Z");
  env = entorno({ ...CONFIGURADO, DB: baseReal() }).env;
  await env.DB.prepare("INSERT INTO corridas (fecha, inicio, estado) VALUES ('2026-12-30', 'x', 'lista')").bind().run();
  for (const id of ["1001", "1002"]) {
    await env.DB.prepare("INSERT INTO candidatos (fecha, id, uuid, nombre, categoria, costo, sugerido, stock, ventas_7d, ventas_30d, dias_venta) VALUES ('2026-12-30', ?, 'u', 'Lámpara', 'hogar-deco', 30000, 80000, 500, 90, 300, 25)").bind(id).run();
  }
});
afterEach(() => vi.useRealTimers());

interface Decision { producto: string; decision: string; motivo: string | null; vence: string | null; autor: string; datos: { nombre: string; costo: number } }
const enviar = (accion: string, cuerpo: unknown, sesion = diego, tipo = "application/json") =>
  app.request(new Request(pedir(`${RUTA}/${accion}`, sesion), { method: "POST", body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo), headers: { "content-type": tipo, "cf-access-jwt-assertion": sesion } }), {}, env);
const vigentes = async () => ((await (await app.request(pedir(`${RUTA}/hoy`, diego), {}, env)).json()) as { decisiones: Decision[] }).decisiones;
const DESCARTE = { producto: "1001", decision: "descartado", motivo: "muy_caro" };

describe("elegir y descartar", () => {
  it("elegir queda para los dos socios, sin fecha de vencimiento y con los datos de la base", async () => {
    const r = await enviar("decidir", { producto: "1001", decision: "elegido", motivo: "inventado", datos: { costo: 1 } });
    expect(r.status).toBe(200);
    expect(await vigentes()).toMatchObject([{ producto: "1001", decision: "elegido", motivo: null, vence: null, autor: "socio@ejemplo.test", datos: { nombre: "Lámpara", costo: 30_000 } }]);
    await el("2027-06-01T15:00:00Z");
    expect(await vigentes()).toHaveLength(1);
  });

  it("descartar dura 15 días y después puede volver a salir y a decidirse", async () => {
    await enviar("decidir", DESCARTE);
    expect(await vigentes()).toMatchObject([{ decision: "descartado", motivo: "muy_caro", vence: "2027-01-14" }]);
    await el("2027-01-14T04:59:00Z"); // 13 de enero, 11:59 p. m. en Colombia
    expect(await vigentes()).toHaveLength(1);
    await el("2027-01-14T05:00:00Z");
    expect(await vigentes()).toEqual([]);
    expect((await enviar("decidir", { producto: "1001", decision: "elegido" })).status).toBe(200);
    const { results } = await env.DB.prepare("SELECT decision, anulada_por FROM decisiones ORDER BY id").bind().all();
    expect(results).toEqual([{ decision: "descartado", anulada_por: "vencimiento" }, { decision: "elegido", anulada_por: null }]);
  });

  it("«nunca más» no vence", async () => {
    await enviar("decidir", { ...DESCARTE, siempre: true });
    await el("2030-01-01T15:00:00Z");
    expect(await vigentes()).toMatchObject([{ vence: null }]);
  });

  it("si el otro socio ya decidió, lo dice y muestra su decisión, sin pisarla", async () => {
    await enviar("decidir", { producto: "1001", decision: "elegido" }, andres);
    const r = await enviar("decidir", DESCARTE);
    expect(r.status).toBe(409);
    expect(await r.json()).toMatchObject({ codigo: "ya_decidido", decisiones: [{ decision: "elegido", autor: "otra.socia@ejemplo.test" }] });
    expect(await vigentes()).toHaveLength(1);
  });

  it("deshacer lo devuelve a la lista, y la decisión anterior queda en el historial", async () => {
    await enviar("decidir", DESCARTE);
    expect(await (await enviar("deshacer", { producto: "1001" }, andres)).json()).toEqual({ decisiones: [] });
    expect((await enviar("decidir", { producto: "1001", decision: "elegido" })).status).toBe(200);
    expect(await env.DB.prepare("SELECT count(*) AS n, max(anulada_por) AS quien FROM decisiones").bind().first()).toEqual({ n: 2, quien: "otra.socia@ejemplo.test" });
  });

  it("rechaza lo que no tiene sentido", async () => {
    for (const malo of [null, "{roto", {}, { producto: "1001" }, { producto: "1001", decision: "comprar" }, { producto: "1001", decision: "descartado" }, { ...DESCARTE, motivo: "otro" }, { ...DESCARTE, motivo: "toString" }, { ...DESCARTE, producto: "1' OR 1=1" }, { ...DESCARTE, producto: 5 }]) {
      expect((await enviar("decidir", malo)).status, JSON.stringify(malo)).toBe(400);
    }
    expect((await enviar("decidir", { ...DESCARTE, producto: "9999" })).status).toBe(404);
    expect((await enviar("deshacer", {})).status).toBe(400);
    expect(await vigentes()).toEqual([]);
  });

  it("solo deciden los socios, y otra página web no puede hacerlo por ellos", async () => {
    const extrano = await emisor.sesion({ correo: "extrano@correo-publico.test" });
    for (const accion of ["decidir", "deshacer"]) {
      expect((await enviar(accion, DESCARTE, extrano)).status).toBe(403);
      expect((await enviar(accion, DESCARTE, diego, "text/plain")).status).toBe(415);
    }
    expect(await vigentes()).toEqual([]);
  });
});
