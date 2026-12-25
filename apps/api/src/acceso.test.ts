import { describe, expect, it } from "vitest";
import { cookie, decidirAcceso, leerConfiguracion, leerCookie, leerCorreos } from "./acceso";
import { CONFIGURADO, conSesion, COOKIE_SESION, entorno, pedir, SECRETO } from "./pruebas";

const decidir = (extra: Parameters<typeof entorno>[0], cookies: Record<string, string> = {}, base?: string) =>
  decidirAcceso(pedir("/", cookies, { base }), entorno(extra).env);

describe("configuración del acceso", () => {
  it("lee los correos sin importar mayúsculas ni separadores, y descarta lo que no es un correo", () => {
    expect([...leerCorreos("Uno@Ejemplo.test; dos@ejemplo.test\n tres@ejemplo.test,basura, @ejemplo.test")]).toEqual(["uno@ejemplo.test", "dos@ejemplo.test", "tres@ejemplo.test"]);
    expect(leerCorreos(undefined).size).toBe(0);
  });

  it("dice qué falta", () => {
    expect(leerConfiguracion(entorno().env)).toEqual({ faltan: ["OAUTH_CLIENT_ID", "OAUTH_CLIENT_SECRET", "SESSION_SECRET", "ALLOWED_EMAILS"] });
    expect(leerConfiguracion(entorno({ ...CONFIGURADO, ALLOWED_EMAILS: "  " }).env)).toEqual({ faltan: ["ALLOWED_EMAILS"] });
    expect(leerConfiguracion(entorno({ ...CONFIGURADO, OAUTH_CLIENT_SECRET: undefined }).env)).toEqual({ faltan: ["OAUTH_CLIENT_SECRET"] });
  });

  it("no acepta una llave de sesiones corta", () => {
    expect(leerConfiguracion(entorno({ ...CONFIGURADO, SESSION_SECRET: "corta" }).env)).toEqual({ faltan: ["SESSION_SECRET"] });
  });

  it("lee una cookie entre varias", () => {
    const request = pedir("/", { otra: "1", [COOKIE_SESION]: "abc.def", tercera: "x=y" });
    expect(leerCookie(request, COOKIE_SESION)).toBe("abc.def");
    expect(leerCookie(request, "tercera")).toBe("x=y");
    expect(leerCookie(request, "ausente")).toBeNull();
  });

  it("las cookies solo viajan por HTTPS, no las lee la página y no salen a otros sitios", () => {
    expect(cookie(COOKIE_SESION, "valor", 60)).toBe("__Host-sesion=valor; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=60");
  });
});

describe("cerrada por defecto", () => {
  it("sin configuración no entra nadie, ni siquiera con una sesión bien firmada", async () => {
    const sesion = await conSesion();
    expect((await decidir({}, sesion)).estado).toBe("sin_configurar");
    expect((await decidir({ ...CONFIGURADO, OAUTH_CLIENT_ID: "" }, sesion)).estado).toBe("sin_configurar");
  });

  it("configurada, sin sesión no entra", async () => {
    expect(await decidir(CONFIGURADO)).toEqual({ estado: "sin_sesion" });
  });
});

describe("sesión de la plataforma", () => {
  it("entra un correo autorizado, sin importar mayúsculas", async () => {
    expect(await decidir(CONFIGURADO, await conSesion())).toEqual({ estado: "permitido", correo: "socio@ejemplo.test" });
    expect(await decidir(CONFIGURADO, await conSesion("OTRA.socia@Ejemplo.test"))).toEqual({ estado: "permitido", correo: "otra.socia@ejemplo.test" });
  });

  it("un correo que salió de la lista deja de entrar aunque su sesión siga vigente", async () => {
    const sesion = await conSesion("otra.socia@ejemplo.test");
    expect(await decidir({ ...CONFIGURADO, ALLOWED_EMAILS: "socio@ejemplo.test" }, sesion)).toEqual({ estado: "no_autorizado" });
  });

  it("rechaza una sesión vencida", async () => {
    expect((await decidir(CONFIGURADO, await conSesion("socio@ejemplo.test", undefined, -30))).estado).toBe("sesion_invalida");
  });

  it("rechaza una sesión firmada con otra llave", async () => {
    const otraLlave = new TextEncoder().encode("otra-llave-distinta-con-mas-de-treinta-y-dos-caracteres");
    expect((await decidir(CONFIGURADO, await conSesion("socio@ejemplo.test", otraLlave))).estado).toBe("sesion_invalida");
  });

  it("al cambiar la llave del Worker, las sesiones anteriores dejan de servir", async () => {
    const sesion = await conSesion();
    expect((await decidir({ ...CONFIGURADO, SESSION_SECRET: `${SECRETO}-renovada` }, sesion)).estado).toBe("sesion_invalida");
  });

  it("rechaza una sesión alterada y texto que no es una sesión", async () => {
    const [cabecera, , firma] = (await conSesion())[COOKIE_SESION].split(".");
    const cuerpoFalso = btoa(JSON.stringify({ email: "socio@ejemplo.test", iss: "trusclick", aud: "plataforma", exp: 9999999999 })).replace(/=+$/, "");
    expect((await decidir(CONFIGURADO, { [COOKIE_SESION]: `${cabecera}.${cuerpoFalso}.${firma}` })).estado).toBe("sesion_invalida");
    expect((await decidir(CONFIGURADO, { [COOKIE_SESION]: "no-soy-una-sesion" })).estado).toBe("sesion_invalida");
  });

  it("no acepta una sesión «sin firma»", async () => {
    const sinFirma = `${btoa(JSON.stringify({ alg: "none" }))}.${btoa(JSON.stringify({ email: "socio@ejemplo.test", iss: "trusclick", aud: "plataforma", exp: 9999999999 }))}.`.replace(/=/g, "");
    expect((await decidir(CONFIGURADO, { [COOKIE_SESION]: sinFirma })).estado).toBe("sesion_invalida");
  });
});

describe("sesión simulada para trabajar en el computador", () => {
  it("funciona en localhost", async () => {
    expect(await decidir({ DEV_EMAIL: "Yo@Ejemplo.test" }, {}, "http://localhost:8787")).toEqual({ estado: "permitido", correo: "yo@ejemplo.test" });
    expect((await decidir({ DEV_EMAIL: "yo@ejemplo.test" }, {}, "http://127.0.0.1:8787")).estado).toBe("permitido");
  });

  it("se ignora en cualquier otra dirección, aunque la variable exista", async () => {
    expect((await decidir({ DEV_EMAIL: "yo@ejemplo.test" })).estado).toBe("sin_configurar");
    expect(await decidir({ ...CONFIGURADO, DEV_EMAIL: "yo@ejemplo.test" })).toEqual({ estado: "sin_sesion" });
    expect((await decidir({ DEV_EMAIL: "yo@ejemplo.test" }, {}, "https://localhost.atacante.net")).estado).toBe("sin_configurar");
  });
});
