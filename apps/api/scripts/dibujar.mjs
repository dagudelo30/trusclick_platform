#!/usr/bin/env node
// Dibuja con ChatGPT lo que se encargó en el taller. Lo corre GitHub Actions (.github/workflows/imagenes.yml), en
// tres pasos separados para que Codex nunca tenga cerca los secretos de Cloudflare:
//
//   preparar   lee la base: el permiso vigente y los encargos pendientes. Los deja en una carpeta temporal.
//   dibujar    corre Codex, una vez por encargo. No recibe ningún secreto en su entorno.
//   guardar    sube el permiso renovado y las imágenes. Corre siempre, aunque el paso anterior falle: si se pierde
//              el permiso renovado hay que volver a iniciar sesión.
//
// El registro solo dice cuántas salieron y por qué falló alguna; nunca productos, instrucciones ni permisos.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { argumentosDe, entregar, erroresDe, guardarPermiso, instruccionPara, motivoDe, permisoVigente, tomarEncargos } from "./chatgpt.mjs";
import { BASE, identificadorDe } from "./despliegue.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { imagenes: CONFIG } = JSON.parse(readFileSync(join(RAIZ, "..", "web", "src", "data", "config.generated.json"), "utf8"));
const TALLER = join(process.env.RUNNER_TEMP || fallar("Falta RUNNER_TEMP"), "taller");
const HOGAR = join(TALLER, "codex"); // aquí vive auth.json
const LISTA = join(TALLER, "encargos.json");
const RESULTADOS = join(TALLER, "resultados");
const PERMISO = join(HOGAR, "auth.json");
const PERMISO_ANTES = join(TALLER, "permiso-antes.json");

function fallar(mensaje) {
  console.error(`✕ ${mensaje}`);
  process.exit(1);
}

async function cloudflare(ruta, cuerpo) {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/d1/database${ruta}`, {
    method: cuerpo ? "POST" : "GET",
    headers: { authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`, "content-type": "application/json" },
    body: cuerpo && JSON.stringify(cuerpo),
  });
  const respuesta = await r.json().catch(() => null);
  if (!r.ok || !respuesta?.success) throw new Error(`Cloudflare respondió ${r.status} (${(respuesta?.errors ?? []).map((e) => e.code).join(", ") || "sin código"})`);
  return respuesta.result;
}
async function conectarBase() {
  const id = identificadorDe(await cloudflare(`?name=${BASE}`));
  if (!id) throw new Error(`No existe la base «${BASE}»`);
  return async (sql, params = []) => (await cloudflare(`/${id}/query`, { sql, params }))[0]?.results ?? [];
}

async function preparar() {
  const semilla = process.env.CHATGPT_AUTH ?? "";
  if (!semilla.trim()) fallar("Falta el secreto CHATGPT_AUTH. Los pasos están en docs/12-imagenes-con-chatgpt.md");
  const consultar = await conectarBase();
  const permiso = await permisoVigente(consultar, semilla);
  const encargos = await tomarEncargos(consultar);
  rmSync(TALLER, { recursive: true, force: true });
  for (const carpeta of [HOGAR, RESULTADOS]) mkdirSync(carpeta, { recursive: true, mode: 0o700 });
  writeFileSync(LISTA, JSON.stringify(encargos), { mode: 0o600 });
  if (permiso) for (const archivo of [PERMISO, PERMISO_ANTES]) writeFileSync(archivo, permiso, { mode: 0o600 });
  console.log(`Encargos por hacer: ${encargos.length}.${permiso ? "" : " El permiso de ChatGPT no sirve: hay que volver a iniciar sesión."}`);
}

function correrCodex(instruccion, foto) {
  const carpeta = join(TALLER, "vacia");
  mkdirSync(carpeta, { recursive: true });
  const { PATH, HOME } = process.env;
  const r = spawnSync("codex", argumentosDe({ carpeta, foto }), {
    input: instruccion,
    env: { PATH, HOME, CODEX_HOME: HOGAR }, // nada más: ni los secretos ni las variables de GitHub
    encoding: "utf8",
    timeout: CONFIG.chatgpt.minutos_por_imagen * 60_000,
    maxBuffer: 256 * 1024 * 1024,
  });
  return { salida: r.stdout ?? "", tarde: r.error?.code === "ETIMEDOUT", ausente: r.error?.code === "ENOENT" };
}

