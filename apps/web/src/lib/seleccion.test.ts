import { describe, expect, it } from "vitest";
import { SUPUESTOS } from "./metodologia";
import { escoger, filtrar, sigueVendiendo, type Candidato } from "./seleccion";

// Productos inventados, con la forma que entrega DropKiller.
const crudo = (cambios: Record<string, unknown> = {}) => ({
  id: "uuid-1", externalId: "1001", name: "Organizador giratorio", salePrice: 60_000, suggestedPrice: 120_000, stock: 900, soldUnitsLast7Days: 150, soldUnitsLast30Days: 500, salesDays30d: 25,
  suspectedSalesAdjustment: false, salesConfidence: "high", stockStatus: "ok", categorySlug: "hogar-deco", providerName: "Proveedor", providerVerified: true, familyId: 7, primaryImageUrl: "https://ejemplo.test/a.webp", createdAt: "2026-11-02T10:00:00Z", ...cambios,
});
const motivo = (cambios: Record<string, unknown>) => {
  const r = filtrar(crudo(cambios));
  return typeof r === "string" ? r : "pasa";
};
let n = 0;
const candidato = (cambios: Partial<Candidato> = {}): Candidato => {
  n++;
  return { ...(filtrar(crudo()) as Candidato), id: String(n), nombre: `producto ${n}`, familia: n, categoria: `cat-${n}`, ...cambios };
};

describe("filtros de la captura", () => {
  it("deja pasar un producto normal, solo con los campos que se guardan", () => {
    expect(filtrar(crudo())).toEqual({
      id: "1001", uuid: "uuid-1", nombre: "Organizador giratorio", categoria: "hogar-deco", proveedor: "Proveedor", verificado: 1, familia: 7, imagen: "https://ejemplo.test/a.webp", creado: "2026-11-02",
      costo: 60_000, sugerido: 120_000, stock: 900, ventas_7d: 150, ventas_30d: 500, dias_venta: 25,
    });
  });

  it("dice por qué sale cada uno", () => {
    const casos: [Record<string, unknown>, string][] = [
      [{ categorySlug: "moda-ropa" }, "categoria"], [{ name: "JBL Go 4 original" }, "marca_o_replica"], [{ name: "Combazo charge 6 + go 4" }, "marca_o_replica"],
      [{ name: "Black seed oil 60 softgel" }, "salud_o_riesgo"], [{ name: "Ácido hialurónico" }, "salud_o_riesgo"], [{ name: "Fórmula 15 en 1", categorySlug: "salud-bienestar" }, "salud"],
      [{ name: "Faja reductora" }, "lleva_tallas"], [{ name: "Armario de tela" }, "voluminoso"], [{ name: "Galón de cera" }, "liquido_pesado"], [{ name: "Guirnalda navideña" }, "temporada_pasada"], [{ name: "jj" }, "nombre_vago"],
      [{ suspectedSalesAdjustment: true }, "ventas_dudosas"], [{ salesConfidence: "low" }, "ventas_dudosas"], [{ salesDays30d: 6 }, "pocos_dias"],
      [{ stock: 299 }, "sin_stock"], [{ stockStatus: "low" }, "sin_stock"], [{ suggestedPrice: 1 }, "sin_precio"], [{ suggestedPrice: 65_000 }, "sin_precio"],
    ];
    for (const [cambios, esperado] of casos) expect(motivo(cambios), JSON.stringify(cambios)).toBe(esperado);
  });

  it("no confunde una palabra con parte de otra", () => {
    for (const name of ["Ventilador ciclónico", "Protector de colchón", "Almohada capitoneada", "Tubo para colgar ropa", "Cargador de batería para carro", "Reloj de pared avanzado"]) expect(motivo({ name }), name).toBe("pasa");
    expect(motivo({ name: "Almohada cervical ortopédica", categorySlug: "salud-bienestar" })).toBe("pasa");
  });

  it("un dato faltante no se toma como cero", () => {
    for (const campo of ["stock", "suggestedPrice", "soldUnitsLast7Days", "salesDays30d", "salePrice", "externalId"]) {
      expect(motivo({ [campo]: undefined }), campo).toBe("datos_incompletos");
      expect(motivo({ [campo]: null }), campo).toBe("datos_incompletos");
    }
  });

  it("solo guarda fotos con https", () => expect(filtrar(crudo({ primaryImageUrl: "javascript:alert(1)" }))).toMatchObject({ imagen: null }));
});

