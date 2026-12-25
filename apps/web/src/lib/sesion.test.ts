import { describe, expect, it } from "vitest";
import { interpretarSesion } from "./sesion";

describe("sesión de la plataforma", () => {
  it("reconoce la respuesta de la API", () => {
    expect(interpretarSesion(true, "application/json; charset=UTF-8", { correo: "socio@ejemplo.test" })).toEqual({ estado: "abierta", correo: "socio@ejemplo.test" });
  });

  it("sin API (el servidor local devuelve la página) es una copia local", () => {
    expect(interpretarSesion(true, "text/html", null)).toEqual({ estado: "local" });
    expect(interpretarSesion(false, "application/json", { error: "Acceso sin configurar" })).toEqual({ estado: "local" });
    expect(interpretarSesion(true, "application/json", { correo: 7 })).toEqual({ estado: "local" });
    expect(interpretarSesion(true, null, undefined)).toEqual({ estado: "local" });
  });
});