const DIBUJOS = join(HOGAR, "generated_images");
const dibujada = () => (existsSync(DIBUJOS) ? readdirSync(DIBUJOS, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && f.name.endsWith(".png")).map((f) => join(f.parentPath, f.name)) : []);

/** Más liviana, para que quepa en la base: el mismo tamaño y formato que usa la pantalla. */
async function comprimir(archivo) {
  const { default: sharp } = await import("sharp");
  for (const quality of [86, 70, 50]) {
    const datos = await sharp(archivo).rotate().resize(1440, 1440, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#fff" }).webp({ quality }).toBuffer();
    if (datos.length < 1_000_000) return `data:image/webp;base64,${datos.toString("base64")}`;
  }
  return null;
}

async function dibujar() {
  const encargos = JSON.parse(readFileSync(LISTA, "utf8"));
  const conPermiso = existsSync(PERMISO);
  if (encargos.length === 0) {
    // Cada semana, un saludo: así Codex renueva el permiso aunque nadie haya pedido imágenes.
    if (process.env.GITHUB_EVENT_NAME === "schedule" && conPermiso) console.log(erroresDe(correrCodex("Reply with the single word OK.").salida) || "Permiso revisado.");
    return;
  }
  let hechas = 0;
  let cortar = conPermiso ? null : "permiso_chatgpt"; // sin cupo o sin permiso, las demás fallarían igual
  for (const [n, e] of encargos.entries()) {
    let resultado = { codigo: cortar };
    if (!cortar) {
      rmSync(DIBUJOS, { recursive: true, force: true });
      const foto = e.foto ? join(TALLER, `foto-${e.id}.jpg`) : null;
      if (foto) writeFileSync(foto, Buffer.from(e.foto.slice(e.foto.indexOf(",") + 1), "base64"));
      const formato = CONFIG.formatos.find((f) => f.clave === e.formato) ?? CONFIG.formatos[0];
      const inicio = Date.now();
      const { salida, tarde, ausente } = correrCodex(instruccionPara({ escena: e.escena, formato, conFoto: Boolean(foto) }), foto);
      if (ausente) fallar("No se encontró Codex en este ejecutor");
      const archivo = dibujada().at(-1);
      const errores = erroresDe(salida);
      const datos = archivo ? await comprimir(archivo).catch(() => null) : null;
      resultado = datos ? { datos, segundos: Math.round((Date.now() - inicio) / 1000) } : { codigo: tarde ? "chatgpt_tarde" : motivoDe(errores) };
      if (!datos && errores) console.log(`Codex dijo: ${errores}`);
      if (["cupo_chatgpt", "permiso_chatgpt"].includes(resultado.codigo)) cortar = resultado.codigo;
    }
    writeFileSync(join(RESULTADOS, `${e.id}.json`), JSON.stringify(resultado));
    if (resultado.datos) hechas++;
    console.log(`Imagen ${n + 1} de ${encargos.length}: ${resultado.datos ? "lista" : resultado.codigo}`);
  }
  if (hechas === 0) process.exitCode = 1;
}

async function guardar() {
  if (!existsSync(LISTA)) return console.log("No hay nada que guardar.");
  const consultar = await conectarBase();
  // Primero el permiso: es lo único que no se puede volver a hacer.
  if (existsSync(PERMISO) && readFileSync(PERMISO, "utf8") !== readFileSync(PERMISO_ANTES, "utf8")) {
    console.log((await guardarPermiso(consultar, process.env.CHATGPT_AUTH ?? "", readFileSync(PERMISO, "utf8"))) ? "Permiso renovado y guardado." : "El permiso quedó en un estado raro y no se guardó.");
  }
  let listas = 0;
  for (const { id } of JSON.parse(readFileSync(LISTA, "utf8"))) {
    const archivo = join(RESULTADOS, `${id}.json`);
    if (await entregar(consultar, id, existsSync(archivo) ? JSON.parse(readFileSync(archivo, "utf8")) : { codigo: "chatgpt_fallo" })) listas++;
  }
  rmSync(TALLER, { recursive: true, force: true });
  console.log(`Imágenes guardadas: ${listas}.`);
}

const pasos = { preparar, dibujar, guardar };
const paso = pasos[process.argv[2]] ?? fallar("Uso: node scripts/dibujar.mjs preparar|dibujar|guardar");
await paso().catch((error) => fallar(error instanceof Error ? error.message : "Falló sin explicación"));
