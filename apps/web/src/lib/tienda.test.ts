import { describe, expect, it } from "vitest";
import { fichaDePrueba } from "./ficha-de-prueba";
import { paginaHtml } from "./plantilla";
import { celular, ciudadDe, CIUDADES_PUBLICAS, conPago, conVendedor, estadoSegunDropi, faltaDelVendedor, leerDatos, leerVendedor, mensajeParaConfirmar, precioAdelantado, rutaDe, SIN_PAGO, SIN_VENDEDOR, type Pedido } from "./tienda";

const COMPLETO = { marca: "Marca", nombre: "Ana Prueba", nit: "900.123.456-7", direccion: "Calle 1 # 2-3, Cali", whatsapp: "+57 300 123 4567", correo: "ventas@ejemplo.test", entrega: "Llega en 2 a 6 días hábiles", pixel: "" };
const DATOS = { nombre: "Ana", apellido: "Prueba", celular: "300 123 4567", ciudad: 1221, direccion: "Calle 10 # 23-45", barrio: "Centro", referencia: "" };

describe("quién vende", () => {
  it("se llena por partes y dice qué falta", () => {
    expect(faltaDelVendedor(SIN_VENDEDOR)).toHaveLength(6);
    const r = leerVendedor({ whatsapp: "300-123-4567", correo: "ventas@ejemplo.test" });
    expect("vendedor" in r && [r.vendedor.whatsapp, r.vendedor.marca, faltaDelVendedor(r.vendedor)]).toEqual(["3001234567", "Trusclick", ["nombre de quien vende", "NIT", "dirección", "tiempo de entrega"]]);
    const lleno = leerVendedor(COMPLETO);
    expect("vendedor" in lleno && faltaDelVendedor(lleno.vendedor)).toEqual([]);
  });
  it("rechaza lo que no tiene sentido", () => {
    for (const [campo, valor] of [["whatsapp", "6021234567"], ["correo", "ventas"], ["nit", "abc"], ["pixel", "fbq('init')"], ["direccion", "x".repeat(200)]]) expect(leerVendedor({ ...COMPLETO, [campo]: valor }), campo).toEqual({ campo });
  });
});

describe("el pedido", () => {
  it("entiende el celular como lo escriba la gente", () => {
    expect(["300 123 4567", "+57 300-123-4567", "573001234567", "3001234567"].map(celular)).toEqual(Array(4).fill("3001234567"));
    expect(["6021234567", "30012345", "30012345678", ""].map(celular)).toEqual([null, null, null, null]);
  });
  it("revisa los datos, limpia lo raro y dice qué campo está mal", () => {
    expect(leerDatos({ ...DATOS, direccion: " Calle 10\n<b># 23-45 " })).toMatchObject({ datos: { direccion: "Calle 10 b # 23-45", celular: "3001234567" } });
    for (const [campo, valor] of [["nombre", "A"], ["celular", "123"], ["ciudad", 999_999], ["direccion", ""], ["barrio", " "], ["referencia", "x".repeat(121)]]) expect(leerDatos({ ...DATOS, [campo as string]: valor }), String(campo)).toEqual({ campo });
  });
  it("cada municipio va con el nombre que usa Dropi", () => {
    expect(ciudadDe(1221)).toMatchObject({ nombre: "Cali", dropi: "CALI", dane: "76001000", departamento: "Valle del Cauca", departamento_dropi: "VALLE" });
    expect(ciudadDe(50)).toMatchObject({ nombre: "Bogotá", departamento_dropi: "CUNDINAMARCA" });
    expect(CIUDADES_PUBLICAS).toHaveLength(32);
    expect(CIUDADES_PUBLICAS.flatMap(([, c]) => c as unknown[]).length).toBeGreaterThan(1_090);
  });
  it("el mensaje lleva todo lo que el cliente tiene que confirmar", () => {
    const m = mensajeParaConfirmar({ ...DATOS, id: 5, producto: "2 lámparas", total: 133_990 } as Pedido, "Marca");
    for (const x of ["1005", "2 lámparas", "$133.990", "Calle 10 # 23-45", "Centro", "Cali"]) expect(m).toContain(x);
  });
  it("traduce lo que dice Dropi; lo que no conoce sigue en camino", () => {
    expect(["ENTREGADO", "DEVOLUCION", "CANCELADO", "GUIA_ANULADA", "DEVOLUCION EN TRANSITO", "NOVEDAD", "ENTREGADO A TRANSPORTADORA", "OTRA COSA"].map(estadoSegunDropi)).toEqual(["entregado", "devuelto", "cancelado", "cancelado", "en_dropi", "en_dropi", "en_dropi", "en_dropi"]);
  });
  it("arma la dirección de la página", () => {
    expect([rutaDe("Quitamotas Eléctrico ¡Nuevo!"), rutaDe("¿?")]).toEqual(["quitamotas-electrico-nuevo", "producto"]);
  });
});

