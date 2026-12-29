import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { baseReal } from "./base-de-prueba.mjs";
import { cifrar, descifrar } from "./cifrado";
import { conectar, resumen, revisar } from "./dropkiller";
import { crearFalso, type Falso } from "./dropkiller-de-prueba.mjs";
import { crearApp } from "./index";
import { direccionSegura, type Buscar } from "./oauth";
import { CONFIGURADO, crearEmisor, entorno, pedir, type Emisor } from "./pruebas";
import type { Env } from "./tipos";

const LLAVE = "llave-de-prueba-0123456789-0123456789";
const RUTA = "/api/conexiones/dropkiller";

let emisor: Emisor;
let sesion: string;
let falso: Falso;
let buscar: Buscar;
let app: ReturnType<typeof crearApp>;
let env: Env;
beforeAll(async () => {
  emisor = await crearEmisor();
  sesion = await emisor.sesion();
});
beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  falso = crearFalso();
  buscar = (direccion, opciones) => falso.atender(new Request(direccion, opciones));
  app = crearApp({ llaves: emisor.llaves, buscar });
  env = entorno({ ...CONFIGURADO, LLAVE_CONEXIONES: LLAVE, DB: baseReal() }).env;
});

const enviar = (accion: string, quien: string | undefined = sesion, tipo = "application/json") =>
  app.request(new Request(pedir(`${RUTA}/${accion}`, quien), { method: "POST", body: "{}", headers: { "content-type": tipo, ...(quien ? { "cf-access-jwt-assertion": quien } : {}) } }), {}, env);
const volver = (direccion: string, quien = sesion) => app.request(pedir(new URL(direccion).pathname + new URL(direccion).search, quien), {}, env);
const empezar = async () => ((await (await enviar("conectar")).json()) as { ir: string }).ir;
const estado = async () => (await (await app.request(pedir(RUTA, sesion), {}, env)).json()) as Awaited<ReturnType<typeof resumen>>;
const conectarTodo = async () => volver(falso.aprobar(await empezar()));
const fila = () => env.DB.prepare("SELECT * FROM conexiones").bind().first<{ datos: string; estado: string; ocupada_hasta: number }>();

describe("conectar", () => {
  it("se registra, pide permiso de renovación, vuelve y comprueba que renueva", async () => {
    expect((await estado()).estado).toBe("sin_conectar");
    const ir = new URL(await empezar());
    expect(ir.origin + ir.pathname).toBe("https://clerk.ejemplo.test/oauth/authorize");
    expect(ir.searchParams.get("resource")).toBe("https://app.dropkiller.com/api/mcp");
    expect(ir.searchParams.get("scope")).toBe("profile email offline_access");
    expect(falso.visto.registros[0]).toMatchObject({ redirect_uris: ["https://control.ejemplo.workers.dev/api/conexiones/dropkiller/regreso"], token_endpoint_auth_method: "none" });

    const r = await volver(falso.aprobar(ir.href));
    expect([r.status, r.headers.get("location")]).toEqual([303, "/data-center?conexion=ok"]);
    expect(falso.visto.renovaciones).toBe(1); // no basta con conectar: se prueba la renovación enseguida
    const e = await estado();
    expect(e).toMatchObject({ estado: "conectada", renovable: true, conectada_por: "socio@ejemplo.test", dias_seguidos: 0 });
    expect(e.revisiones).toMatchObject([{ ok: true, origen: "conexion", plan: "ADVANCED", usadas: 412, tope: 10_000 }]);
  });

  it("no deja legible ningún permiso, ni el correo de la cuenta de DropKiller", async () => {
    await conectarTodo();
    const guardado = JSON.stringify([await fila(), await env.DB.prepare("SELECT * FROM ejecuciones").bind().all()]);
    const respuesta = JSON.stringify(await estado());
    for (const texto of ["acceso-", "renovacion-", "cliente-", "duena@", "user_inventado"]) {
      expect(guardado).not.toContain(texto);
      expect(respuesta).not.toContain(texto);
    }
  });

  it("el regreso sirve una vez, solo a quien lo empezó y antes de diez minutos", async () => {
    const ajena = falso.aprobar(await empezar());
    expect((await volver(ajena, await emisor.sesion({ correo: "otra.socia@ejemplo.test" }))).headers.get("location")).toContain("autorizacion_vencida");
    expect((await volver(ajena)).headers.get("location")).toContain("conexion=ok");
    expect((await volver(ajena)).headers.get("location")).toContain("autorizacion_vencida");

    const tarde = falso.aprobar(await empezar());
    await env.DB.prepare("UPDATE autorizaciones SET vence = 1").bind().run();
    expect((await volver(tarde)).headers.get("location")).toContain("autorizacion_vencida");
    expect((await volver(`https://x.test${RUTA}/regreso?code=robado&state=inventado`)).headers.get("location")).toContain("autorizacion_vencida");
  });

  it("si la persona cancela, no queda conectada", async () => {
    const q = new URL(await empezar()).searchParams.get("state");
    expect((await volver(`https://x.test${RUTA}/regreso?error=access_denied&state=${q}`)).headers.get("location")).toContain("cancelada");
    expect((await estado()).estado).toBe("sin_conectar");
  });

  it("dice con claridad qué falta del lado de DropKiller o de la plataforma", async () => {
    const codigo = async () => ((await (await enviar("conectar")).json()) as { codigo: string }).codigo;
    falso.caso.sinRegistro = true;
    expect(await codigo()).toBe("sin_registro");
    falso.caso.sinPkce = true;
    expect(await codigo()).toBe("sin_pkce");
    falso.caso.caido = true;
    expect(await codigo()).toBe("sin_respuesta");
    env.LLAVE_CONEXIONES = "corta";
    expect(await codigo()).toBe("sin_llave");
    expect((await estado()).estado).toBe("sin_llave");
  });

  it("avisa si la cuenta no tiene plan o no entrega permiso de renovación", async () => {
    falso.caso.sinPlan = true;
    expect((await conectarTodo()).headers.get("location")).toContain("sin_plan");
    falso.caso.sinPlan = false;
    falso.caso.sinRenovacion = true;
    expect((await conectarTodo()).headers.get("location")).toContain("sin_renovacion");
    expect(await estado()).toMatchObject({ estado: "conectada", renovable: false });
  });
});

