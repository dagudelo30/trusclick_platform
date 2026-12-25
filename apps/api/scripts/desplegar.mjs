#!/usr/bin/env node
// Publica la plataforma en Cloudflare. Lo ejecuta GitHub Actions; no hace falta correrlo a mano.
//
//   1. Busca la base de datos D1 «trusclick» y la crea si no existe.
//   2. Aplica las migraciones pendientes de db/migrations.
//   3. Publica el Worker con la aplicación web ya compilada.
//   4. Si GitHub tiene los tres secretos de acceso, los entrega al Worker y, la primera vez, genera la llave
//      con que se firman las sesiones. Si falta alguno, la plataforma queda publicada y cerrada.
//
// Con --simular no toca la cuenta: arma la configuración y empaqueta el Worker, para comprobar que compila.
//
// Nunca imprime valores de secretos ni de correos, solo sus nombres: el registro de GitHub Actions es público.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { BASE, configuracionDeDespliegue, extraerLista, identificadorDe, LLAVE_DE_SESIONES, nuevaLlave, secretosDeAcceso, tieneLlaveDeSesiones } from "./despliegue.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CONFIGURACION = join(RAIZ, "wrangler.despliegue.json");
const SECRETOS = join(RAIZ, ".secretos.despliegue.json");
const UBICACION = "enam"; // este de Norteamérica: la región de D1 más cercana a Colombia
const SIMULAR = process.argv.includes("--simular");

const paqueteWrangler = createRequire(import.meta.url).resolve("wrangler/package.json");
const WRANGLER = process.env.WRANGLER_BIN || join(dirname(paqueteWrangler), JSON.parse(readFileSync(paqueteWrangler, "utf8")).bin.wrangler);

function fallar(mensaje) {
  console.error(`\n✕ ${mensaje}`);
  process.exit(1);
}

function wrangler(argumentos, { capturar = false, carpeta = RAIZ } = {}) {
  const resultado = spawnSync(process.execPath, [WRANGLER, ...argumentos], {
    cwd: carpeta,
    env: { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "true" },
    encoding: "utf8",
    stdio: capturar ? ["ignore", "pipe", "inherit"] : "inherit",
  });
  if (resultado.status !== 0) fallar(`Falló: wrangler ${argumentos.slice(0, 3).join(" ")}`);
  return resultado.stdout ?? "";
}

/** true, false, o null si no se pudo saber. Un Worker que todavía no existe no tiene llave. */
function workerTieneLlave(nombre) {
  const resultado = spawnSync(process.execPath, [WRANGLER, "secret", "list", "--name", nombre], {
    cwd: RAIZ,
    env: { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "true" },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (resultado.status === 0) {
    try {
      return tieneLlaveDeSesiones(extraerLista(resultado.stdout ?? ""));
    } catch {
      return null;
    }
  }
  return /not found/i.test(`${resultado.stdout ?? ""}${resultado.stderr ?? ""}`) ? false : null;
}

function basesDeDatos(carpeta) {
  return extraerLista(wrangler(["d1", "list", "--json"], { capturar: true, carpeta }));
}

function asegurarBase() {
  // Fuera de la carpeta del proyecto, para que Wrangler no intente reescribir wrangler.json al crear la base.
  const carpeta = mkdtempSync(join(tmpdir(), "trusclick-d1-"));
  try {
    let identificador = identificadorDe(basesDeDatos(carpeta));
    if (!identificador) {
      console.log(`\n→ La base «${BASE}» no existe todavía. Se crea.`);
      wrangler(["d1", "create", BASE, "--location", UBICACION], { carpeta });
      identificador = identificadorDe(basesDeDatos(carpeta));
    }
    if (!identificador) fallar(`No se pudo crear ni encontrar la base «${BASE}»`);
    return identificador;
  } finally {
    rmSync(carpeta, { recursive: true, force: true });
  }
}

if (!existsSync(join(RAIZ, "..", "web", "dist", "index.html"))) {
  fallar("Falta apps/web/dist. Compile la aplicación web antes: cd apps/web && npm ci && npm run build");
}
const base = JSON.parse(readFileSync(join(RAIZ, "wrangler.json"), "utf8"));

try {
  if (SIMULAR) {
    writeFileSync(CONFIGURACION, JSON.stringify(configuracionDeDespliegue(base, "00000000-0000-0000-0000-000000000000", "simulacro"), null, 2));
    wrangler(["deploy", "--dry-run", "--config", CONFIGURACION, "--outdir", join(RAIZ, ".empaquetado")]);
    console.log("\n✓ El Worker compila y empaqueta. No se publicó nada.");
  } else {
    const faltantes = ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID"].filter((n) => !(process.env[n] ?? "").trim());
    if (faltantes.length > 0) fallar(`Faltan secretos en GitHub: ${faltantes.join(", ")}. Están descritos en docs/09-cuentas-y-secretos.md`);

    const identificador = asegurarBase();
    writeFileSync(CONFIGURACION, JSON.stringify(configuracionDeDespliegue(base, identificador, process.env.VERSION), null, 2));

    console.log("\n→ Migraciones de la base");
    wrangler(["d1", "migrations", "apply", BASE, "--remote", "--config", CONFIGURACION]);

    const { presentes, faltan } = secretosDeAcceso(process.env);
    let llaveSinConfirmar = false;
    if (faltan.length === 0) {
      const tiene = workerTieneLlave(base.name);
      if (tiene === false) {
        console.log("\n→ Primera vez con el acceso configurado: se genera la llave de sesiones.");
        presentes[LLAVE_DE_SESIONES] = nuevaLlave();
      } else if (tiene === null) {
        llaveSinConfirmar = true;
        console.log("\n! No se pudo consultar los secretos del Worker. No se genera la llave de sesiones en este despliegue.");
      }
    }
    const argumentos = ["deploy", "--config", CONFIGURACION];
    if (Object.keys(presentes).length > 0) {
      writeFileSync(SECRETOS, JSON.stringify(presentes), { mode: 0o600 });
      argumentos.push("--secrets-file", SECRETOS);
    }

    console.log("\n→ Publicación del Worker");
    wrangler(argumentos);

    if (faltan.length > 0) {
      console.log(`\n✓ Publicado y CERRADO: nadie puede entrar todavía. Faltan en GitHub: ${faltan.join(", ")}. Ver docs/10-despliegue-y-acceso.md`);
    } else if (llaveSinConfirmar) {
      console.log("\n✓ Publicado. No se pudo confirmar la llave de sesiones: si la dirección muestra «Acceso sin configurar», lance el flujo otra vez.");
    } else {
      console.log("\n✓ Publicado con el inicio de sesión configurado. Solo entran los correos de ALLOWED_EMAILS.");
    }
  }
} finally {
  rmSync(SECRETOS, { force: true });
  rmSync(CONFIGURACION, { force: true });
}
