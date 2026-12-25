import { describe, expect, it } from "vitest";
import { decidirAcceso } from "./acceso";
import { crearApp } from "./index";
import { atributosDe, CONFIGURADO, conEstado, conSesion, cookieDe, COOKIE_ESTADO, COOKIE_SESION, entorno, github, pedir } from "./pruebas";

const app = crearApp();

describe("plataforma sin acceso configurado", () => {
  it("responde 503 con una página propia y no toca los archivos de la web", async () => {
    const { env, pedidos } = entorno();
    for (const ruta of ["/", "/trend-radar", "/assets/index.js", "/brand/trusclick-web-384x256.webp", "/auth/login", "/auth/callback?code=x&state=y"]) {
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

describe("plataforma configurada, sin sesión", () => {
  it("muestra la entrada con el botón de GitHub y no entrega nada más", async () => {
    const { env, pedidos } = entorno(CONFIGURADO);
    for (const ruta of ["/", "/trend-radar", "/assets/index.js"]) {
      const r = await app.request(pedir(ruta), {}, env);
      expect(r.status).toBe(401);
      const pagina = await r.text();
      expect(pagina).toContain("Plataforma privada");
      expect(pagina).toContain('href="/auth/login"');
    }
    expect(pedidos).toEqual([]);
  });

  it("la API responde 401 en JSON", async () => {
    const r = await app.request(pedir("/api/estado"), {}, entorno(CONFIGURADO).env);
    expect(r.status).toBe(401);
    expect(await r.json()).toEqual({ error: "Plataforma privada", estado: "entrada" });
  });

  it("una sesión vencida vuelve a la entrada y se retira del navegador", async () => {
    const r = await app.request(pedir("/", await conSesion("socio@ejemplo.test", undefined, -30)), {}, entorno(CONFIGURADO).env);
    expect(r.status).toBe(401);
    expect(cookieDe(r, COOKIE_SESION)).toBe("");
    expect(atributosDe(r, COOKIE_SESION)).toContain("Max-Age=0");
  });

  it("/auth/login manda a GitHub", async () => {
    const r = await app.request(pedir("/auth/login"), {}, entorno(CONFIGURADO).env);
    expect(r.status).toBe(302);
    expect(r.headers.get("location")).toContain("https://github.com/login/oauth/authorize?");
    expect(cookieDe(r, COOKIE_ESTADO)).toBeTruthy();
  });
});

describe("regreso de GitHub", () => {
  it("un correo autorizado recibe su sesión de siete días y va al tablero", async () => {
    const { env } = entorno(CONFIGURADO);
    const conGitHub = crearApp(github([{ email: "socio@ejemplo.test", verified: true }]));
    const r = await conGitHub.request(pedir("/auth/callback?code=abc&state=estado-de-prueba", conEstado()), {}, env);
    expect(r.status).toBe(302);
    expect(r.headers.get("location")).toBe("/");
    expect(atributosDe(r, COOKIE_SESION)).toContain("HttpOnly; Secure; SameSite=Lax; Max-Age=604800");
    expect(cookieDe(r, COOKIE_ESTADO)).toBe("");

    // La sesión recién emitida abre la plataforma.
    const sesion = { [COOKIE_SESION]: cookieDe(r, COOKIE_SESION) ?? "" };
    expect(await decidirAcceso(pedir("/", sesion), env)).toEqual({ estado: "permitido", correo: "socio@ejemplo.test" });
    expect(await (await app.request(pedir("/api/me", sesion), {}, env)).json()).toEqual({ correo: "socio@ejemplo.test" });
  });

  it("una cuenta sin correo autorizado recibe 403 y ninguna sesión", async () => {
    const conGitHub = crearApp(github([{ email: "extrano@correo-publico.test", verified: true }]));
    const r = await conGitHub.request(pedir("/auth/callback?code=abc&state=estado-de-prueba", conEstado()), {}, entorno(CONFIGURADO).env);
    expect(r.status).toBe(403);
    expect(await r.text()).toContain("no tiene acceso");
    expect(cookieDe(r, COOKIE_SESION)).toBeNull();
  });

  it("un regreso con el estado equivocado recibe 400 y ninguna sesión", async () => {
    const gh = github([{ email: "socio@ejemplo.test", verified: true }]);
    const r = await crearApp(gh).request(pedir("/auth/callback?code=abc&state=forjado", conEstado()), {}, entorno(CONFIGURADO).env);
    expect(r.status).toBe(400);
    expect(await r.text()).toContain("no se completó");
    expect(cookieDe(r, COOKIE_SESION)).toBeNull();
    expect(gh.llamadas).toEqual([]);
  });
});

describe("plataforma con sesión", () => {
  it("entrega la aplicación, también en sus rutas internas", async () => {
    const { env, pedidos } = entorno(CONFIGURADO);
    const sesion = await conSesion();
    for (const ruta of ["/", "/trend-radar", "/assets/index.js"]) {
      const r = await app.request(pedir(ruta, sesion), {}, env);
      expect(r.status).toBe(200);
      expect(r.headers.get("x-robots-tag")).toContain("noindex");
      expect(r.headers.get("x-frame-options")).toBe("DENY");
    }
    expect(pedidos).toEqual(["/", "/trend-radar", "/assets/index.js"]);
  });

  it("un correo que salió de la lista recibe 403 y pierde la sesión", async () => {
    const { env, pedidos } = entorno({ ...CONFIGURADO, ALLOWED_EMAILS: "socio@ejemplo.test" });
    const r = await app.request(pedir("/", await conSesion("otra.socia@ejemplo.test")), {}, env);
    expect(r.status).toBe(403);
    expect(cookieDe(r, COOKIE_SESION)).toBe("");
    expect(pedidos).toEqual([]);
  });

  it("/api/me devuelve el correo de la sesión", async () => {
    const r = await app.request(pedir("/api/me", await conSesion()), {}, entorno(CONFIGURADO).env);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ correo: "socio@ejemplo.test" });
    expect(r.headers.get("cache-control")).toBe("no-store");
  });

  it("/api/estado cuenta las tablas del esquema e informa la versión", async () => {
    const { env } = entorno({ ...CONFIGURADO, VERSION: "abc1234" });
    expect(await (await app.request(pedir("/api/estado", await conSesion()), {}, env)).json()).toEqual({ ok: true, version: "abc1234", tablas: 16 });
  });

  it("/api/estado avisa si la base no responde, sin detalles internos", async () => {
    const { env } = entorno(CONFIGURADO, new Error("D1_ERROR: detalle interno"));
    const r = await app.request(pedir("/api/estado", await conSesion()), {}, env);
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ ok: false, error: "La base de datos no respondió" });
  });

  it("una ruta de API que no existe responde 404 en JSON y no cae en la aplicación web", async () => {
    const { env, pedidos } = entorno(CONFIGURADO);
    expect((await app.request(pedir("/api/no-existe", await conSesion()), {}, env)).status).toBe(404);
    expect(pedidos).toEqual([]);
  });

  it("cerrar sesión retira la cookie y vuelve a la entrada", async () => {
    const { env } = entorno(CONFIGURADO);
    const r = await app.request(pedir("/auth/logout", await conSesion(), { metodo: "POST" }), {}, env);
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe("/");
    expect(cookieDe(r, COOKIE_SESION)).toBe("");
    // Cerrar sesión con un enlace (GET) no hace nada: así otro sitio no puede sacar a nadie con una imagen.
    expect((await app.request(pedir("/auth/logout", await conSesion()), {}, env)).status).toBe(404);
  });
});
