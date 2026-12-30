import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { configuracionDeDespliegue, extraerLista, faltaLlave, identificadorDe, secretosDeAcceso } from "./despliegue.mjs";

const IDS = { trusclick: "abc-123", "trusclick-tienda": "def-456" };
const CONFIGURACION = {
  name: "control",
  d1_databases: [{ binding: "DB", database_name: "trusclick", database_id: "00000000-0000-0000-0000-000000000000" }],
};

describe("lista de bases que devuelve Wrangler", () => {
  it("se lee aunque venga rodeada de avisos", () => {
    const salida = `▲ [WARNING] aviso cualquiera\n\n[\n  { "uuid": "abc-123", "name": "trusclick" }\n]\n`;
    expect(extraerLista(salida)).toEqual([{ uuid: "abc-123", name: "trusclick" }]);
    expect(extraerLista("[]")).toEqual([]);
    expect(extraerLista("▲ [WARNING] sin bases\n[]\n")).toEqual([]);
  });

  it("falla con claridad si no hay lista", () => {
    expect(() => extraerLista("Authentication error")).toThrow(/no devolvió la lista/);
  });

  it("encuentra la base por nombre exacto", () => {
    const lista = [{ uuid: "otra", name: "trusclick-pruebas" }, { uuid: "abc-123", name: "trusclick" }];
    expect(identificadorDe(lista)).toBe("abc-123");
    expect(identificadorDe([{ uuid: "otra", name: "trusclick-pruebas" }])).toBeNull();
    expect(identificadorDe([])).toBeNull();
  });
});

describe("configuración que se publica", () => {
  it("lleva el identificador real de la base y la versión corta, sin tocar el original", () => {
    const lista = configuracionDeDespliegue(CONFIGURACION, IDS, "0123456789abcdef");
    expect(lista.d1_databases[0].database_id).toBe("abc-123");
    expect(lista.vars).toEqual({ VERSION: "0123456" });
    expect(CONFIGURACION.d1_databases[0].database_id).toBe("00000000-0000-0000-0000-000000000000");
  });

  it("sin versión queda marcada como manual", () => {
    expect(configuracionDeDespliegue(CONFIGURACION, IDS, undefined).vars.VERSION).toBe("manual");
  });

  it("avisa al Worker si ChatGPT está conectado, sin entregarle el permiso", () => {
    const vars = (entorno) => configuracionDeDespliegue(CONFIGURACION, IDS, "0123456", entorno).vars;
    expect(vars({ REPOSITORIO: "socio/plataforma", CHATGPT_LISTO: "true", CHATGPT_AUTH: "secreto" })).toEqual({ VERSION: "0123456", REPOSITORIO: "socio/plataforma", CHATGPT_LISTO: "si" });
    expect(vars({ CHATGPT_LISTO: "false" })).toEqual({ VERSION: "0123456" });
  });

  it("cada base recibe su propio identificador, y una desconocida detiene todo", () => {
    const dos = { d1_databases: [{ database_name: "trusclick" }, { database_name: "trusclick-tienda" }] };
    expect(configuracionDeDespliegue(dos, IDS, "x").d1_databases.map((b) => b.database_id)).toEqual(["abc-123", "def-456"]);
    expect(() => configuracionDeDespliegue({ d1_databases: [{ database_name: "otra" }] }, IDS, "x")).toThrow(/No se conoce la base/);
    expect(() => configuracionDeDespliegue({ name: "control" }, IDS, "x")).toThrow(/no declara ninguna base/);
  });

  it("la tienda pública solo tiene su base: ni la de la plataforma, ni modelos, ni secretos", () => {
    const tienda = JSON.parse(readFileSync(new URL("../wrangler.tienda.json", import.meta.url), "utf8"));
    const lista = configuracionDeDespliegue(tienda, IDS, "0123456");
    expect(lista.d1_databases.map((b) => b.database_name)).toEqual(["trusclick-tienda"]);
    expect([lista.ai, lista.assets, lista.triggers, lista.vars]).toEqual([undefined, undefined, undefined, { VERSION: "0123456" }]);
  });
});

describe("secretos de acceso", () => {
  it("separa los que llegaron de los que faltan, e ignora los vacíos", () => {
    const { presentes, faltan } = secretosDeAcceso({ TEAM_DOMAIN: " https://x.cloudflareaccess.com ", POLICY_AUD: "", OTRA: "no" });
    expect(presentes).toEqual({ TEAM_DOMAIN: "https://x.cloudflareaccess.com" });
    expect(faltan).toEqual(["POLICY_AUD", "ALLOWED_EMAILS"]);
  });

  it("el token que lanza las imágenes es opcional: si no está, no se echa de menos", () => {
    expect(secretosDeAcceso({ LANZADOR_GITHUB: " abc " })).toEqual({ presentes: { LANZADOR_GITHUB: "abc" }, faltan: ["TEAM_DOMAIN", "POLICY_AUD", "ALLOWED_EMAILS"] });
  });

  it("con los tres no falta nada", () => {
    expect(secretosDeAcceso({ TEAM_DOMAIN: "a", POLICY_AUD: "b", ALLOWED_EMAILS: "socio@ejemplo.test" }).faltan).toEqual([]);
  });
});

describe("llave de las conexiones", () => {
  it("se crea solo cuando es seguro que falta", () => {
    expect(faltaLlave('[{ "name": "TEAM_DOMAIN", "type": "secret_text" }]')).toBe(true);
    expect(faltaLlave("[]")).toBe(true);
    expect(faltaLlave('▲ [WARNING] aviso\n[{ "name": "LLAVE_CONEXIONES", "type": "secret_text" }]')).toBe(false);
  });

  it("ante la duda no se toca", () => {
    expect(faltaLlave(null)).toBe(false);
    expect(faltaLlave("respuesta rara")).toBe(false);
  });
});
