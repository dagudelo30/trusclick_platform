import { describe, expect, it } from "vitest";
import { interpretarSesion } from "./sesion";

describe("sesión de la plataforma", () => {
  it("reconoce la respuesta de la API", () => {
    const salir = "https://equipo-de-prueba.cloudflareaccess.com/cdn-cgi/access/logout";
    expect(interpretarSesion(true, "application/json; charset=UTF-8", { correo: "socio@ejemplo.test", salir })).toEqual({ estado: "abierta", correo: "socio@ejemplo.test", salir });
  });

  it("no acepta como salida una dirección que no sea de Cloudflare Access", () => {
    for (const salir of ["https://atacante.test/salir", "javascript:alert(1)", "https://x.cloudflareaccess.com.atacante.test/cdn-cgi/access/logout", 7, undefined]) {
      expect(interpretarSesion(true, "application/json", { correo: "socio@ejemplo.test", salir })).toEqual({ estado: "abierta", correo: "socio@ejemplo.test", salir: null });
    }
  });

  it("sin API (el servidor local devuelve la página) es una copia local", () => {
    expect(interpretarSesion(true, "text/html", null)).toEqual({ estado: "local" });
    expect(interpretarSesion(false, "application/json", { error: "Acceso sin configurar" })).toEqual({ estado: "local" });
    expect(interpretarSesion(true, "application/json", { correo: 7 })).toEqual({ estado: "local" });
    expect(interpretarSesion(true, null, undefined)).toEqual({ estado: "local" });
  });
});
