import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { baseReal } from "./base-de-prueba.mjs";
import { crearApp } from "./index";
import { CONFIGURADO, crearEmisor, entorno, pedir, type Emisor } from "./pruebas";
import type { Env } from "./tipos";

const RUTA = "/api/imagenes";
const FOTO = `data:image/jpeg;base64,${btoa("foto real")}`;
const PEDIDO = { modelo: "klein-4b", formato: "anuncio", escena: "Realistic photo of the product", foto: FOTO };
const GUARDAR = { tanda: "tanda-0001", producto: "123", nombre: "Lámpara", modelo: "klein-4b", formato: "anuncio", escena: "Realistic photo", segundos: 4.2, neuronas: 126, datos: FOTO };

let emisor: Emisor;
let sesion: string;
let env: Env;
let app: ReturnType<typeof crearApp>;
let correr: ReturnType<typeof vi.fn>;
let externo: ReturnType<typeof vi.fn>;

beforeAll(async () => {
  emisor = await crearEmisor();
  sesion = await emisor.sesion();
});
beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  correr = vi.fn(async () => new Response(JSON.stringify({ image: btoa("resultado") }), { headers: { "content-type": "application/json" } }));
  externo = vi.fn(async () => new Response("bytes", { headers: { "content-type": "image/webp" } }));
  env = entorno({ ...CONFIGURADO, DB: baseReal(), AI: { run: correr } as unknown as Ai }).env;
  app = crearApp({ llaves: emisor.llaves, buscar: externo as never });
});

const enviar = (ruta: string, cuerpo: unknown, tipo = "application/json", quien = sesion) =>
  app.request(new Request(pedir(RUTA + ruta, quien), { method: "POST", body: JSON.stringify(cuerpo), headers: { "content-type": tipo, "cf-access-jwt-assertion": quien } }), {}, env);
const leer = async (ruta = "") => app.request(pedir(RUTA + ruta, sesion), {}, env);
const resumen = async () => (await (await leer()).json()) as { imagenes: { id: number; modelo: string; mejor: number; datos?: string }[]; gastadas: number; disponible: boolean };

