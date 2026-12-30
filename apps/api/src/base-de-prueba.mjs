// Solo para pruebas: una base SQLite en memoria con las migraciones del repositorio y la parte de D1 que usa
// la API. Va en JavaScript porque usa módulos de Node, que el Worker no tiene.
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const DB = new URL("../../../db/", import.meta.url);

/** «carpeta» es «migrations» (la plataforma) o «tienda». */
export function baseReal(carpeta = "migrations") {
  const MIGRACIONES = new URL(`${carpeta}/`, DB);
  const base = new DatabaseSync(":memory:");
  for (const archivo of readdirSync(MIGRACIONES).sort()) base.exec(readFileSync(new URL(archivo, MIGRACIONES), "utf8"));
  const preparar = (sql, datos = []) => ({
    ejecutar: () => (/^\s*select/i.test(sql) ? { results: base.prepare(sql).all(...datos) } : { results: [], ...base.prepare(sql).run(...datos) }),
    bind: (...nuevos) => preparar(sql, nuevos),
    first: async () => base.prepare(sql).get(...datos) ?? null,
    all: async () => ({ results: base.prepare(sql).all(...datos) }),
    run: async () => void base.prepare(sql).run(...datos),
  });
  return {
    prepare: (sql) => preparar(sql),
    batch: async (instrucciones) => {
      base.exec("BEGIN");
      try {
        const resultados = instrucciones.map((i) => i.ejecutar());
        base.exec("COMMIT");
        return resultados;
      } catch (error) {
        base.exec("ROLLBACK");
        throw error;
      }
    },
  };
}

/** Los archivos de la API que mencionan un texto, sin las pruebas. */
export function dondeSeUsa(texto) {
  const raiz = new URL("./", import.meta.url);
  return readdirSync(raiz, { recursive: true }).filter((a) => a.endsWith(".ts") && !a.endsWith(".test.ts") && readFileSync(new URL(a, raiz), "utf8").includes(texto));
}
