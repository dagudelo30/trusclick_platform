import { describe, expect, it } from "vitest";
import { configuracionDeDespliegue, extraerLista, identificadorDe, nuevaLlave, secretosDeAcceso, tieneLlaveDeSesiones } from "./despliegue.mjs";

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
    const lista = configuracionDeDespliegue(CONFIGURACION, "abc-123", "0123456789abcdef");
    expect(lista.d1_databases[0].database_id).toBe("abc-123");
    expect(lista.vars).toEqual({ VERSION: "0123456" });
    expect(CONFIGURACION.d1_databases[0].database_id).toBe("00000000-0000-0000-0000-000000000000");
  });

  it("sin versión queda marcada como manual", () => {
    expect(configuracionDeDespliegue(CONFIGURACION, "abc-123", undefined).vars.VERSION).toBe("manual");
  });

  it("falla si la configuración no declara la base", () => {
    expect(() => configuracionDeDespliegue({ name: "control" }, "abc-123", "x")).toThrow(/no declara la base/);
  });
});

describe("secretos de acceso", () => {
  it("separa los que llegaron de los que faltan, e ignora los vacíos", () => {
    const { presentes, faltan } = secretosDeAcceso({ OAUTH_CLIENT_ID: " abc ", OAUTH_CLIENT_SECRET: "", OTRA: "no" });
    expect(presentes).toEqual({ OAUTH_CLIENT_ID: "abc" });
    expect(faltan).toEqual(["OAUTH_CLIENT_SECRET", "ALLOWED_EMAILS"]);
  });

  it("con los tres no falta nada", () => {
    expect(secretosDeAcceso({ OAUTH_CLIENT_ID: "a", OAUTH_CLIENT_SECRET: "b", ALLOWED_EMAILS: "socio@ejemplo.test" }).faltan).toEqual([]);
  });
});

describe("llave de sesiones", () => {
  it("se reconoce en la lista de secretos del Worker", () => {
    expect(tieneLlaveDeSesiones([{ name: "ALLOWED_EMAILS", type: "secret_text" }, { name: "SESSION_SECRET", type: "secret_text" }])).toBe(true);
    expect(tieneLlaveDeSesiones([{ name: "ALLOWED_EMAILS", type: "secret_text" }])).toBe(false);
    expect(tieneLlaveDeSesiones([])).toBe(false);
  });

  it("cada llave nueva es distinta y tiene el largo que exige el Worker", () => {
    const una = nuevaLlave();
    expect(una).toMatch(/^[A-Za-z0-9_-]{64}$/);
    expect(nuevaLlave()).not.toBe(una);
  });
});
