// Solo para pruebas: una base SQLite en memoria con las migraciones del repositorio y la parte de D1 que usa
// la API. Va en JavaScript porque usa módulos de Node, que el Worker no tiene.
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const MIGRACIONES = new URL("../../../db/migrations/", import.meta.url);

export function baseReal() {
  const base = new DatabaseSync(":memory:");
  for (const archivo of readdirSync(MIGRACIONES).sort()) base.exec(readFileSync(new URL(archivo, MIGRACIONES), "utf8"));
  const preparar = (sql, datos = []) => ({
    ejecutar: () => base.prepare(sql).run(...datos),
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
        instrucciones.forEach((i) => i.ejecutar());
        base.exec("COMMIT");
      } catch (error) {
        base.exec("ROLLBACK");
        throw error;
      }
    },
  };
}