describe("generar", () => {
  it("manda la foto real como referencia, entrega la imagen y anota lo gastado", async () => {
    const r = await enviar("/generar", PEDIDO);
    expect(await r.json()).toEqual({ image: btoa("resultado") });
    const [modelo, entrada, opciones] = correr.mock.calls[0] as [string, { multipart: { body: ReadableStream; contentType: string } }, unknown];
    expect(modelo).toBe("@cf/black-forest-labs/flux-2-klein-4b");
    expect(opciones).toEqual({ returnRawResponse: true });
    const formulario = await new Response(entrada.multipart.body, { headers: { "content-type": entrada.multipart.contentType } }).formData();
    expect([formulario.get("prompt"), formulario.get("width"), formulario.get("height"), formulario.get("steps")]).toEqual([PEDIDO.escena, "896", "1120", null]);
    expect(formulario.get("seed")).toMatch(/^\d+$/);
    expect(await (formulario.get("input_image_0") as File).text()).toBe("foto real");
    await enviar("/generar", { ...PEDIDO, foto: null });
    expect((await resumen()).gastadas).toBe(126 + 105);
  });

  it("manda las fotos de apoyo después de la real y cuenta lo que pesan", async () => {
    await enviar("/generar", { ...PEDIDO, apoyos: [FOTO] });
    const { body, contentType } = (correr.mock.calls[0][1] as { multipart: { body: ReadableStream; contentType: string } }).multipart;
    const formulario = await new Response(body, { headers: { "content-type": contentType } }).formData();
    expect([formulario.has("input_image_0"), formulario.has("input_image_1"), formulario.has("input_image_2")]).toEqual([true, true, false]);
    expect((await resumen()).gastadas).toBe(148);
    for (const apoyos of [["https://otro.test/a.jpg"], [FOTO, FOTO, FOTO]]) expect((await enviar("/generar", { ...PEDIDO, apoyos })).status).toBe(400);
  });

  it("un modelo que no recibe fotos va sin ella y sin formulario", async () => {
    await enviar("/generar", { ...PEDIDO, modelo: "lucid" });
    expect(correr.mock.calls[0][1]).toEqual({ prompt: PEDIDO.escena, width: 896, height: 1120, steps: 20, seed: expect.any(Number) });
  });

  it("si se acaba la cuota lo dice, y no anota gasto", async () => {
    correr.mockResolvedValueOnce(new Response(JSON.stringify({ errors: [{ code: 4006, message: "you have used up your daily free allocation of 10,000 neurons" }] }), { status: 429 }));
    const r = await enviar("/generar", PEDIDO);
    expect([r.status, await r.json()]).toEqual([429, { codigo: "cuota" }]);
    correr.mockRejectedValueOnce(new Error("3036: daily free allocation"));
    expect(await (await enviar("/generar", PEDIDO)).json()).toEqual({ codigo: "cuota" });
    correr.mockResolvedValueOnce(new Response("boom", { status: 500 }));
    expect(await (await enviar("/generar", PEDIDO)).json()).toEqual({ codigo: "modelo_fallo", detalle: "boom" });
    expect((await resumen()).gastadas).toBe(0);
  });

  it("si el filtro la rechaza, insiste con otra semilla; a la tercera lo dice", async () => {
    const rechazo = () => new Response(JSON.stringify({ errors: [{ code: 3030, message: "AiError: Your output has been flagged. Please choose another prompt / input image combination" }] }), { status: 400 });
    correr.mockResolvedValueOnce(rechazo());
    expect((await enviar("/generar", PEDIDO)).status).toBe(200);
    const semillas = await Promise.all(correr.mock.calls.map(async ([, e]) => { const { body, contentType } = (e as { multipart: { body: ReadableStream; contentType: string } }).multipart; return (await new Response(body, { headers: { "content-type": contentType } }).formData()).get("seed"); }));
    expect(new Set(semillas).size).toBe(2);
    expect((await resumen()).gastadas).toBe(252); // el rechazo también se cuenta
    for (let i = 0; i < 3; i++) correr.mockResolvedValueOnce(rechazo());
    expect(await (await enviar("/generar", PEDIDO)).json()).toEqual({ codigo: "rechazada" });
    expect(correr).toHaveBeenCalledTimes(5);
    correr.mockResolvedValueOnce(new Response(JSON.stringify({ errors: [{ code: 3030, message: "input tensor image is not present" }] }), { status: 400 }));
    expect(await (await enviar("/generar", PEDIDO)).json()).toMatchObject({ codigo: "modelo_fallo" }); // mismo código, otra causa
  });

  it("rechaza lo que no reconoce y a quien no debe entrar, sin gastar", async () => {
    for (const malo of [{ modelo: "@cf/otro" }, { formato: "gigante" }, { escena: "corta" }, { escena: "x".repeat(2_001) }, { foto: "https://otro.test/a.jpg" }, { foto: `data:image/jpeg;base64,${"A".repeat(400_001)}` }])
      expect((await enviar("/generar", { ...PEDIDO, ...malo })).status, JSON.stringify(malo).slice(0, 60)).toBe(400);
    expect((await enviar("/generar", PEDIDO, "text/plain")).status).toBe(415);
    expect((await enviar("/generar", PEDIDO, "application/json", await emisor.sesion({ correo: "extrano@correo-publico.test" }))).status).toBe(403);
    env = { ...env, AI: undefined };
    expect((await enviar("/generar", PEDIDO)).status).toBe(503);
    expect(correr).not.toHaveBeenCalled();
  });
});

