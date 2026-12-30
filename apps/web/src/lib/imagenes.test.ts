import { describe, expect, it } from "vitest";
import { agrupar, PRINCIPAL, respaldoDe, formatoDe, FORMATOS, marcador, modeloDe, MODELOS, neuronasDe, TALLER, type Formato, type Modelo } from "./imagenes";
import { leerImagen, medidas } from "./taller";

const m = (clave: string) => modeloDe(clave) as Modelo;
const anuncio = formatoDe("anuncio") as Formato;

describe("cuota gratis", () => {
  it("estima el gasto con las tarifas publicadas", () => {
    expect(neuronasDe(m("klein-4b"), anuncio, true)).toBe(126);
    expect(neuronasDe(m("klein-9b"), anuncio, true)).toBe(1_546);
    expect(neuronasDe(m("dev"), anuncio, true)).toBe(3_247); // 20 pasos × (3,83 cuadros × 37,5 + 18,75)
    expect(neuronasDe(m("klein-4b"), anuncio, false)).toBe(105);
  });
  it("los tamaños no pasan de un megapíxel, para no pagar el segundo", () => {
    for (const f of FORMATOS) expect(f.ancho * f.alto, f.clave).toBeLessThanOrEqual(1024 * 1024);
  });
  it("ninguna escena pide texto dentro de la imagen, y cada modelo alcanza al menos para una al día", () => {
    for (const e of TALLER.escenas) expect(e.texto, e.clave).toContain("No text");
    for (const x of MODELOS) expect(neuronasDe(x, anuncio, true)).toBeLessThan(TALLER.cuota_diaria);
  });
});

describe("resultados", () => {
  it("cuenta cuántas veces quedó cada modelo como la mejor", () => {
    expect(marcador([{ modelo: "dev", mejor: 1 }, { modelo: "klein-4b", mejor: 0 }, { modelo: "subida", mejor: 1 }, { modelo: "dev", mejor: 1 }])).toEqual([["dev", 2], ["subida", 1]]);
  });
  it("junta lo que ya llegó con lo que falta de cada comparación, la más nueva primero", () => {
    const base = { producto: null, nombre: "x", formato: "anuncio", escena: "x" };
    const imagen = (tanda: string, fecha: string) => ({ ...base, id: 1, tanda, fecha, modelo: "dev", segundos: 1, neuronas: 1, mejor: 0 });
    const encargo = { ...base, id: 1, tanda: "b", fecha: "2026-12-29T10:00", estado: "pendiente" as const, codigo: null };
    const grupos = agrupar([imagen("a", "2026-12-29T09:00"), imagen("c", "2026-12-28T09:00")], [encargo]);
    expect(grupos.map((g) => [g.tanda, g.imagenes.length, g.encargos.length])).toEqual([["b", 0, 1], ["a", 1, 0], ["c", 1, 0]]);
  });
  it("lee la imagen venga como archivo o como JSON", async () => {
    const json = (x: unknown) => new Response(JSON.stringify(x), { headers: { "content-type": "application/json" } });
    expect(await (await leerImagen(json({ image: btoa("hola") }))).text()).toBe("hola");
    expect(await (await leerImagen(json({ result: { image: btoa("hola") } }))).text()).toBe("hola");
    expect(await (await leerImagen(new Response("hola", { headers: { "content-type": "image/jpeg" } }))).text()).toBe("hola");
    await expect(leerImagen(json({}))).rejects.toMatchObject({ codigo: "modelo_fallo" });
  });
  it("achica sin deformar y nunca agranda", () => {
    expect(medidas(2000, 1000, 510)).toEqual([510, 255]);
    expect(medidas(300, 200, 510)).toEqual([300, 200]);
  });
});

describe("respaldos", () => {
  it("todos existen, reciben la foto real y se pagan igual que el principal", () => {
    const orden: string[] = [];
    for (let otro = respaldoDe(orden); otro; otro = respaldoDe(orden)) orden.push(otro);
    expect(orden[0]).toBe(PRINCIPAL);
    expect(orden.length).toBeGreaterThan(1);
    for (const m of orden) expect(modeloDe(m), m).toMatchObject({ proveedor: "openrouter", usa_foto: true, dolares: expect.any(Number) });
  });
});