describe("la página publicada", () => {
  const vendedor = (() => { const r = leerVendedor({ ...COMPLETO, pixel: "1234567890123" }); if (!("vendedor" in r)) throw new Error(); return r.vendedor; })();
  const html = (prueba: boolean, vista = false) => paginaHtml(conVendedor(fichaDePrueba(), vendedor), () => "/f/1", vista ? { vista } : { tienda: { ruta: "lampara", prueba, pixel: vendedor.pixel } });
  it("muestra lo que exige la ley, y el pixel solo si ya vende", () => {
    for (const x of ["Ana Prueba", "900.123.456-7", "Calle 1 # 2-3, Cali", "3001234567", "ventas@ejemplo.test", "Llega en 2 a 6 días hábiles", "/condiciones", "/privacidad", "www.sic.gov.co"]) expect(html(false)).toContain(x);
    expect(html(false)).toContain('fbq("init","1234567890123")');
    expect(html(false)).not.toContain("Página de prueba");
    expect(html(true)).toContain("Página de prueba");
    expect(html(true)).toContain("noindex");
    expect(html(true)).not.toContain('fbq("init"');
  });
  it("en la vista previa no se puede pedir", () => {
    expect(html(false, true)).toContain("Vista previa");
    expect(html(false, true)).not.toContain('fetch("/pedido"');
  });
  it("el código de la página es válido", () => {
    for (const h of [html(false), html(true), html(false, true)]) {
      const guion = h.slice(h.lastIndexOf("<script>") + 8, h.lastIndexOf("</script>"));
      expect(() => new Function(guion)).not.toThrow();
    }
  });
});

describe("pago adelantado", () => {
  it("con descuento cambia la página entera; apagado no deja rastro", () => {
    const con = conPago(fichaDePrueba({ adelantado: 0, preguntas: [{ p: "¿Cómo pago?", r: "Al recibir." }, { p: "¿Alumbra?", r: "Sí." }] }), { activo: true, descuento: 0.1 });
    expect([con.adelantado, con.preguntas[0].r.includes("10 % de descuento"), con.preguntas[1].r]).toEqual([0.1, true, "Sí."]);
    expect(conPago(fichaDePrueba({ adelantado: 0.2 }), SIN_PAGO).adelantado).toBe(0);
    expect(precioAdelantado(77_990, 0.05)).toBe(74_090);
  });
  it("al que no terminó de pagar le ofrece el enlace y el precio al recibir", () => {
    const p = { id: 4, nombre: "Luz", producto: "2 lámparas", total: 95_000, total_al_recibir: 100_000, ciudad: 1221, direccion: "Calle 1", barrio: "Centro", referencia: "", enlace_pago: "https://whop.com/checkout/ch_1/" } as Pedido;
    const texto = mensajeParaConfirmar({ ...p, pago: "pendiente" }, "Marca");
    for (const x of ["ch_1", "$100.000"]) expect(texto).toContain(x);
    expect(mensajeParaConfirmar({ ...p, pago: "pagado" }, "Marca")).toContain("ya está pago");
  });
});
