import { beforeAll, describe, expect, it } from "vitest";
import { decidirAcceso, direccionDeSalida, leerConfiguracion, leerCorreos, normalizarDominio } from "./acceso";
import { AUD, CONFIGURADO, crearEmisor, DOMINIO, entorno, pedir, type Emisor } from "./pruebas";

let emisor: Emisor;
beforeAll(async () => {
  emisor = await crearEmisor();
});

const decidir = (extra: Parameters<typeof entorno>[0], ruta = "/", sesion?: string, base?: string) =>
  decidirAcceso(pedir(ruta, sesion, base), entorno(extra).env, { llaves: emisor.llaves });

describe("configuración del acceso", () => {
  it("acepta el dominio del equipo con o sin https y sin barra final", () => {
    expect(normalizarDominio("trusclick-pruebas.cloudflareaccess.com")).toBe(DOMINIO);
    expect(normalizarDominio(`${DOMINIO}/`)).toBe(DOMINIO);
    expect(normalizarDominio(`  ${DOMINIO}  `)).toBe(DOMINIO);
  });

  it("rechaza dominios que no son de Cloudflare Access", () => {
    for (const malo of ["", undefined, "https://ejemplo.com", "http://trusclick.cloudflareaccess.com", "https://cloudflareaccess.com.atacante.net", "https://x.cloudflareaccess.com/otra", "no es una url"]) {
      expect(normalizarDominio(malo)).toBeNull();
    }
  });

  it("lee los correos sin importar mayúsculas ni separadores, y descarta lo que no es un correo", () => {
    expect([...leerCorreos("Uno@Ejemplo.test; dos@ejemplo.test\n tres@ejemplo.test,basura, @ejemplo.test")]).toEqual(["uno@ejemplo.test", "dos@ejemplo.test", "tres@ejemplo.test"]);
    expect(leerCorreos(undefined).size).toBe(0);
  });

  it("la dirección para cerrar sesión es la del equipo, y no existe sin configuración", () => {
    expect(direccionDeSalida(entorno(CONFIGURADO).env)).toBe(`${DOMINIO}/cdn-cgi/access/logout`);
    expect(direccionDeSalida(entorno().env)).toBeNull();
    expect(direccionDeSalida(entorno({ TEAM_DOMAIN: "https://ejemplo.com" }).env)).toBeNull();
  });

  it("dice qué falta", () => {
    expect(leerConfiguracion(entorno().env)).toEqual({ faltan: ["TEAM_DOMAIN", "POLICY_AUD", "ALLOWED_EMAILS"] });
    expect(leerConfiguracion(entorno({ ...CONFIGURADO, ALLOWED_EMAILS: "  " }).env)).toEqual({ faltan: ["ALLOWED_EMAILS"] });
    expect(leerConfiguracion(entorno({ ...CONFIGURADO, TEAM_DOMAIN: "https://ejemplo.com" }).env)).toEqual({ faltan: ["TEAM_DOMAIN"] });
  });
});

describe("cerrada por defecto", () => {
  it("sin configuración no entra nadie, ni siquiera con una sesión bien firmada", async () => {
    const sesion = await emisor.sesion();
    expect((await decidir({}, "/", sesion)).estado).toBe("sin_configurar");
    expect((await decidir({ TEAM_DOMAIN: DOMINIO, POLICY_AUD: AUD }, "/", sesion)).estado).toBe("sin_configurar");
  });

  it("configurada, sin sesión no entra", async () => {
    expect(await decidir(CONFIGURADO)).toEqual({ estado: "sin_sesion" });
  });
});

describe("sesión de Access", () => {
  it("entra un correo autorizado, sin importar mayúsculas", async () => {
    expect(await decidir(CONFIGURADO, "/", await emisor.sesion())).toEqual({ estado: "permitido", correo: "socio@ejemplo.test" });
    expect(await decidir(CONFIGURADO, "/api/me", await emisor.sesion({ correo: "OTRA.socia@Ejemplo.test" }))).toEqual({
      estado: "permitido",
      correo: "otra.socia@ejemplo.test",
    });
  });

  it("una sesión válida de un correo que no está en la lista no entra", async () => {
    expect(await decidir(CONFIGURADO, "/", await emisor.sesion({ correo: "extrano@correo-publico.test" }))).toEqual({ estado: "no_autorizado" });
  });

  it("una sesión sin correo (por ejemplo, de un servicio) no entra", async () => {
    expect(await decidir(CONFIGURADO, "/", await emisor.sesion({ correo: null }))).toEqual({ estado: "no_autorizado" });
  });

  it("rechaza una sesión emitida para otra aplicación", async () => {
    expect((await decidir(CONFIGURADO, "/", await emisor.sesion({ aud: "otra-aplicacion" }))).estado).toBe("sesion_invalida");
  });

  it("rechaza una sesión de otro equipo de Zero Trust", async () => {
    expect((await decidir(CONFIGURADO, "/", await emisor.sesion({ emisor: "https://otro.cloudflareaccess.com" }))).estado).toBe("sesion_invalida");
  });

  it("rechaza una sesión vencida", async () => {
    expect((await decidir(CONFIGURADO, "/", await emisor.sesion({ venceEn: -30 }))).estado).toBe("sesion_invalida");
  });

  it("rechaza una sesión firmada con otra llave", async () => {
    const impostor = await crearEmisor();
    expect((await decidir(CONFIGURADO, "/", await impostor.sesion())).estado).toBe("sesion_invalida");
  });

  it("rechaza texto que no es una sesión", async () => {
    expect((await decidir(CONFIGURADO, "/", "no-soy-un-token")).estado).toBe("sesion_invalida");
  });
});

describe("sesión simulada para trabajar en el computador", () => {
  it("funciona en localhost", async () => {
    expect(await decidir({ DEV_EMAIL: "Yo@Ejemplo.test" }, "/", undefined, "http://localhost:8787")).toEqual({ estado: "permitido", correo: "yo@ejemplo.test" });
    expect((await decidir({ DEV_EMAIL: "yo@ejemplo.test" }, "/", undefined, "http://127.0.0.1:8787")).estado).toBe("permitido");
  });

  it("se ignora en cualquier otra dirección, aunque la variable exista", async () => {
    expect((await decidir({ DEV_EMAIL: "yo@ejemplo.test" })).estado).toBe("sin_configurar");
    expect(await decidir({ ...CONFIGURADO, DEV_EMAIL: "yo@ejemplo.test" })).toEqual({ estado: "sin_sesion" });
    expect((await decidir({ DEV_EMAIL: "yo@ejemplo.test" }, "/", undefined, "https://localhost.atacante.net")).estado).toBe("sin_configurar");
  });
});
