#!/usr/bin/env node
// Publica la plataforma en Cloudflare. Lo ejecuta GitHub Actions; no hace falta correrlo a mano.
//
//   1. Busca las bases de datos D1 «trusclick» y «trusclick-tienda», y crea la que no exista.
//   2. Aplica las migraciones pendientes de db/migrations y de db/tienda.
//   3. Publica el Worker «control» con la aplicación web ya compilada, y el Worker público «tienda».
//   4. Si GitHub tiene los tres secretos de acceso, los entrega al Worker. Si falta alguno, la plataforma
//      queda publicada y cerrada.
//   5. Si el Worker no tiene la llave que cifra las conexiones, crea una al azar y se la entrega. No la
//      muestra ni la guarda en otra parte, y nunca reemplaza una que ya exista.
//
// Con --simular no toca la cuenta: arma la configuración y empaqueta el Worker, para comprobar que compila.
//
// Nunca imprime valores de secretos ni de correos, solo sus nombres: el registro de GitHub Actions es público.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { BASE, BASE_TIENDA, configuracionDeDespliegue, extraerLista, faltaLlave, identificadorDe, LLAVE, secretosDeAcceso } from "./despliegue.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CONFIGURACION = join(RAIZ, "wrangler.despliegue.json");
const CONFIGURACION_TIENDA = join(RAIZ, "wrangler.despliegue-tienda.json");
const SECRETOS = join(RAIZ, ".secretos.despliegue.json");
const UBICACION = "enam"; // este de Norteamérica: la región de D1 más cercana a Colombia
const SIMULAR = process.argv.includes("--simular");

const paqueteWrangler = createRequire(import.meta.url).resolve("wrangler/package.json");
const WRANGLER = process.env.WRANGLER_BIN || join(dirname(paqueteWrangler), JSON.parse(readFileSync(paqueteWrangler, "utf8")).bin.wrangler);

function fallar(mensaje) {
  console.error(`\n✕ ${mensaje}`);
  process.exit(1);
}

function wrangler(argumentos, { capturar = false, carpeta = RAIZ, tolerar = false } = {}) {
  const resultado = spawnSync(process.execPath, [WRANGLER, ...argumentos], {
    cwd: carpeta,
    env: { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "true" },
    encoding: "utf8",
    stdio: capturar ? ["ignore", "pipe", tolerar ? "ignore" : "inherit"] : "inherit",
  });
  if (resultado.status !== 0 && tolerar) return null;
  if (resultado.status !== 0) fallar(`Falló: wrangler ${argumentos.slice(0, 3).join(" ")}`);
  return resultado.stdout ?? "";
}

function basesDeDatos(carpeta) {
  return extraerLista(wrangler(["d1", "list", "--json"], { capturar: true, carpeta }));
}

function asegurarBase(nombre) {
  // Fuera de la carpeta del proyecto, para que Wrangler no intente reescribir wrangler.json al crear la base.
  const carpeta = mkdtempSync(join(tmpdir(), "trusclick-d1-"));
  try {
    let identificador = identificadorDe(basesDeDatos(carpeta), nombre);
    if (!identificador) {
      console.log(`\n→ La base «${nombre}» no existe todavía. Se crea.`);
      wrangler(["d1", "create", nombre, "--location", UBICACION], { carpeta });
      identificador = identificadorDe(basesDeDatos(carpeta), nombre);
    }
    if (!identificador) fallar(`No se pudo crear ni encontrar la base «${nombre}»`);
    return identificador;
  } finally {
    rmSync(carpeta, { recursive: true, force: true });
  }
}

if (!existsSync(join(RAIZ, "..", "web", "dist", "index.html"))) {
  fallar("Falta apps/web/dist. Compile la aplicación web antes: cd apps/web && npm ci && npm run build");
}
const base = JSON.parse(readFileSync(join(RAIZ, "wrangler.json"), "utf8"));
const tienda = JSON.parse(readFileSync(join(RAIZ, "wrangler.tienda.json"), "utf8"));
const escribir = (archivo, configuracion) => writeFileSync(archivo, JSON.stringify(configuracion, null, 2));

try {
  if (SIMULAR) {
    const inventadas = { [BASE]: "00000000-0000-0000-0000-000000000000", [BASE_TIENDA]: "00000000-0000-0000-0000-000000000001" };
    escribir(CONFIGURACION, configuracionDeDespliegue(base, inventadas, "simulacro"));
    escribir(CONFIGURACION_TIENDA, configuracionDeDespliegue(tienda, inventadas, "simulacro"));
    wrangler(["deploy", "--dry-run", "--config", CONFIGURACION, "--outdir", join(RAIZ, ".empaquetado")]);
    wrangler(["deploy", "--dry-run", "--config", CONFIGURACION_TIENDA, "--outdir", join(RAIZ, ".empaquetado", "tienda")]);
    console.log("\n✓ Los dos Workers compilan y empaquetan. No se publicó nada.");
  } else {
    const faltantes = ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID"].filter((n) => !(process.env[n] ?? "").trim());
    if (faltantes.length > 0) fallar(`Faltan secretos en GitHub: ${faltantes.join(", ")}. Están descritos en docs/09-cuentas-y-secretos.md`);

    const identificadores = { [BASE]: asegurarBase(BASE), [BASE_TIENDA]: asegurarBase(BASE_TIENDA) };
    escribir(CONFIGURACION, configuracionDeDespliegue(base, identificadores, process.env.VERSION, process.env));
    escribir(CONFIGURACION_TIENDA, configuracionDeDespliegue(tienda, identificadores, process.env.VERSION)); // a la tienda no se le entrega nada más

    for (const nombre of [BASE, BASE_TIENDA]) {
      console.log(`\n→ Migraciones de la base «${nombre}»`);
      wrangler(["d1", "migrations", "apply", nombre, "--remote", "--config", CONFIGURACION]);
    }

    const { presentes, faltan } = secretosDeAcceso(process.env);
    const secretos = { ...presentes };
    const guardados = wrangler(["secret", "list", "--config", CONFIGURACION, "--format", "json"], { capturar: true, tolerar: true });
    if (faltaLlave(guardados)) {
      secretos[LLAVE] = randomBytes(32).toString("base64url");
      console.log(`\n→ El Worker no tenía ${LLAVE}. Se crea una.`);
    } else if (guardados === null) {
      console.log(`\n→ No se pudo consultar si el Worker ya tiene ${LLAVE}. No se toca; si falta, el próximo despliegue la crea.`);
    }
    const argumentos = ["deploy", "--config", CONFIGURACION];
    if (Object.keys(secretos).length > 0) {
      writeFileSync(SECRETOS, JSON.stringify(secretos), { mode: 0o600 });
      argumentos.push("--secrets-file", SECRETOS);
    }

    console.log("\n→ Publicación de la plataforma");
    wrangler(argumentos);
    console.log("\n→ Publicación de la tienda");
    wrangler(["deploy", "--config", CONFIGURACION_TIENDA]);

    console.log(
      faltan.length === 0
        ? "\n✓ Publicado con el acceso configurado. Solo entran las cuentas de ALLOWED_EMAILS."
        : `\n✓ Publicado y CERRADO: nadie puede entrar todavía. Faltan en GitHub: ${faltan.join(", ")}. Ver docs/10-despliegue-y-acceso.md`,
    );
  }
} finally {
  rmSync(SECRETOS, { force: true });
  rmSync(CONFIGURACION, { force: true });
  rmSync(CONFIGURACION_TIENDA, { force: true });
}