describe("permiso que se renueva solo", () => {
  it("cada día estrena permiso y cuenta los días seguidos", async () => {
    await conectarTodo();
    for (let dia = 1; dia <= 5; dia++) {
      expect(await revisar(env, "diaria", buscar)).toMatchObject({ ok: true });
      falso.caso.sse = dia % 2 === 0; // respuestas en SSE y en JSON
    }
    expect(falso.visto.renovaciones).toBe(6);
    expect((await estado()).dias_seguidos).toBe(5);
    falso.caso.caido = true;
    await revisar(env, "diaria", buscar);
    falso.caso.caido = false;
    await revisar(env, "diaria", buscar);
    expect(await estado()).toMatchObject({ estado: "conectada", dias_seguidos: 1 }); // una caída no rompe la conexión
  }, 15_000);

  it("mientras el permiso está vigente no lo gasta", async () => {
    await conectarTodo();
    const antes = falso.visto.renovaciones;
    await (await conectar(env, { buscar })).consultar("whoami");
    expect(falso.visto.renovaciones).toBe(antes);
  });

  it("varias solicitudes a la vez renuevan una sola vez y ninguna falla", async () => {
    await conectarTodo();
    const antes = falso.visto.renovaciones;
    const todas = await Promise.all(Array.from({ length: 5 }, () => conectar(env, { buscar, renovarPermiso: true })));
    expect(todas).toHaveLength(5);
    expect(falso.visto.renovaciones).toBe(antes + 1);
    expect(falso.caso.anulada).toBe(false);
  });

  it("si se pierde la respuesta, reintenta una vez; con margen se recupera", async () => {
    await conectarTodo();
    Object.assign(falso.caso, { perderRespuesta: 1, margen: true });
    expect(await revisar(env, "diaria", buscar)).toMatchObject({ ok: true });
    Object.assign(falso.caso, { perderRespuesta: 1, margen: false });
    expect(await revisar(env, "diaria", buscar)).toMatchObject({ ok: false, codigo: "permiso_vencido" });
  });

  it("si DropKiller anula el permiso, queda vencida, no insiste y se puede conectar de nuevo", async () => {
    await conectarTodo();
    falso.caso.anulada = true;
    expect(await revisar(env, "diaria", buscar)).toMatchObject({ ok: false, codigo: "permiso_vencido" });
    expect((await estado()).estado).toBe("vencida");
    const antes = falso.visto.sinEncabezado;
    await revisar(env, "diaria", buscar);
    expect(falso.visto.sinEncabezado).toBe(antes);
    expect((await conectarTodo()).headers.get("location")).toContain("conexion=ok");
    expect(await estado()).toMatchObject({ estado: "conectada", dias_seguidos: 0 });
  });

  it("insiste si la base falla justo al guardar el permiso nuevo", async () => {
    await conectarTodo();
    const real = env.DB;
    let fallas = 2;
    env.DB = { prepare: (sql: string) => {
      if (sql.startsWith("UPDATE conexiones SET datos") && fallas-- > 0) throw new Error("D1_ERROR");
      return real.prepare(sql);
    } } as unknown as D1Database;
    expect(await revisar(env, "diaria", buscar)).toMatchObject({ ok: true });
    env.DB = real;
    expect(await revisar(env, "diaria", buscar)).toMatchObject({ ok: true });
  });

  it("si cambia la llave, pide conectar de nuevo en lugar de fallar sin explicación", async () => {
    await conectarTodo();
    env.LLAVE_CONEXIONES = `${LLAVE}-otra`;
    expect(await revisar(env, "diaria", buscar)).toMatchObject({ ok: false, codigo: "permiso_vencido" });
  });

  it("sin conexión, la revisión diaria no hace nada", async () => {
    expect(await revisar(env, "diaria", buscar)).toBeNull();
    expect((await estado()).revisiones).toEqual([]);
  });
});

