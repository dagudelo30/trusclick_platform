import { describe, expect, it } from "vitest";
import { ANUNCIOS, armarAnuncios, estadoEnMeta, leerAnuncios, lecturaDe, mensajesDeAnuncios, presupuestoSugerido } from "./anuncios";
import { fichaDePrueba } from "./ficha-de-prueba";

const TOMAS = ["uno", "dos", "tres"];
const uno = (cambio: object = {}) => ({ angulo: "El problema", toma: "uno", titulo_imagen: "Se dañó otra vez", tono: "claro", texto: "Llegas a la casa y otra vez está oscuro el pasillo.", titulo: "Luz donde la necesitas", ...cambio });
const respuesta = (...anuncios: object[]) => `Aquí van:\n${JSON.stringify({ anuncios })}`;

describe("anuncios", () => {
  it("acepta los que están completos y les pone su clave", () => {
    const r = armarAnuncios(respuesta(uno(), uno({ toma: "dos", tono: "raro" })), TOMAS);
    expect("anuncios" in r && r.anuncios.map((a) => [a.clave, a.tono, a.activo])).toEqual([["a1", "claro", true], ["a2", "claro", true]]);
  });
  it("devuelve los que inventan, prometen, apuran o repiten foto", () => {
    for (const malo of [{ texto: "Llévalo hoy por $ 79.990 y paga cuando te llegue." }, { titulo: "Ahorra el 30 %" }, { texto: "Solo por hoy, pídelo antes de que se acabe todo." }, { titulo: "¡Pídelo ya!" }, { texto: "Resultado garantizado en todas las prendas de la casa." }])
      expect(armarAnuncios(respuesta(uno(malo)), TOMAS), JSON.stringify(malo)).toHaveProperty("problema");
    expect(armarAnuncios(respuesta(uno(), uno()), TOMAS)).toEqual({ problema: "toma: dos anuncios usan la misma foto" });
    expect(armarAnuncios("no es json", TOMAS)).toEqual({ problema: "anuncios" });
  });
  it("no deja pasar una foto que no existe ni un texto fuera de medida", () => {
    expect(leerAnuncios([uno({ toma: "otra" })], TOMAS)).toEqual({ problema: "anuncios.0.toma: no existe esa foto" });
    expect(leerAnuncios([uno({ titulo: "x".repeat(46) })], TOMAS)).toHaveProperty("problema");
    expect(leerAnuncios([], TOMAS)).toHaveProperty("problema");
  });
  it("al modelo no le llega ningún precio, y sí las fotos que hay", () => {
    const f = fichaDePrueba();
    const [, pedido] = mensajesDeAnuncios(f);
    for (const o of f.ofertas) expect(pedido.content).not.toContain(String(o.precio));
    for (const t of f.tomas) expect(pedido.content).toContain(t.clave);
    expect(mensajesDeAnuncios(f, { anterior: "{}", problema: "anuncios" })).toHaveLength(4);
  });
  it("el presupuesto sugerido gasta tres CPA máximos en los días de la prueba, sin pasar el tope", () => {
    expect(presupuestoSugerido(27_576)).toBe(28_000);
    expect(presupuestoSugerido(900_000)).toBe(ANUNCIOS.tope_diario);
    expect(presupuestoSugerido(2_000)).toBe(10_000);
  });
  it("lee los resultados con la regla de docs/02, y sin gasto no dice nada", () => {
    const cpa = 30_000;
    expect([lecturaDe(0, 0, cpa), lecturaDe(1, 3 * cpa, cpa), lecturaDe(3, 3 * cpa, cpa), lecturaDe(6, 3 * cpa, cpa)]).toEqual([null, "matar", "seguir", "escalar"]);
  });
  it("ninguna mejora automática de Meta queda por fuera de la lista", () => {
    for (const k of ["text_optimizations", "image_templates", "image_background_gen", "product_extensions", "inline_comment"]) expect(ANUNCIOS.mejoras_apagadas).toContain(k);
    expect(estadoEnMeta("ALGO_NUEVO")).toEqual(["neutro", "algo nuevo"]);
  });
});
