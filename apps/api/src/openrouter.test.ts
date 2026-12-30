import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fichaDePrueba } from "../../web/src/lib/ficha-de-prueba";
import { baseReal } from "./base-de-prueba.mjs";
import { crearApp } from "./index";
import { codigoDeError, pedirAOpenRouter } from "./openrouter";
import { CONFIGURADO, crearEmisor, entorno, pedir, type Emisor } from "./pruebas";
import type { Env } from "./tipos";

const FOTO = `data:image/jpeg;base64,${btoa("foto real")}`;
const LLAVE = "llave-de-prueba";
const IMAGEN = { modelo: "seedream-flash", formato: "pagina", escena: "Realistic photo of the product", foto: FOTO };
const json = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });

let emisor: Emisor;
let sesion: string;
let env: Env;
let externo: ReturnType<typeof vi.fn>;
let app: ReturnType<typeof crearApp>;
beforeAll(async () => {
  emisor = await crearEmisor();
  sesion = await emisor.sesion();
});
beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  externo = vi.fn(async () => json({ data: [{ b64_json: "QUJD" }] }));
  env = entorno({ ...CONFIGURADO, DB: baseReal(), OPENROUTER_API_KEY: LLAVE }).env;
  app = crearApp({ llaves: emisor.llaves, buscar: externo as never });
});
const enviar = (ruta: string, cuerpo: unknown) => app.request(new Request(pedir(ruta, sesion), { method: "POST", body: JSON.stringify(cuerpo), headers: { "content-type": "application/json", "cf-access-jwt-assertion": sesion } }), {}, env);
const mandado = (n = 0) => JSON.parse((externo.mock.calls[n][1] as { body: string }).body) as Record<string, unknown>;

describe("fotos con OpenRouter", () => {
  it("manda la proporción y las fotos de referencia, y entrega lo que llega; no gasta neuronas", async () => {
    const r = await enviar("/api/imagenes/generar", { ...IMAGEN, apoyos: [FOTO] });
    expect(await r.json()).toEqual({ data: [{ b64_json: "QUJD" }] });
    expect(externo.mock.calls[0][0]).toBe("https://openrouter.ai/api/v1/images");
    expect((externo.mock.calls[0][1] as { headers: Record<string, string> }).headers.authorization).toBe(`Bearer ${LLAVE}`);
    const referencia = { type: "image_url", image_url: { url: FOTO } };
    expect(mandado()).toEqual({ model: "bytedance-seed/seedream-5-0-flash", prompt: IMAGEN.escena, aspect_ratio: "3:4", resolution: "1K", output_format: "jpeg", n: 1, input_references: [referencia, referencia] });
    await enviar("/api/imagenes/generar", { ...IMAGEN, foto: null });
    expect(mandado(1)).not.toHaveProperty("input_references");
    expect(await (await app.request(pedir("/api/imagenes", sesion), {}, env)).json()).toMatchObject({ gastadas: 0, openrouter: true, disponible: false });
  });
  it("explica cada negativa y nunca deja ver la llave", async () => {
    externo.mockImplementation(async () => json({ error: { message: "Insufficient credits" } }, 402));
    const r = await enviar("/api/imagenes/generar", IMAGEN);
    const texto = await r.text();
    expect([r.status, texto]).toEqual([402, '{"codigo":"sin_saldo"}']);
    expect(codigoDeError(403, '{"error":{"metadata":{"limit_source":"openrouter_key_limit"}}}')).toBe("tope_llave");
    expect(codigoDeError(402, "openrouter_key_limit")).toBe("tope_llave");
    expect(codigoDeError(403, "Key limit exceeded (monthly limit)")).toBe("tope_llave");
    expect(codigoDeError(403, '{"error":{"message":"This model is not available in your region.","code":403}}')).toBe("otra_region");
    expect(codigoDeError(403, "Your input was flagged by moderation")).toBe("rechazada");
    expect([codigoDeError(401, ""), codigoDeError(529, ""), codigoDeError(500, "")]).toEqual(["llave_mala", "ocupado", "modelo_fallo"]);
    env = { ...env, OPENROUTER_API_KEY: undefined };
    externo.mockClear();
    expect(await (await enviar("/api/imagenes/generar", IMAGEN)).json()).toEqual({ codigo: "sin_openrouter" });
    expect(externo).not.toHaveBeenCalled();
  });
  it("si está ocupado insiste una vez", async () => {
    const buscar = vi.fn().mockResolvedValueOnce(json({}, 429)).mockResolvedValueOnce(json({ ok: 1 }));
    expect(await pedirAOpenRouter(env, buscar, "/images", {}, 0)).toHaveProperty("respuesta");
    buscar.mockReset().mockImplementation(async () => json({}, 429));
    expect(await pedirAOpenRouter(env, buscar, "/images", {}, 0)).toEqual({ codigo: "ocupado" });
    expect(buscar).toHaveBeenCalledTimes(2);
  });
  it("la otra dirección solo vale si es local", async () => {
    const buscar = vi.fn(async (_: string) => json({}));
    await pedirAOpenRouter({ ...env, OPENROUTER_LOCAL: "https://otro.test/api" }, buscar as never, "/key");
    await pedirAOpenRouter({ ...env, OPENROUTER_LOCAL: "http://localhost:9102/api/v1" }, buscar as never, "/key");
    expect(buscar.mock.calls.map(([d]) => d)).toEqual(["https://openrouter.ai/api/v1/key", "http://localhost:9102/api/v1/key"]);
  });
  it("dice cuánto le queda a la llave, y nada más de la cuenta", async () => {
    externo.mockResolvedValueOnce(json({ data: { label: "sk-or-v1-abc", limit: 5, limit_remaining: 4.2, limit_reset: "monthly", usage: 9 } }));
    expect(await (await app.request(pedir("/api/imagenes/saldo", sesion), {}, env)).json()).toEqual({ tope: 5, queda: 4.2, reinicio: "monthly" });
  });
});

