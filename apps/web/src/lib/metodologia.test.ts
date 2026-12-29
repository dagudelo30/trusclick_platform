// Los mismos casos dorados de pipelines/tests/test_metodologia.py: la web y Python deben dar lo mismo.
import { describe, expect, it } from "vitest";
import {
  ESTRATEGIAS, PESOS_POS, SUPUESTOS, costosTotales, cpaCosteado, cpaMaximo, dcs, decidir, evaluarEstrategia, fleteConDevoluciones,
  lecturaDcs, margenDe, pos, precioComercial, precioComparacion, precioSugerido, probabilidadRentable, roasEquilibrio, utilidad,
} from "./metodologia";

describe("calculadora", () => {
  it("reproduce la hoja de Andrés, columna por columna", () => {
    expect(fleteConDevoluciones()).toBeCloseTo(23_529.41, 2);
    expect(cpaCosteado()).toBeCloseTo(18_750, 6);
    expect(costosTotales(60_000)).toBeCloseTo(104_279.41, 2);
    expect(precioSugerido(60_000)).toBeCloseTo(130_349.26, 2);
    expect(precioComparacion(precioSugerido(60_000))).toBeCloseTo(175_971.51, 2);
    expect(precioSugerido(170_000, { ...SUPUESTOS, flete: 26_000, fulfillment: 0, cancelaciones: 0.25 })).toBeCloseTo(275_735.29, 2);
  });

  it.each([[130_990, 26_711, 0.2039, 36_368], [109_990, 5_711, 0.0519, 19_568], [99_990, -4_289, -0.0429, 11_568]])(
    "a %i cambian la utilidad, el margen y el CPA máximo", (precio, esperada, margen, maximo) => {
      expect(Math.round(utilidad(precio, 60_000))).toBe(esperada);
      expect(margenDe(precio, 60_000)).toBeCloseTo(margen, 4);
      expect(Math.round(cpaMaximo(precio, 60_000))).toBe(maximo);
    });

  it("en el precio sugerido queda el margen, y en el CPA máximo la utilidad es cero", () => {
    for (const costo of [12_000, 52_000, 116_000]) {
      const precio = precioSugerido(costo);
      expect(margenDe(precio, costo)).toBeCloseTo(0.2, 10);
      expect(utilidad(precio, costo, { ...SUPUESTOS, cpa: cpaMaximo(precio, costo) })).toBeCloseTo(0, 6);
    }
  });

  it("de ella salen los umbrales de las reglas 7 y 8", () => {
    expect(Math.round(precioSugerido(52_000))).toBe(120_349);
    expect(Math.round(precioSugerido(116_000))).toBe(200_349);
  });

  it("un paquete paga un solo flete y una sola pauta", () => {
    expect([1, 2, 3].map((u) => Math.round(precioSugerido(60_000, SUPUESTOS, u)))).toEqual([130_349, 205_349, 280_349]);
  });

  it("precio comercial y ROAS de equilibrio", () => {
    expect([130_349, 130_990, 130_991].map((p) => precioComercial(p))).toEqual([130_990, 130_990, 131_990]);
    expect(roasEquilibrio(130_990, 60_000)).toBeCloseTo(3.6, 2);
    expect(roasEquilibrio(80_000, 60_000)).toBeNull();
  });
});

describe("matar, seguir o escalar", () => {
  it.each([[3, 1, 6], [5, 2, 8], [10, 6, 14]])("con %i veces el CPA máximo", (veces, matarHasta, escalarDesde) => {
    const cpaMax = 25_000;
    const decisiones = Array.from({ length: 30 }, (_, pedidos) => decidir(pedidos, veces * cpaMax, cpaMax));
    expect(decisiones.lastIndexOf("matar")).toBe(matarHasta);
    expect(decisiones.indexOf("escalar")).toBe(escalarDesde);
    expect(new Set(decisiones.slice(matarHasta + 1, escalarDesde))).toEqual(new Set(["seguir"]));
  });

  it("sin datos devuelve solo la previa", () => {
    expect(probabilidadRentable(0, 0, 25_000)).toBeCloseTo(0.3679, 4);
    expect(probabilidadRentable(5, 100_000, 0)).toBe(0);
  });
});

describe("POS y DCS", () => {
  const todas = (v: number | null) => Object.fromEntries(Object.keys(PESOS_POS).map((d) => [d, v]));

  it("con todas las dimensiones es la suma ponderada", () => {
    const r = pos(todas(80));
    expect(r.pos).toBe(80);
    expect(r.cobertura).toBe(1);
  });

  it("se contrae hacia 50 cuando faltan dimensiones", () => {
    const r = pos({ ...todas(null), traccion: 100, rentabilidad: 100 });
    expect(r.cobertura).toBeCloseTo(0.32, 6);
    expect(r.pos).toBe(66);
    expect(pos(todas(null)).pos).toBe(50);
  });

  it("las penalizaciones tienen tope", () => {
    expect(pos(todas(80), [0.15, 0.1, 0.1]).pos).toBe(56);
  });

  it("calcula y lee el DCS", () => {
    expect(dcs({ cobertura: 1, diasHistoria: 30, frescura: 100, familias: 4, calidad: 100 })).toBe(100);
    const reciente = dcs({ cobertura: 0.4, diasHistoria: 3, frescura: 100, familias: 1, calidad: 70 });
    expect(reciente).toBe(44.5);
    expect(lecturaDcs(reciente)).toBe("parcial");
    expect(lecturaDcs(70)).toBe("solida");
    expect(lecturaDcs(39.9)).toBe("insuficiente");
  });
});

describe("estrategias", () => {
  it("un concepto puede calificar en varias, y un faltante no es un cero", () => {
    const concepto = {
      ventas_7d: 45, stock: 350, edad_dias: 6, dias_con_venta_7d: 6, anunciantes_co: 2, pais: "CO",
      proveedores_dropi: 1, precio_sugerido: 131_000, costo: 55_000, categoria: "hogar",
    };
    const resultados = ESTRATEGIAS.map((e) => evaluarEstrategia(e, concepto));
    expect(resultados.filter((r) => r.estado === "califica").map((r) => r.id)).toEqual([6, 7, 10]);
    expect(resultados[1].estado).toBe("sin_datos"); // la 2 necesita anuncios capturados
    expect(resultados[0].estado).toBe("no_califica");
  });
});
