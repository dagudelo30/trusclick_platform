import { describe, expect, it } from "vitest";
import fuente from "../../../api/src/oauth.ts?raw";
import { destinoSeguro, fechaCorta, interpretarConexion, mensajeDe } from "./conexion";

describe("conexión con DropKiller", () => {
  it("cada código de la API tiene su explicación", () => {
    const codigos = [...(/export type Codigo =([\s\S]*?);/.exec(fuente)?.[1] ?? "").matchAll(/"([a-z_]+)"/g)].map((m) => m[1]);
    expect(codigos.length).toBeGreaterThan(10);
    for (const codigo of codigos) expect(mensajeDe(codigo), codigo).not.toContain("no se sabe qué");
    expect(mensajeDe("sin_respuesta", "Dropi")).toContain("Dropi no respondió");
    expect(mensajeDe("cancelada")).not.toContain("{");
    expect(mensajeDe("inventado")).toContain("no se sabe qué");
  });

  it("solo acepta un estado conocido", () => {
    expect(interpretarConexion({ estado: "conectada", revisiones: [] })).not.toBeNull();
    for (const malo of [null, {}, { estado: "otra", revisiones: [] }, { estado: "conectada" }]) expect(interpretarConexion(malo)).toBeNull();
  });

  it("solo sale hacia direcciones seguras", () => {
    expect(destinoSeguro("https://clerk.ejemplo.test/oauth")).not.toBeNull();
    for (const malo of ["javascript:alert(1)", "http://otro.test", "//otro.test", "", null]) expect(destinoSeguro(malo)).toBeNull();
  });

  it("muestra la hora de Colombia", () => {
    expect(fechaCorta("2026-12-30T10:10:00Z")).toContain("5:10");
    expect(fechaCorta(null)).toBe("nunca");
  });
});
