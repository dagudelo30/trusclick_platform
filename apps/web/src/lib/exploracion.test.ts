import { describe, expect, it } from "vitest";
import { cruzar, mezclar, paisesDe, type Explorado } from "./exploracion";
import { avisoDe } from "./seleccion";

let n = 0;
const p = (pais: string, nombre: string, familia: number | null, ventas_7d: number | null = 10): Explorado =>
  ({ puesto: 1, pais, id: "1", uuid: `u${++n}`, nombre, categoria: null, proveedor: null, familia, imagen: null, url: null, creado: null, precio: 1, ventas_7d, ventas_30d: null, dudosas: 0 });

describe("qué se mueve", () => {
  it("dice en qué otros países se mueve, sin confundir productos por tener el mismo número en Dropi", () => {
    const [ec, cl, otro] = cruzar([p("EC", "Lámpara proyector", 5), p("CL", "Proyector lámpara estrellas", 5), p("MX", "Shampoo", 5)], []);
    expect([ec.tambienEn, cl.tambienEn, otro.tambienEn]).toEqual([["CL"], ["EC"], []]);
  });

  it("dice si ya se vende en Colombia, y no lo repite como otro país", () => {
    const co = { id: "9", nombre: "Lampara proyector", familia: 5, costo: 40_000, ventas_7d: 120 };
    const [ec] = cruzar([p("EC", "Lámpara proyector", 5), p("CO", "Lámpara proyector", 5)], [co]);
    expect(ec).toMatchObject({ tambienEn: [], enColombia: { ventas_7d: 120 } });
  });

  it("los países se turnan por puesto y no se pierde ninguno, tampoco los que no tienen dato", () => {
    const lista = mezclar(cruzar([p("US", "a", null, 60_000), p("US", "b", null, 50_000), p("EC", "c", null, 30), p("CO", "d", null, 20), p("CO", "e", null, null)], []));
    expect(lista.map((x) => x.nombre)).toEqual(["d", "c", "a", "e", "b"]);
  });

  it("Estados Unidos solo está en los más vendidos", () => {
    expect(paisesDe("nuevos").map((x) => x.codigo)).toEqual(["CO", "EC", "CL", "MX", "GT"]);
    expect(paisesDe("vendidos").map((x) => x.codigo)).toContain("US");
  });

  it("avisa sin descartar", () => {
    expect(avisoDe("Faja reductora", "otros")).toBe("lleva_tallas");
    expect(avisoDe("Lámpara", "hogar-deco")).toBeNull();
  });
});
