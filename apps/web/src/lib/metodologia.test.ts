// Los mismos casos dorados de pipelines/tests/test_metodologia.py: la web y Python deben dar lo mismo.
import { describe, expect, it } from "vitest";
import {
  ESTRATEGIAS, PESOS_POS, SUPUESTOS, cpaMaximo, dcs, decidir, evaluarEstrategia, lecturaDcs, pos, precioSugerido,
  probabilidadRentable, roasEquilibrio,
} from "./metodologia";

describe("calculadora", () => {
  it("reproduce el ejemplo de la metodología", () => {
    const sinComision = { ...SUPUESTOS, comision: 0 };
    expect(cpaMaximo(90_000, 30_000, { ...sinComision, d: 0.8 })).toBeCloseTo(25_500, 6);
    expect(cpaMaximo(90_000, 30_000, { ...sinComision, d: 0.65 })).toBeCloseTo(15_937.5, 6);
  });

  it("reproduce la tabla del multiplicador", () => {
    const casos: [number, number, number[]][] = [
      [30_000, 90_000, [14_943, 21_165, 27_387]],
      [45_000, 119_900, [22_845, 30_283, 37_720]],
      [52_000, 120_000, [19_032, 25_883, 32_734]], // 25.882,5 exactos
      [116_000, 200_000, [26_988, 35_063, 43_138]], // 35.062,5 exactos
    ];
    for (const [costo, precio, esperado] of casos) {
      expect([0.65, 0.75, 0.85].map((d) => Math.round(cpaMaximo(precio, costo, { ...SUPUESTOS, d })))).toEqual(esperado);
    }
  });

  it("calcula el precio sugerido y el ROAS de equilibrio", () => {
    expect(Math.round(precioSugerido(52_000, 20_000, 1.5) / 100) * 100).toBe(126_600);
    expect(Math.round(precioSugerido(116_000, 20_000, 1.5) / 100) * 100).toBe(191_900);
    expect(roasEquilibrio(90_000, 30_000)).toBeCloseTo(4.25, 2);
    expect(roasEquilibrio(40_000, 39_000)).toBeNull();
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
