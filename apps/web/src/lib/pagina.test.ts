import { describe, expect, it } from "vitest";
import { fichaDePrueba } from "./ficha-de-prueba";
import { recorte, renglones } from "./laminas";
import { enOrden, escenaDe, faltaParaPublicar, leerFicha, tomasDe, type Lamina } from "./pagina";
import { paginaHtml, pesos } from "./plantilla";

const problema = (cambio: object) => { const r = leerFicha({ ...fichaDePrueba(), ...cambio }); return "problema" in r ? r.problema : null; };

describe("la ficha", () => {
  it("acepta una completa y dice dónde está el problema de una mala", () => {
    expect(problema({})).toBeNull();
    expect(problema({ titulo: "" })).toBe("ficha.titulo");
    expect(problema({ ofertas: [{ unidades: 1, texto: "x", precio: 75.9 }] })).toBe("ofertas.0.precio");
    expect(problema({ galeria: ["otra"] })).toContain("no existe esa lámina");
    expect(problema({ laminas: [{ clave: "a", alt: "a", tipo: "foto", toma: "fantasma" }] })).toContain("no existe la toma fantasma");
    expect(problema({ tabla: { titulo: "x", columnas: ["a", "b"], filas: [["corta"]] } })).toBe("tabla.filas.0");
    expect(problema({ referencias: { portada: "javascript:alert(1)" } })).toBe("referencias.portada");
    for (const mala of [null, [], "x", {}]) expect(leerFicha(mala)).toHaveProperty("problema");
  });
  it("hace primero las fotos en que se apoyan otras, y no se queda dando vueltas", () => {
    expect(enOrden(fichaDePrueba().tomas).map((t) => t.clave)).toEqual(["antes", "despues"]);
    expect(problema({ tomas: [{ clave: "antes", escena: "x", foto: true, apoyo: ["despues"] }, { clave: "despues", escena: "x", foto: true, apoyo: ["antes"] }] })).toBe("apoyos en círculo");
  });
  it("arma la instrucción: el producto solo se describe donde aparece", () => {
    const f = fichaDePrueba();
    expect(escenaDe(f, f.tomas[0])).toContain("a small white lamp");
    expect(escenaDe(f, { clave: "x", escena: "empty room", foto: false })).toBe("empty room Realistic photo. No text.");
  });
  it("sabe con qué fotos se arma cada lámina", () => {
    const f = (toma: string) => ({ toma, texto: "x" });
    expect(tomasDe({ clave: "a", alt: "a", tipo: "contra", titulo: "x", mal: [f("1"), f("2")], bien: f("3") } as Lamina)).toEqual(["1", "2", "3"]);
    expect(tomasDe(fichaDePrueba().laminas[1])).toEqual(["antes", "despues"]);
  });
  it("recuerda lo que falta antes de publicar", () => {
    expect(faltaParaPublicar(fichaDePrueba())).toHaveLength(6);
    expect(faltaParaPublicar(fichaDePrueba({ entrega: "2 a 5 días", vendedor: { nombre: "a", nit: "1", direccion: "b", telefono: "3", correo: " " } }))).toEqual(["correo"]);
  });
});

describe("las láminas", () => {
  it("parte el texto por palabras", () => {
    const medir = (t: string) => t.length;
    expect(renglones("Si jalas la mota, jalas el hilo", 18, medir)).toEqual(["Si jalas la mota,", "jalas el hilo"]);
    expect(renglones("  ", 10, medir)).toEqual([]);
    expect(renglones("electroencefalograma", 5, medir)).toEqual(["electroencefalograma"]);
  });
  it("recorta sin deformar", () => {
    expect(recorte(880, 1168, 440, 584)).toEqual([0, 0, 880, 1168]);
    const [x, y, w, h] = recorte(880, 1168, 960, 574);
    expect(w / h).toBeCloseTo(960 / 574);
    expect([x >= 0, y >= 0, x + w <= 880.01, y + h <= 1168.01]).toEqual([true, true, true, true]);
  });
});

describe("la página", () => {
  it("escapa todo lo que viene de la ficha", () => {
    const html = paginaHtml(fichaDePrueba({ titulo: '<img src=x onerror="alert(1)">', nombre: "</title><script>malo()</script>" }), () => '"><script>x</script>');
    expect(html).not.toContain("<img src=x");
    expect(html.match(/<script>/g)).toHaveLength(1);
  });
  it("muestra el precio, el descuento por pagar antes y la oferta destacada", () => {
    const html = paginaHtml(fichaDePrueba(), (c) => `/${c}.webp`);
    expect(pesos(75_900)).toMatch(/^\$ 75.900$/);
    expect(html).toContain(pesos(68_310));
    expect(html).toContain("Pack destacado");
    expect(html).toContain('src="/portada.webp"');
    expect(html).not.toContain("noindex");
    expect(paginaHtml(fichaDePrueba({ adelantado: 0 }), () => null)).not.toContain("Pagar ahora");
  });
  it("pesa poco sin las fotos y no pide nada de otro sitio", () => {
    const html = paginaHtml(fichaDePrueba(), () => "/a.webp");
    expect(html.length).toBeLessThan(16_000);
    expect(html).not.toMatch(/(src|href)="https?:|@import|url\(/);
  });
});