describe("límites", () => {
  it("solo se pueden usar herramientas de consulta", async () => {
    await conectarTodo();
    const c = await conectar(env, { buscar });
    for (const prohibida of ["save_item", "request_live_research", "track_advertiser"]) expect(() => c.consultar(prohibida)).toThrow(/no usa la herramienta/);
  });

  it("sin sesión autorizada no se ve, no se conecta y no se desconecta", async () => {
    await conectarTodo();
    const extrano = await emisor.sesion({ correo: "extrano@correo-publico.test" });
    expect((await app.request(pedir(RUTA, extrano), {}, env)).status).toBe(403);
    for (const accion of ["conectar", "revisar", "desconectar"]) expect((await enviar(accion, extrano)).status).toBe(403);
    expect((await volver(`https://x.test${RUTA}/regreso?code=a&state=b`, extrano)).status).toBe(403);
    expect((await estado()).estado).toBe("conectada");
  });

  it("otra página web no puede conectar ni desconectar con la sesión del socio", async () => {
    await conectarTodo();
    for (const accion of ["conectar", "revisar", "desconectar"]) expect((await enviar(accion, sesion, "text/plain")).status).toBe(415);
    expect((await estado()).estado).toBe("conectada");
  });

  it("desconectar borra el permiso y avisa a DropKiller", async () => {
    await conectarTodo();
    expect(await (await enviar("desconectar")).json()).toMatchObject({ estado: "sin_conectar" });
    expect(await fila()).toBeNull();
    expect(falso.visto.revocados).toBe(1);
  });

  it("si la base no responde lo dice, sin detalles internos", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    env.DB = { prepare: () => { throw new Error("D1_ERROR: detalle interno"); } } as unknown as D1Database;
    const r = await app.request(pedir(RUTA, sesion), {}, env);
    expect([r.status, await r.json()]).toEqual([503, { codigo: "base" }]);
  });

  it("solo acepta direcciones https; http queda para el computador", () => {
    expect(direccionSegura("https://a.test/x")).toBe("https://a.test/x");
    expect(direccionSegura("http://localhost:9000/")).toBe("http://localhost:9000/");
    for (const mala of ["http://a.test", "javascript:alert(1)", "", null, 3]) expect(direccionSegura(mala)).toBeNull();
  });
});

describe("cifrado", () => {
  it("abre lo suyo y rechaza otra llave, otro uso o un texto alterado", async () => {
    const texto = await cifrar(LLAVE, "a", { x: "ñ" });
    expect(await descifrar(LLAVE, "a", texto)).toEqual({ x: "ñ" });
    expect(await cifrar(LLAVE, "a", { x: "ñ" })).not.toBe(texto);
    const alterado = texto.slice(0, -2) + (texto.endsWith("AA") ? "BB" : "AA");
    for (const [llave, uso, valor] of [[`${LLAVE}x`, "a", texto], [LLAVE, "b", texto], [LLAVE, "a", alterado], [LLAVE, "a", ""]] as const) {
      await expect(descifrar(llave, uso, valor)).rejects.toThrow();
    }
  });
});
