import { describe, expect, it } from "vitest";
import { avisosDe, envioPromedio, type EnvioACiudad, type Verificacion } from "./dropi";

const envio = (minimo: number | null): EnvioACiudad => ({ ciudad: "x", minimo, maximo: minimo, transportadora: "x", cotizan: 1, motivo: null });
const v = (cambio: Partial<Verificacion> = {}): Verificacion => ({ producto: "1", encontrado: true, nombre: "x", costo: 16_000, sugerido: null, stock: 500, variantes: 0, agotadas: 0, precio: 75_900, envios: [envio(13_000), envio(17_000)], fecha: "", ...cambio });

describe("lo que dijo Dropi", () => {
  it("promedia el envío sin contar como cero la ciudad que no cotizó", () => {
    expect(envioPromedio([envio(13_000), envio(null), envio(17_000)])).toBe(15_000);
    expect(envioPromedio([envio(null)])).toBeNull();
  });
  it("avisa solo lo que cambia la decisión", () => {
    expect(avisosDe(v(), 16_000, 20_000)).toEqual([]);
    expect(avisosDe(v({ stock: 0, costo: 18_000 }), 16_000, 14_000)).toEqual(["agotado", "subio", "envio_caro"]);
    expect(avisosDe(v({ stock: 40, costo: 15_000, envios: [] }), 16_000, 20_000)).toEqual(["poco_stock", "bajo", "sin_envio"]);
    expect(avisosDe(v({ stock: null, costo: null }), 16_000, 20_000)).toEqual([]); // un dato que falta no es un aviso
    expect(avisosDe(v({ encontrado: false }), 16_000, 20_000)).toEqual(["no_esta"]);
  });
});