describe("foto del proveedor", () => {
  const candidato = async (imagen: string) => {
    await env.DB.prepare("INSERT INTO corridas (fecha, estado, inicio) VALUES ('2026-12-29', 'lista', '2026-12-29')").bind().run();
    return env.DB.prepare("INSERT INTO candidatos (fecha, id, uuid, nombre, categoria, imagen, costo, sugerido, stock, ventas_7d, ventas_30d, dias_venta) VALUES ('2026-12-29', '123', 'u', 'Lámpara', 'hogar-deco', ?, 1, 1, 1, 1, 1, 1)").bind(imagen).run();
  };
  it("la trae de la dirección que está en la base", async () => {
    await candidato("https://fotos.test/a.webp");
    const r = await leer("/foto/123");
    expect([r.status, await r.text(), externo.mock.calls[0][0]]).toEqual([200, "bytes", "https://fotos.test/a.webp"]);
  });
  it("no entrega nada que no sea una imagen, ni productos desconocidos", async () => {
    await candidato("https://fotos.test/a.webp");
    externo.mockResolvedValueOnce(new Response("<html>", { headers: { "content-type": "text/html" } }));
    expect((await leer("/foto/123")).status).toBe(404);
    expect((await leer("/foto/999")).status).toBe(404);
  });
});

describe("guardar y comparar", () => {
  it("guarda, lista sin las imágenes y entrega cada una aparte", async () => {
    const { id } = (await (await enviar("/guardar", GUARDAR)).json()) as { id: number };
    const { imagenes } = await resumen();
    expect(imagenes).toMatchObject([{ id, modelo: "klein-4b", mejor: 0, segundos: 4.2 }]);
    expect(imagenes[0].datos).toBeUndefined();
    expect(await (await leer(`/${id}`)).json()).toEqual({ datos: FOTO });
    expect((await leer("/9999")).status).toBe(404);
  });
  it("la mejor es una por comparación, y la foto real no compite", async () => {
    for (const modelo of ["foto", "klein-4b", "dev"]) await enviar("/guardar", { ...GUARDAR, modelo });
    await enviar("/guardar", { ...GUARDAR, tanda: "tanda-0002" });
    const mejores = async () => (await resumen()).imagenes.filter((i) => i.mejor).map((i) => i.id);
    await enviar("/mejor", { id: 2 });
    await enviar("/mejor", { id: 4 });
    await enviar("/mejor", { id: 3 });
    expect(await mejores()).toEqual([4, 3]);
    await enviar("/mejor", { id: 1 });
    await enviar("/mejor", { id: 4 });
    expect(await mejores()).toEqual([]);
  });
  it("borra la comparación completa, y las viejas sin marcar se van solas", async () => {
    await enviar("/guardar", GUARDAR);
    await enviar("/guardar", { ...GUARDAR, tanda: "tanda-vieja" });
    await enviar("/guardar", { ...GUARDAR, tanda: "tanda-buena" });
    await enviar("/mejor", { id: 3 });
    await env.DB.prepare("UPDATE imagenes SET fecha = '2026-01-01T00:00:00Z' WHERE id IN (2, 3)").bind().run();
    await enviar("/guardar", { ...GUARDAR, tanda: "tanda-0004" });
    expect((await resumen()).imagenes.map((i) => i.id)).toEqual([4, 3, 1]);
    await enviar("/borrar", { tanda: GUARDAR.tanda });
    expect((await resumen()).imagenes.map((i) => i.id)).toEqual([4, 3]);
  });
  it("no guarda algo que no sea una imagen", async () => {
    for (const malo of [{ datos: "data:text/html;base64,AAAA" }, { datos: `data:image/webp;base64,AA"onerror=x` }, { modelo: "otro" }, { nombre: "" }]) expect((await enviar("/guardar", { ...GUARDAR, ...malo })).status, JSON.stringify(malo)).toBe(400);
  });
});