describe("los cinco del día", () => {
  it("usa la calculadora: costo de 60.000, precio de 130.990 y 26.711 de utilidad", () => {
    const [p] = escoger([candidato()], SUPUESTOS).top;
    expect(p.precio).toBe(130_990);
    expect(Math.round(p.utilidad)).toBe(26_711);
    expect(Math.round(p.cpaMax)).toBe(36_368);
    expect(p.puntaje).toBeCloseTo(p.utilidad * sigueVendiendo(150, 25), 6);
  });

  it("más ventas y más días con venta suben la probabilidad", () => {
    expect(sigueVendiendo(0, 0)).toBeCloseTo(0.0035, 4);
    expect(sigueVendiendo(150, 25)).toBeCloseTo(0.7514, 4);
    expect(sigueVendiendo(300, 25)).toBeGreaterThan(sigueVendiendo(150, 25));
    expect(sigueVendiendo(150, 28)).toBeGreaterThan(sigueVendiendo(150, 25));
  });

  it("deja por fuera lo que habría que vender muy por encima de lo que sugiere el proveedor", () => {
    const s = escoger([candidato({ sugerido: 80_000 }), candidato({ sugerido: 82_000 })], SUPUESTOS); // 1,64 y 1,60 veces
    expect([s.top.length, s.caros]).toEqual([1, 1]);
  });

  it("no repite el mismo producto con otro proveedor, y se queda con el que más deja", () => {
    const caro = candidato({ familia: 1, costo: 70_000, sugerido: 150_000 });
    const s = escoger([candidato({ familia: 1 }), caro, candidato({ familia: null, nombre: caro.nombre.toUpperCase() })], SUPUESTOS);
    expect(s.top.map((p) => p.id)).toEqual([caro.id]);
    expect(s.repetidos).toBe(2);
  });

  it("cinco como máximo, dos por categoría, y el resto queda en los que siguen", () => {
    const hogar = Array.from({ length: 6 }, () => candidato({ categoria: "hogar-deco", costo: 90_000, sugerido: 200_000 }));
    const otros = Array.from({ length: 4 }, () => candidato());
    const s = escoger([...otros, ...hogar], SUPUESTOS);
    expect(s.top).toHaveLength(5);
    expect(s.top.filter((p) => p.categoria === "hogar-deco")).toHaveLength(2);
    expect(s.siguientes).toHaveLength(5);
    expect(new Set([...s.top, ...s.siguientes].map((p) => p.id)).size).toBe(10);
  });

  it("reparte los cupos por precio para que lo caro no llene la lista", () => {
    const caros = Array.from({ length: 6 }, () => candidato({ costo: 250_000, sugerido: 400_000 }));
    const medios = Array.from({ length: 4 }, () => candidato({ costo: 70_000, sugerido: 150_000, ventas_7d: 300 }));
    const bajos = Array.from({ length: 4 }, () => candidato({ costo: 25_000, sugerido: 80_000, ventas_7d: 600 }));
    expect(escoger([...caros, ...medios, ...bajos], SUPUESTOS).top.map((p) => p.rango)).toEqual(["precio bajo", "precio bajo", "precio medio", "precio medio", "precio alto"]);
    // Si no hay de un rango, los cupos no se pierden.
    expect(escoger(caros, SUPUESTOS).top).toHaveLength(5);
  });

  it("si cambian los valores de la calculadora, cambia la lista", () => {
    const p = candidato({ sugerido: 90_000 });
    expect(escoger([p], SUPUESTOS).top).toHaveLength(1);
    expect(escoger([p], { ...SUPUESTOS, cpa: 40_000 }).top).toHaveLength(0);
  });

  it("sin candidatos no falla", () => expect(escoger([], SUPUESTOS)).toEqual({ top: [], siguientes: [], elegibles: 0, caros: 0, repetidos: 0 }));
});
