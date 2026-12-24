import { describe, expect, it } from "vitest";
import { marcasRedondas } from "./charts";

describe("marcas del eje", () => {
  it("usa números redondos y cubre todo el rango", () => {
    expect(marcasRedondas(0, 94)).toEqual([0, 50, 100]);
    expect(marcasRedondas(3197, 4783)).toEqual([3000, 4000, 5000]);
    expect(marcasRedondas(12, 29)).toEqual([10, 20, 30]);
  });

  it("no falla con una serie plana", () => {
    const marcas = marcasRedondas(40, 40);
    expect(marcas[0]).toBeLessThanOrEqual(40);
    expect(marcas[marcas.length - 1]).toBeGreaterThanOrEqual(40);
    expect(marcas[0]).toBeLessThan(marcas[marcas.length - 1]);
  });
});