describe("textos con OpenRouter", () => {
  const ENCARGO = { nombre: "Lámpara", datos: "Mide 10 cm", foto: FOTO };
  it("arma el pedido aquí y deja pasar la respuesta a medida que llega", async () => {
    externo.mockResolvedValueOnce(new Response("data: {}\n\n", { headers: { "content-type": "text/event-stream" } }));
    const r = await enviar("/api/paginas/escribir", { ...ENCARGO, model: "otro/modelo", messages: [] });
    expect([r.headers.get("content-type"), await r.text()]).toEqual(["text/event-stream; charset=utf-8", "data: {}\n\n"]);
    expect(mandado()).toMatchObject({ model: "anthropic/claude-sonnet-5.6", stream: true, max_tokens: 16_000, messages: [{ role: "system" }, { role: "user" }] });
  });
  it("rechaza un encargo mal hecho sin gastar", async () => {
    for (const malo of [{ nombre: "" }, { datos: "x".repeat(5_001) }, { foto: "https://otro.test/a.jpg" }, { correccion: { anterior: "" } }, { correccion: null }]) expect((await enviar("/api/paginas/escribir", { ...ENCARGO, ...malo })).status, JSON.stringify(malo).slice(0, 40)).toBe(400);
    expect(externo).not.toHaveBeenCalled();
  });
});

describe("corregir la ficha", () => {
  it("cambia los textos, pero no las tomas", async () => {
    const id = ((await (await enviar("/api/paginas", { ficha: fichaDePrueba(), foto: FOTO })).json()) as { id: number }).id;
    expect((await enviar(`/api/paginas/${id}/ficha`, { ficha: fichaDePrueba({ titulo: "Otro título" }) })).status).toBe(200);
    expect(await (await app.request(pedir(`/api/paginas/${id}`, sesion), {}, env)).json()).toMatchObject({ ficha: { titulo: "Otro título" } });
    const tomas = fichaDePrueba().tomas.map((t) => ({ ...t, escena: "otra escena" }));
    expect(await (await enviar(`/api/paginas/${id}/ficha`, { ficha: fichaDePrueba({ tomas }) })).json()).toEqual({ codigo: "ficha_mala", detalle: "tomas" });
    expect((await enviar(`/api/paginas/${id}/ficha`, { ficha: { titulo: "x" } })).status).toBe(400);
    expect((await enviar("/api/paginas/99/ficha", { ficha: fichaDePrueba() })).status).toBe(404);
  });
});
