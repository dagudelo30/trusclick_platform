import { beforeAll, describe, expect, it } from "vitest";
import { crearApp } from "./index";
import { CONFIGURADO, crearEmisor, entorno, pedir, type Emisor } from "./pruebas";

let emisor: Emisor;
let app: ReturnType<typeof crearApp>;
beforeAll(async () => {
  emisor = await crearEmisor();
  app = crearApp({ llaves: emisor.llaves });
});

describe("plataforma sin acceso configurado", () => {
  it("responde 503 con una página propia y no toca los archivos de la web", async () => {
    const { env, pedidos } = entorno();
    for (const ruta of ["/", "/trend-radar", "/assets/index.js", "/brand/trusclick-web-384x256.webp"]) {
      const r = await app.request(pedir(ruta), {}, env);
      expect(r.status).toBe(503);
      expect(r.headers.get("content-type")).toContain("text/html");
      expect(r.headers.get("cache-control")).toBe("no-store");
      expect(r.headers.get("x-robots-tag")).toContain("noindex");
      expect(await r.text()).toContain("Acceso sin configurar");
    }
    expect(pedidos).toEqual([]);
  });

  it("la API responde 503 en JSON, sin decir qué falta", async () => {
    const r = await app.request(pedir("/api/me"), {}, entorno().env);
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ error: "Acceso sin configurar", estado: "sin_configurar" });
  });
});

describe("plataforma con acceso configurado", () => {
  it("sin sesión responde 403 y no entrega nada", async () => {
    const { env, pedidos } = entorno(CONFIGURADO);
    const r = await app.request(pedir("/"), {}, env);
    expect(r.status).toBe(403);
    expect(await r.text()).not.toContain("cdn-cgi/access/logout");
    expect((await app.request(pedir("/api/estado"), {}, env)).status).toBe(403);
    expect(pedidos).toEqual([]);
  });

  it("un correo fuera de la lista recibe 403 aunque su sesión sea válida", async () => {
    const { env, pedidos } = entorno(CONFIGURADO);
    const r = await app.request(pedir("/", await emisor.sesion({ correo: "extrano@correo-publico.test" })), {}, env);
    expect(r.status).toBe(403);
    const pagina = await r.text();
    expect(pagina).toContain("no tiene acceso");
    expect(pagina).toContain('href="https://trusclick-pruebas.cloudflareaccess.com/cdn-cgi/access/logout"');
    expect(pedidos).toEqual([]);
  });

  it("con sesión autorizada entrega la aplicación, también en sus rutas internas", async () => {
    const { env, pedidos } = entorno(CONFIGURADO);
    const sesion = await emisor.sesion();
    for (const ruta of ["/", "/trend-radar", "/assets/index.js"]) {
      const r = await app.request(pedir(ruta, sesion), {}, env);
      expect(r.status).toBe(200);
      expect(r.headers.get("x-robots-tag")).toContain("noindex");
      expect(r.headers.get("x-frame-options")).toBe("DENY");
    }
    expect(pedidos).toEqual(["/", "/trend-radar", "/assets/index.js"]);
  });

  it("/api/me devuelve el correo de la sesión y la dirección para cerrarla", async () => {
    const r = await app.request(pedir("/api/me", await emisor.sesion()), {}, entorno(CONFIGURADO).env);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ correo: "socio@ejemplo.test", salir: "https://trusclick-pruebas.cloudflareaccess.com/cdn-cgi/access/logout" });
    expect(r.headers.get("cache-control")).toBe("no-store");
  });

  it("/api/estado cuenta las tablas del esquema e informa la versión", async () => {
    const { env } = entorno({ ...CONFIGURADO, VERSION: "abc1234" });
    const r = await app.request(pedir("/api/estado", await emisor.sesion()), {}, env);
    expect(await r.json()).toEqual({ ok: true, version: "abc1234", tablas: 16 });
  });

  it("/api/estado avisa si la base no responde, sin detalles internos", async () => {
    const { env } = entorno(CONFIGURADO, new Error("D1_ERROR: detalle interno"));
    const r = await app.request(pedir("/api/estado", await emisor.sesion()), {}, env);
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ ok: false, error: "La base de datos no respondió" });
  });

  it("una ruta de API que no existe responde 404 en JSON y no cae en la aplicación web", async () => {
    const { env, pedidos } = entorno(CONFIGURADO);
    const r = await app.request(pedir("/api/no-existe", await emisor.sesion()), {}, env);
    expect(r.status).toBe(404);
    expect(pedidos).toEqual([]);
  });

  it("una sesión de otra aplicación recibe 403 y el botón para volver a entrar", async () => {
    const r = await app.request(pedir("/", await emisor.sesion({ aud: "otra-aplicacion" })), {}, entorno(CONFIGURADO).env);
    expect(r.status).toBe(403);
    const pagina = await r.text();
    expect(pagina).toContain("La sesión no es válida");
    expect(pagina).toContain("Volver a entrar");
  });
});