describe("encargos a ChatGPT", () => {
  const ENCARGO = { tanda: "tanda-0001", producto: "123", nombre: "Lámpara", formato: "anuncio", escena: "Realistic photo", foto: FOTO };
  const conectar = (cambio: Partial<Env> = {}) => void (env = { ...env, CHATGPT_LISTO: "si", REPOSITORIO: "socio/plataforma", LANZADOR_GITHUB: "ghp", ...cambio });
  const github = (privado: boolean, estado = 204) => externo.mockImplementation(async (d: string) => (d.endsWith("/dispatches") ? new Response(null, { status: estado }) : Response.json({ private: privado })));
  const estado = async () => (await (await leer()).json()) as { encargos: { id: number; estado: string; codigo: string | null; foto?: string }[]; chatgpt: { listo: boolean; automatico: boolean; usadas: number; flujo: string } };

  it("anota el encargo y lanza el proceso de GitHub", async () => {
    conectar();
    github(true);
    expect(await (await enviar("/encargar", ENCARGO)).json()).toEqual({ id: 1, lanzado: true });
    const [direccion, opciones] = externo.mock.calls.at(-1) as [string, { body: string; headers: Record<string, string> }];
    expect(direccion).toBe("https://api.github.com/repos/socio/plataforma/actions/workflows/imagenes.yml/dispatches");
    expect([JSON.parse(opciones.body), opciones.headers.authorization]).toEqual([{ ref: "main" }, "Bearer ghp"]);
    const e = await estado();
    expect(e.encargos).toMatchObject([{ id: 1, estado: "pendiente" }]);
    expect(e.encargos[0].foto).toBeUndefined();
    expect(e.chatgpt).toEqual({ listo: true, automatico: true, usadas: 1, flujo: "https://github.com/socio/plataforma/actions/workflows/imagenes.yml" });
  });
  it("no encarga nada sin conectar, con el repositorio público o pasado el tope", async () => {
    expect(await (await enviar("/encargar", ENCARGO)).json()).toEqual({ codigo: "sin_chatgpt" });
    conectar();
    github(false);
    expect(await (await enviar("/encargar", ENCARGO)).json()).toEqual({ codigo: "repo_publico" });
    github(true);
    for (let i = 0; i < 10; i++) expect((await enviar("/encargar", ENCARGO)).status).toBe(200);
    expect(await (await enviar("/encargar", ENCARGO)).json()).toEqual({ codigo: "tope_chatgpt" });
    expect((await enviar("/encargar", { ...ENCARGO, foto: "https://otro.test/a.jpg" })).status).toBe(400);
  });
  it("si GitHub no contesta o falta su token, queda esperando", async () => {
    conectar();
    github(true, 403);
    expect(await (await enviar("/encargar", ENCARGO)).json()).toEqual({ id: 1, lanzado: false });
    conectar({ LANZADOR_GITHUB: undefined });
    expect(await (await enviar("/encargar", ENCARGO)).json()).toEqual({ id: 2, lanzado: false });
    expect((await estado()).chatgpt.automatico).toBe(false);
  });
  it("reintenta lo que falló o se quedó a medias, no lo que se está dibujando", async () => {
    conectar();
    github(true);
    await enviar("/encargar", ENCARGO);
    await env.DB.prepare("UPDATE encargos SET estado = 'haciendo', tomado = ?").bind(new Date().toISOString()).run();
    expect((await enviar("/reintentar", { id: 1 })).status).toBe(404);
    await env.DB.prepare("UPDATE encargos SET tomado = '2026-01-01T00:00:00Z'").bind().run();
    expect((await estado()).encargos).toMatchObject([{ estado: "fallo", codigo: "chatgpt_tarde" }]);
    expect(await (await enviar("/reintentar", { id: 1 })).json()).toEqual({ lanzado: true });
    const e = await estado();
    expect([e.encargos[0].estado, e.chatgpt.usadas]).toEqual(["pendiente", 2]);
    await enviar("/borrar", { tanda: ENCARGO.tanda });
    expect((await estado()).encargos).toEqual([]);
  });
});
