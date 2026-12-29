import { beforeAll, describe, expect, it } from "vitest";
import { baseReal } from "./base-de-prueba.mjs";
import { validar } from "./calculadora";
import { crearApp } from "./index";
import { CONFIGURADO, crearEmisor, entorno, pedir, type Emisor } from "./pruebas";

const BUENOS = { flete: 20_000, efectividad: 0.85, costosAdmin: 0, fulfillment: 2_000, cpa: 15_000, cancelaciones: 0.2, margen: 0.2 };

let emisor: Emisor;
let app: ReturnType<typeof crearApp>;
beforeAll(async () => {
  emisor = await crearEmisor();
  app = crearApp({ llaves: emisor.llaves });
});

const guardar = (cuerpo: string, sesion?: string, tipo = "application/json") =>
  new Request(pedir("/api/calculadora", sesion), { method: "PUT", body: cuerpo, headers: { "content-type": tipo, ...(sesion ? { "cf-access-jwt-assertion": sesion } : {}) } });

describe("valores de la calculadora", () => {
  it("valida cada campo y descarta los que sobran", () => {
    expect(validar({ ...BUENOS, otro: "x" })).toEqual(BUENOS);
    for (const malo of [null, "x", {}, { ...BUENOS, flete: -1 }, { ...BUENOS, efectividad: 0 }, { ...BUENOS, efectividad: 85 }, { ...BUENOS, cancelaciones: 1 }, { ...BUENOS, margen: "0.2" }, { ...BUENOS, cpa: null }]) {
      expect(validar(malo)).toBeNull();
    }
  });

  it("sin guardar devuelve vacío; al guardar conserva versión, autor y el último valor", async () => {
    const { env } = entorno({ ...CONFIGURADO, DB: baseReal() });
    const sesion = await emisor.sesion();
    const otra = await emisor.sesion({ correo: "otra.socia@ejemplo.test" });
    expect(await (await app.request(pedir("/api/calculadora", sesion), {}, env)).json()).toEqual({ valores: null, version: 0, autor: null, fecha: null });

    expect((await app.request(guardar(JSON.stringify(BUENOS), sesion), {}, env)).status).toBe(200);
    const segunda = await app.request(guardar(JSON.stringify({ ...BUENOS, flete: 24_000 }), otra), {}, env);
    expect(await segunda.json()).toMatchObject({ version: 2, autor: "otra.socia@ejemplo.test" });

    const leido = await app.request(pedir("/api/calculadora", sesion), {}, env);
    expect(leido.headers.get("cache-control")).toBe("no-store");
    expect(await leido.json()).toMatchObject({ valores: { ...BUENOS, flete: 24_000 }, version: 2, autor: "otra.socia@ejemplo.test" });
  });

  it("rechaza valores fuera de rango y contenido que no es JSON, sin guardar nada", async () => {
    const { env } = entorno({ ...CONFIGURADO, DB: baseReal() });
    const sesion = await emisor.sesion();
    expect((await app.request(guardar(JSON.stringify({ ...BUENOS, margen: 3 }), sesion), {}, env)).status).toBe(400);
    expect((await app.request(guardar("{roto", sesion), {}, env)).status).toBe(400);
    expect((await app.request(guardar(JSON.stringify(BUENOS), sesion, "text/plain"), {}, env)).status).toBe(415);
    expect(await (await app.request(pedir("/api/calculadora", sesion), {}, env)).json()).toMatchObject({ version: 0 });
  });

  it("sin sesión autorizada no se lee ni se guarda", async () => {
    const { env } = entorno({ ...CONFIGURADO, DB: baseReal() });
    const extrano = await emisor.sesion({ correo: "extrano@correo-publico.test" });
    for (const sesion of [undefined, extrano]) {
      expect((await app.request(pedir("/api/calculadora", sesion), {}, env)).status).toBe(403);
      expect((await app.request(guardar(JSON.stringify(BUENOS), sesion), {}, env)).status).toBe(403);
    }
    expect(await (await app.request(pedir("/api/calculadora", await emisor.sesion()), {}, env)).json()).toMatchObject({ version: 0 });
  });

  it("si la base no responde lo dice, sin detalles internos", async () => {
    const { env } = entorno({ ...CONFIGURADO, DB: { prepare: () => { throw new Error("D1_ERROR: detalle interno"); } } as unknown as D1Database });
    const sesion = await emisor.sesion();
    for (const solicitud of [pedir("/api/calculadora", sesion), guardar(JSON.stringify(BUENOS), sesion)]) {
      const r = await app.request(solicitud, {}, env);
      expect(r.status).toBe(503);
      expect(await r.json()).toEqual({ error: "La base de datos no respondió" });
    }
  });
});
