import { afterEach, describe, expect, it, vi } from "vitest";
import { borradorDePrueba } from "./borrador-de-prueba";
import { armarFicha, camposDeTexto, conCambios, leerLinea, mensajesPara, ofertasDesde, sacarJson } from "./escritor";
import { enDolares, fraseDelSaldo } from "./imagenes";
import { leerFicha, type Ficha } from "./pagina";
import { escribirFicha, Fallo } from "./taller";

const OFERTAS = ofertasDesde(75_990);
const ficha = (cambio?: object): Ficha => { const r = armarFicha(borradorDePrueba(cambio), OFERTAS); if ("problema" in r) throw new Error(r.problema); return r.ficha; };
const problema = (texto: string) => { const r = armarFicha(texto, OFERTAS); return "problema" in r ? r.problema : null; };

describe("de lo que escribe el modelo a la ficha", () => {
  it("los precios, el pago, la devolución y los avisos los pone la plataforma", () => {
    const f = ficha({ ofertas: [{ unidades: 1, precio: 1 }], avisos: [], franja: "Gratis", adelantado: 0.3 });
    expect(f.ofertas).toEqual([{ unidades: 1, precio: 75_990, texto: "1 lámpara" }, { unidades: 2, precio: 133_990, texto: "2 lámparas" }, { unidades: 3, precio: 182_990, texto: "3 lámparas" }]);
    expect([f.franja, f.adelantado, f.destacada, f.avisos.length]).toEqual(["Pagas solo cuando lo recibes en tu casa", 0, 2, 2]);
    expect(f.preguntas.map((q) => q.p)).toEqual(["¿Cómo pago?", "¿Usa pilas?", "¿Y si no me convence?"]);
    expect(f.galeria).toHaveLength(10);
    expect(f.laminas.find((l) => l.clave === "uso-1")).toMatchObject({ tipo: "foto", alt: "En la cama" });
  });
  it("aguanta comillas de código y un apoyo vacío, y dice qué falta", () => {
    expect(sacarJson(`Aquí va:\n\`\`\`json\n${borradorDePrueba()}\n\`\`\``)).toMatchObject({ singular: "lámpara" });
    expect(ficha().tomas[0]).toEqual({ clave: "oscuro", escena: "dark bedroom", foto: false });
    expect(problema("no pude")).toContain("JSON");
    expect(problema(borradorDePrueba({ laminas: {} }))).toBe("laminas: falta «que-hace»");
    expect(problema(borradorDePrueba({ titulo: "" }))).toBe("ficha.titulo");
    expect(problema(borradorDePrueba({ tomas: [{ clave: "oscuro", escena: "x", foto: false }] }))).toContain("no existe la toma");
  });
  it("corrige un texto sin tocar lo demás", () => {
    const f = ficha();
    const campos = camposDeTexto(f);
    expect(new Set(campos.map((c) => c.ruta.join("."))).size).toBe(campos.length);
    const nueva = conCambios(f, [{ ruta: ["laminas", 0, "filas", 1, "texto"], valor: "Cabe en el cajón" }, { ruta: ["ofertas", 0, "precio"], valor: 80_000 }]);
    expect(nueva.laminas[0]).toMatchObject({ filas: [{ texto: "Ilumina" }, { texto: "Cabe en el cajón" }] });
    expect(f.ofertas[0].precio).toBe(75_990);
    expect("ficha" in leerFicha(nueva)).toBe(true);
  });
});

describe("lo que se le pide", () => {
  const encargo = { nombre: "Lámpara", datos: "", ofertas: OFERTAS, foto: "data:image/jpeg;base64,AA" };
  it("manda la foto y separa lo que dice el proveedor; nunca los precios", () => {
    const [, usuario] = mensajesPara({ ...encargo, datos: "Mide 10 cm" });
    expect(JSON.stringify(usuario)).toContain("<proveedor>\\nMide 10 cm");
    expect(JSON.stringify(mensajesPara(encargo))).not.toContain("75990");
    expect(mensajesPara({ ...encargo, correccion: { anterior: "{}", problema: "titulo" } }).map((m) => m.role)).toEqual(["system", "user", "assistant", "user"]);
  });
  it("lee la transmisión y sus errores", () => {
    expect(leerLinea(": OPENROUTER PROCESSING")).toBeNull();
    expect(leerLinea("data: [DONE]")).toBeNull();
    expect(leerLinea('data: {"choices":[{"delta":{"content":"ho"}}]}')).toEqual({ texto: "ho" });
    expect(leerLinea('data: {"choices":[{"delta":{"content":""},"finish_reason":"length"}]}')).toEqual({ texto: "", cortada: true });
    expect(leerLinea('data: {"error":{"code":429,"message":"x"},"choices":[]}')).toEqual({ texto: "", error: { codigo: 429, mensaje: "x" } });
  });

  // Partida en pedazos de 97 letras, para que ninguna línea llegue entera.
  const transmision = (texto: string) => {
    const todo = `: espera\n\n${(texto.match(/[\s\S]{1,40}/g) ?? []).map((t) => `data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\n`).join("")}data: [DONE]\n\n`;
    const bytes = new TextEncoder().encode(todo);
    return new Response(new ReadableStream({ start(c) { for (let i = 0; i < bytes.length; i += 97) c.enqueue(bytes.slice(i, i + 97)); c.close(); } }), { headers: { "content-type": "text/event-stream" } });
  };
  afterEach(() => vi.unstubAllGlobals());
  it("si salió mal, le devuelve el problema una sola vez", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(transmision(borradorDePrueba({ titulo: "" }))).mockResolvedValueOnce(transmision(borradorDePrueba()));
    vi.stubGlobal("fetch", fetch);
    expect((await escribirFicha(encargo, () => {})).titulo).toBe("Lee sin despertar a nadie");
    expect(JSON.parse(fetch.mock.calls[1][1].body)).toMatchObject({ correccion: { problema: "ficha.titulo" } });
    fetch.mockReset().mockImplementation(async () => transmision("nada"));
    await expect(escribirFicha(encargo, () => {})).rejects.toEqual(new Fallo("texto_malo", "el JSON, que está incompleto o mal escrito"));
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

it("dice cuánto cuesta y cuánto queda", () => {
  expect([enDolares(0.21), enDolares(0.004), enDolares(0)]).toEqual(["US$0,21", "US$0,01", "US$0,00"]);
  expect(fraseDelSaldo({ tope: 5, queda: 4.2, reinicio: "monthly" })).toBe("A la llave le quedan US$4,20 de US$5,00 este mes.");
  expect(fraseDelSaldo({ tope: null, queda: null, reinicio: null })).toContain("no tiene límite");
});
