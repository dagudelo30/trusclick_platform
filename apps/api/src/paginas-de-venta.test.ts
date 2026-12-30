import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fichaDePrueba } from "../../web/src/lib/ficha-de-prueba";
import { baseReal } from "./base-de-prueba.mjs";
import { crearApp } from "./index";
import { CONFIGURADO, crearEmisor, entorno, pedir, type Emisor } from "./pruebas";
import type { Env } from "./tipos";

const FOTO = `data:image/jpeg;base64,${btoa("foto real")}`;
let emisor: Emisor;
let sesion: string;
let env: Env;
let app: ReturnType<typeof crearApp>;
beforeAll(async () => {
  emisor = await crearEmisor();
  sesion = await emisor.sesion();
});
beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  env = entorno({ ...CONFIGURADO, DB: baseReal() }).env;
  app = crearApp({ llaves: emisor.llaves });
});
const enviar = (ruta: string, cuerpo: unknown, tipo = "application/json") => app.request(new Request(pedir(`/api/paginas${ruta}`, sesion), { method: "POST", body: JSON.stringify(cuerpo), headers: { "content-type": tipo, "cf-access-jwt-assertion": sesion } }), {}, env);
const leer = async (ruta = "") => app.request(pedir(`/api/paginas${ruta}`, sesion), {}, env);
const crear = async () => ((await (await enviar("", { ficha: fichaDePrueba(), foto: FOTO, producto: "123" })).json()) as { id: number }).id;

describe("páginas de venta", () => {
  it("guarda la ficha, recibe las fotos y las entrega de a una", async () => {
    const id = await crear();
    expect((await enviar(`/${id}/foto`, { clave: "antes", modelo: "klein-4b", datos: FOTO, segundos: 3 })).status).toBe(200);
    await enviar(`/${id}/foto`, { clave: "antes", modelo: "klein-9b", datos: FOTO }); // repetirla la reemplaza
    expect(await (await leer()).json()).toMatchObject({ paginas: [{ id, nombre: "Lámpara de prueba", producto: "123", fotos: 1 }] });
    const p = (await (await leer(`/${id}`)).json()) as { fotos: object[] };
    expect(p).toMatchObject({ foto: FOTO, votos: {}, ficha: { titulo: "Luz donde la necesitas" }, fotos: [{ clave: "antes", modelo: "klein-9b" }] });
    expect(JSON.stringify(p.fotos)).not.toContain("base64");
    expect(await (await leer(`/${id}/foto/antes`)).json()).toEqual({ datos: FOTO });
  });
  it("anota qué lámina quedó mejor", async () => {
    const id = await crear();
    await enviar(`/${id}/voto`, { lamina: "portada", voto: "nuestra" });
    expect(await (await enviar(`/${id}/voto`, { lamina: "con-guion", voto: "igual" })).json()).toEqual({ votos: { portada: "nuestra", "con-guion": "igual" } });
    for (const malo of [{ lamina: 'a"b', voto: "igual" }, { lamina: "portada", voto: "otra" }, null]) expect((await enviar(`/${id}/voto`, malo)).status).toBe(400);
  });
  it("no guarda una ficha mala, una toma que no existe ni algo que no sea imagen", async () => {
    expect(await (await enviar("", { ficha: { ...fichaDePrueba(), titulo: "" }, foto: FOTO })).json()).toEqual({ codigo: "ficha_mala", detalle: "ficha.titulo" });
    expect((await enviar("", { ficha: fichaDePrueba(), foto: "https://otro.test/a.jpg" })).status).toBe(400);
    const id = await crear();
    expect((await enviar(`/${id}/foto`, { clave: "fantasma", modelo: "klein-4b", datos: FOTO })).status).toBe(404);
    expect((await enviar(`/${id}/foto`, { clave: "antes", modelo: "klein-4b", datos: "data:text/html;base64,AAAA" })).status).toBe(400);
    expect((await enviar(`/${id}/borrar`, {}, "text/plain")).status).toBe(415);
    expect((await leer("/99")).status).toBe(404);
  });
  it("borrar se lleva también las fotos", async () => {
    const id = await crear();
    await enviar(`/${id}/foto`, { clave: "antes", modelo: "klein-4b", datos: FOTO });
    await enviar(`/${id}/borrar`, {});
    expect(await (await leer()).json()).toEqual({ paginas: [] });
    expect((await leer(`/${id}/foto/antes`)).status).toBe(404);
  });
});
