import { describe, expect, it } from "vitest";
import { leerConfiguracion, type Configuracion } from "./acceso";
import { completar, iniciar } from "./github";
import { atributosDe, BASE, CONFIGURADO, conEstado, cookieDe, COOKIE_ESTADO, entorno, github, pedir } from "./pruebas";

const configuracion = leerConfiguracion(entorno(CONFIGURADO).env) as Configuracion;
const VERIFICADO = [{ email: "socio@ejemplo.test", verified: true }];
const retorno = (consulta: string, cookies: Record<string, string> = conEstado()) => pedir(`/auth/callback?${consulta}`, cookies);

describe("ida a GitHub", () => {
  it("redirige con lo necesario y guarda el estado en una cookie de diez minutos", async () => {
    const respuesta = await iniciar(pedir("/auth/login"), configuracion);
    expect(respuesta.status).toBe(302);
    const destino = new URL(respuesta.headers.get("location") ?? "");
    expect(destino.origin + destino.pathname).toBe("https://github.com/login/oauth/authorize");
    expect(destino.searchParams.get("client_id")).toBe("cliente-de-prueba");
    expect(destino.searchParams.get("redirect_uri")).toBe(`${BASE}/auth/callback`);
    expect(destino.searchParams.get("scope")).toBe("user:email");
    expect(destino.searchParams.get("code_challenge_method")).toBe("S256");
    expect(destino.searchParams.get("code_challenge")).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(destino.searchParams.has("prompt")).toBe(false);

    const [estado, verificador] = (cookieDe(respuesta, COOKIE_ESTADO) ?? "").split(".");
    expect(destino.searchParams.get("state")).toBe(estado);
    expect(estado.length).toBeGreaterThanOrEqual(43);
    expect(verificador.length).toBeGreaterThanOrEqual(43);
    expect(atributosDe(respuesta, COOKIE_ESTADO)).toContain("HttpOnly; Secure; SameSite=Lax; Max-Age=600");
    // El secreto de la aplicación nunca viaja al navegador.
    expect(respuesta.headers.get("location")).not.toContain("secreto-de-prueba");
  });

  it("cada intento usa un estado distinto", async () => {
    const uno = await iniciar(pedir("/auth/login"), configuracion);
    const dos = await iniciar(pedir("/auth/login"), configuracion);
    expect(cookieDe(uno, COOKIE_ESTADO)).not.toBe(cookieDe(dos, COOKIE_ESTADO));
  });

  it("al reintentar con otra cuenta le pide a GitHub que pregunte cuál", async () => {
    const respuesta = await iniciar(pedir("/auth/login?otra=1"), configuracion);
    expect(new URL(respuesta.headers.get("location") ?? "").searchParams.get("prompt")).toBe("select_account");
  });
});

describe("regreso de GitHub", () => {
  it("entra quien tiene un correo verificado en la lista", async () => {
    const gh = github([{ email: "personal@correo-publico.test", verified: true }, { email: "Socio@Ejemplo.test", verified: true }]);
    expect(await completar(retorno("code=abc&state=estado-de-prueba"), configuracion, gh)).toEqual({ tipo: "entra", correo: "socio@ejemplo.test" });

    const [canje, correos] = gh.llamadas;
    expect(canje.cuerpo).toEqual({
      client_id: "cliente-de-prueba",
      client_secret: "secreto-de-prueba",
      code: "abc",
      redirect_uri: `${BASE}/auth/callback`,
      code_verifier: "verificador-de-prueba",
    });
    expect(correos.autorizacion).toBe("Bearer permiso-de-prueba");
  });

  it("un correo de la lista que GitHub no ha verificado no cuenta", async () => {
    const gh = github([{ email: "socio@ejemplo.test", verified: false }]);
    expect(await completar(retorno("code=abc&state=estado-de-prueba"), configuracion, gh)).toEqual({ tipo: "no_autorizado" });
  });

  it("una cuenta sin correos en la lista no entra", async () => {
    const gh = github([{ email: "extrano@correo-publico.test", verified: true }]);
    expect(await completar(retorno("code=abc&state=estado-de-prueba"), configuracion, gh)).toEqual({ tipo: "no_autorizado" });
  });

  it("sin la cookie de estado, o con un estado distinto, no se habla con GitHub", async () => {
    const gh = github(VERIFICADO);
    expect(await completar(retorno("code=abc&state=estado-de-prueba", {}), configuracion, gh)).toEqual({ tipo: "fallo", motivo: "estado" });
    expect(await completar(retorno("code=abc&state=otro-estado"), configuracion, gh)).toEqual({ tipo: "fallo", motivo: "estado" });
    expect(await completar(retorno("code=abc"), configuracion, gh)).toEqual({ tipo: "fallo", motivo: "estado" });
    expect(gh.llamadas).toEqual([]);
  });

  it("si la persona cancela en GitHub, no entra", async () => {
    const gh = github(VERIFICADO);
    expect(await completar(retorno("error=access_denied&state=estado-de-prueba"), configuracion, gh)).toEqual({ tipo: "fallo", motivo: "rechazado" });
    expect(gh.llamadas).toEqual([]);
  });

  it("si GitHub no canjea el código o no entrega los correos, no entra", async () => {
    expect(await completar(retorno("code=abc&state=estado-de-prueba"), configuracion, github(VERIFICADO, { canje: true }))).toEqual({ tipo: "fallo", motivo: "canje" });
    expect(await completar(retorno("code=abc&state=estado-de-prueba"), configuracion, github(VERIFICADO, { correos: true }))).toEqual({ tipo: "fallo", motivo: "correos" });
  });

  it("si GitHub no responde, no entra", async () => {
    const caido = { fetch: (async () => { throw new Error("sin red"); }) as typeof fetch };
    expect(await completar(retorno("code=abc&state=estado-de-prueba"), configuracion, caido)).toEqual({ tipo: "fallo", motivo: "canje" });
  });
});
