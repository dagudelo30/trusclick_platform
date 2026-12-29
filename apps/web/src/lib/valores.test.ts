import { describe, expect, it } from "vitest";
import { SUPUESTOS } from "./metodologia";
import { interpretarValores } from "./valores";

describe("valores guardados de la calculadora", () => {
  it("los valores del repositorio son un juego válido", () => {
    expect(interpretarValores(SUPUESTOS)).toEqual(SUPUESTOS);
  });

  it("acepta otros valores y descarta los campos que sobran", () => {
    const propios = { ...SUPUESTOS, flete: 24_000, efectividad: 0.7 };
    expect(interpretarValores({ ...propios, otro: 1 })).toEqual(propios);
  });

  it("si algo falta o no tiene sentido, no se usa", () => {
    for (const malo of [null, undefined, "x", {}, { ...SUPUESTOS, efectividad: 0 }, { ...SUPUESTOS, efectividad: 85 }, { ...SUPUESTOS, margen: "0.2" }, { ...SUPUESTOS, flete: -1 }, { ...SUPUESTOS, cpa: Number.NaN }]) {
      expect(interpretarValores(malo)).toBeNull();
    }
  });
});
