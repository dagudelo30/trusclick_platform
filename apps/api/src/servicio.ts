// Conexión con un servicio que se autoriza en su página (DropKiller, Dropi): se aprueba una vez y después la
// plataforma renueva el permiso sola. Cada servicio dice su dirección, qué consultas usa y cómo se comprueba.
//
// El permiso de renovación cambia en cada uso, y usar uno viejo puede anular la conexión completa. De ahí las
// tres reglas: solo renueva quien tiene el candado, el permiso nuevo se guarda antes de usarlo, y nadie más
// (ni GitHub Actions ni otro proceso) lee ni renueva este permiso.
import { cifrar, descifrar, huella, llaveValida } from "./cifrado";
import { abrirSesion } from "./mcp";
import { ahora, anular, canjear, descubrir, direccionSegura, ErrorConexion, prepararAutorizacion, registrar, renovar, type Buscar, type Cliente, type Codigo, type Pendiente, type Permisos, type Servidor } from "./oauth";
import type { Env } from "./tipos";

const MARGEN = 120; // segundos: se renueva un poco antes de que venza
const CANDADO = 90;
const PLAZO_AUTORIZACION = 600;

export type Origen = "diaria" | "manual" | "conexion";
export interface Revision { fecha: string; ok: boolean; origen: Origen; codigo: Codigo | null; plan: string | null; usadas: number | null; tope: number | null; nota?: string | null }
export interface Consultas { consultar(herramienta: string, argumentos?: Record<string, unknown>): Promise<unknown> }
export interface Servicio {
  fuente: string;
  nombre: string;
  mcp: string;
  /** Otra dirección, solo para probar en el computador. */
  local: (env: Env) => string | undefined;
  /** Las únicas herramientas que la plataforma usa. Todas son de consulta. */
  permitidas: ReadonlySet<string>;
  /** Lee las respuestas que no vienen en JSON. */
  leer?: (texto: string) => unknown;
  /** Una consulta barata que demuestra que el permiso sirve. Anota en la revisión lo que se pueda mostrar. */
  comprobar: (consultas: Consultas, revision: Revision) => Promise<void>;
}

interface Datos extends Permisos { servidor: Servidor; cliente: Cliente }
interface Fila { estado: "conectada" | "vencida"; datos: string; renovable: number; conectada_por: string; conectada_en: string; renovada_en: string | null }

const porDefecto: Buscar = (direccion, opciones) => fetch(direccion, opciones);
const dormir = (ms: number) => new Promise((listo) => setTimeout(listo, ms));
const fecha = () => new Date().toISOString();

function llaveDe(env: Env): string {
  if (!llaveValida(env.LLAVE_CONEXIONES)) throw new ErrorConexion("sin_llave");
  return env.LLAVE_CONEXIONES;
}

export function crearServicio(servicio: Servicio) {
  const { fuente: FUENTE, nombre } = servicio;

  /** Otra dirección solo se acepta si es local: sirve para probar contra un servicio simulado. */
  function direccionMcp(env: Env): string {
    const otra = direccionSegura(servicio.local(env));
    return otra?.startsWith("http://") ? otra : servicio.mcp;
  }

  const leerFila = (env: Env) =>
    env.DB.prepare("SELECT estado, datos, renovable, conectada_por, conectada_en, renovada_en FROM conexiones WHERE fuente = ?").bind(FUENTE).first<Fila>();

  async function abrir(env: Env, fila: Fila): Promise<Datos> {
    try {
      return await descifrar<Datos>(llaveDe(env), FUENTE, fila.datos);
    } catch (error) {
      if (error instanceof ErrorConexion) throw error;
      throw new ErrorConexion("permiso_vencido", "no se pudo descifrar"); // la llave cambió: hay que conectar de nuevo
    }
  }

  const marcarVencida = (env: Env) => env.DB.prepare("UPDATE conexiones SET estado = 'vencida', ocupada_hasta = 0 WHERE fuente = ?").bind(FUENTE).run();

  // ---------- Autorización ----------

  async function empezar(env: Env, origen: string, correo: string, buscar: Buscar = porDefecto): Promise<string> {
    const llave = llaveDe(env);
    const regreso = `${origen}/api/conexiones/${FUENTE}/regreso`;
    const servidor = await descubrir(buscar, direccionMcp(env));
    const cliente = await registrar(buscar, servidor, regreso);
    const { ir, estado, pendiente } = await prepararAutorizacion(servidor, cliente, regreso);
    await env.DB.prepare("DELETE FROM autorizaciones WHERE vence < ? OR correo = ?").bind(ahora(), correo).run();
    await env.DB.prepare("INSERT INTO autorizaciones (estado, fuente, correo, datos, vence) VALUES (?, ?, ?, ?, ?)")
      .bind(await huella(estado), FUENTE, correo, await cifrar(llave, "autorizacion", pendiente), ahora() + PLAZO_AUTORIZACION).run();
    return ir;
  }

  async function terminar(env: Env, consulta: URLSearchParams, correo: string, buscar: Buscar = porDefecto): Promise<void> {
    const llave = llaveDe(env);
    // Se borra al leerla: una autorización sirve una sola vez, y solo para quien la empezó.
    const fila = await env.DB.prepare("DELETE FROM autorizaciones WHERE estado = ? AND correo = ? RETURNING datos, vence")
      .bind(await huella(consulta.get("state") ?? ""), correo).first<{ datos: string; vence: number }>();
    if (!fila || fila.vence < ahora()) throw new ErrorConexion("autorizacion_vencida");
    const pendiente = await descifrar<Pendiente>(llave, "autorizacion", fila.datos);
    const emisor = consulta.get("iss");
    if (emisor && emisor !== pendiente.servidor.emisor) throw new ErrorConexion("respuesta_inesperada", "otro emisor");
    const codigo = consulta.get("code");
    if (!codigo) throw new ErrorConexion("cancelada");

    const permisos = await canjear(buscar, pendiente, codigo);
    const datos: Datos = { ...permisos, servidor: pendiente.servidor, cliente: pendiente.cliente };
    await env.DB.prepare(
      `INSERT INTO conexiones (fuente, estado, datos, renovable, conectada_por, conectada_en) VALUES (?1, 'conectada', ?2, ?3, ?4, ?5)
       ON CONFLICT (fuente) DO UPDATE SET estado = 'conectada', datos = ?2, renovable = ?3, conectada_por = ?4, conectada_en = ?5, renovada_en = NULL, ocupada_hasta = 0`,
    ).bind(FUENTE, await cifrar(llave, FUENTE, datos), permisos.renovacion ? 1 : 0, correo, fecha()).run();
  }

  async function desconectar(env: Env, buscar: Buscar = porDefecto): Promise<void> {
    const fila = await env.DB.prepare("DELETE FROM conexiones WHERE fuente = ? RETURNING datos").bind(FUENTE).first<Fila>();
    if (!fila) return;
    const datos = await abrir(env, fila).catch(() => null);
    if (datos) await anular(buscar, datos.servidor, datos.cliente, datos.renovacion ?? datos.acceso);
  }

  // ---------- Permiso vigente ----------

  async function guardarPermisos(env: Env, anteriores: string, datos: Datos): Promise<void> {
    const cifrado = await cifrar(llaveDe(env), FUENTE, datos);
    for (let intento = 1; ; intento++) {
      try {
        // La condición evita pisar una conexión hecha de nuevo mientras se renovaba la anterior.
        await env.DB.prepare("UPDATE conexiones SET datos = ?, renovable = 1, renovada_en = ?, ocupada_hasta = 0 WHERE fuente = ? AND datos = ?")
          .bind(cifrado, fecha(), FUENTE, anteriores).run();
        return;
      } catch {
        // El permiso anterior ya no sirve: perder el nuevo obligaría a conectar otra vez. Se insiste.
        if (intento === 4) throw new ErrorConexion("base");
        await dormir(300 * intento);
      }
    }
  }

  async function permisoVigente(env: Env, buscar: Buscar, forzar: boolean): Promise<string> {
    const vista = await leerFila(env);
    if (!vista) throw new ErrorConexion("sin_conectar");
    if (vista.estado === "vencida") throw new ErrorConexion("permiso_vencido");
    const actuales = await abrir(env, vista);
    if (!forzar && actuales.vence > ahora() + MARGEN) return actuales.acceso;
    if (!actuales.renovacion) throw new ErrorConexion("sin_renovacion");

    const tomada = await env.DB.prepare("UPDATE conexiones SET ocupada_hasta = ? WHERE fuente = ? AND estado = 'conectada' AND ocupada_hasta < ? RETURNING datos")
      .bind(ahora() + CANDADO, FUENTE, ahora()).first<{ datos: string }>();
    if (!tomada || tomada.datos !== vista.datos) {
      // Otra solicitud está renovando o acaba de hacerlo: se usa el permiso que ella dejó.
      if (tomada) await env.DB.prepare("UPDATE conexiones SET ocupada_hasta = 0 WHERE fuente = ?").bind(FUENTE).run();
      for (let espera = 0; espera < 10; espera++) {
        const fila = await leerFila(env);
        if (fila?.estado !== "conectada") throw new ErrorConexion(fila ? "permiso_vencido" : "sin_conectar");
        if (fila.datos !== vista.datos) return (await abrir(env, fila)).acceso;
        await dormir(500);
      }
      throw new ErrorConexion("ocupada");
    }

    let nuevos: Permisos;
    try {
      const pedir = () => renovar(buscar, actuales.servidor, actuales.cliente, actuales.renovacion as string);
      // Si la respuesta se pierde, se reintenta una vez enseguida: es lo que admite el margen de estos servicios.
      nuevos = await pedir().catch((error: unknown) => {
        if (error instanceof ErrorConexion && error.codigo === "sin_respuesta") return dormir(1000).then(pedir);
        throw error;
      });
    } catch (error) {
      if (error instanceof ErrorConexion && error.codigo === "permiso_vencido") await marcarVencida(env);
      else await env.DB.prepare("UPDATE conexiones SET ocupada_hasta = 0 WHERE fuente = ?").bind(FUENTE).run();
      throw error;
    }
    await guardarPermisos(env, vista.datos, { ...actuales, ...nuevos });
    return nuevos.acceso;
  }

  /** Sesión lista para consultar. Con «renovarPermiso», estrena permiso aunque el actual siga vigente. */
  async function conectar(env: Env, { buscar = porDefecto, renovarPermiso = false } = {}): Promise<Consultas> {
    const direccion = direccionMcp(env);
    const sesion = await abrirSesion(buscar, direccion, await permisoVigente(env, buscar, renovarPermiso), servicio.leer).catch(async (error: unknown) => {
      if (renovarPermiso || !(error instanceof ErrorConexion) || error.codigo !== "rechazada") throw error;
      return abrirSesion(buscar, direccion, await permisoVigente(env, buscar, true), servicio.leer);
    });
    return {
      consultar(herramienta, argumentos) {
        if (!servicio.permitidas.has(herramienta)) throw new Error(`La plataforma no usa la herramienta ${herramienta}`);
        return sesion.llamar(herramienta, argumentos);
      },
    };
  }

  // ---------- Revisión: renovar de verdad y preguntar por la cuenta ----------

  /** Devuelve null si nunca se ha conectado. */
  async function revisar(env: Env, origen: Origen, buscar: Buscar = porDefecto): Promise<Revision | null> {
    if (!(await leerFila(env))) return null;
    const revision: Revision = { fecha: fecha(), ok: false, origen, codigo: null, plan: null, usadas: null, tope: null };
    try {
      await servicio.comprobar(await conectar(env, { buscar, renovarPermiso: true }), revision);
      revision.ok = true;
    } catch (error) {
      revision.codigo = error instanceof ErrorConexion ? error.codigo : "base";
      console.warn(`Revisión de ${nombre}: ${error instanceof ErrorConexion ? error.message : "error interno"}`);
    }
    const { fecha: inicio, ok, ...detalle } = revision;
    await env.DB.prepare("INSERT INTO ejecuciones (fuente, inicio, fin, estado, mensaje) VALUES (?, ?, ?, ?, ?)")
      .bind(FUENTE, inicio, fecha(), ok ? "ok" : "fallo", JSON.stringify({ tipo: "revision", ...detalle })).run();
    if (ok) await env.DB.prepare("UPDATE fuentes SET estado = 'ok', ultima_ok = ? WHERE fuente = ?").bind(inicio, FUENTE).run();
    else await env.DB.prepare("UPDATE fuentes SET estado = 'fallo' WHERE fuente = ?").bind(FUENTE).run();
    return revision;
  }

  async function resumen(env: Env) {
    const fila = await leerFila(env);
    const { results } = await env.DB.prepare(
      "SELECT inicio, estado, mensaje FROM ejecuciones WHERE fuente = ? AND json_extract(mensaje, '$.tipo') = 'revision' ORDER BY id DESC LIMIT 60",
    ).bind(FUENTE).all<{ inicio: string; estado: string; mensaje: string }>();
    const revisiones = results.map((r): Revision => {
      const { tipo: _, ...detalle } = JSON.parse(r.mensaje) as { tipo: string } & Omit<Revision, "fecha" | "ok">;
      return { fecha: r.inicio, ok: r.estado === "ok", ...detalle };
    });
    // Días seguidos de esta conexión: las diarias sin fallar, contadas hacia atrás.
    const diarias = revisiones.filter((r) => r.origen === "diaria" && fila && r.fecha >= fila.conectada_en);
    const corte = diarias.findIndex((r) => !r.ok);
    return {
      estado: fila ? fila.estado : llaveValida(env.LLAVE_CONEXIONES) ? "sin_conectar" : "sin_llave",
      renovable: fila ? fila.renovable === 1 : null,
      conectada_por: fila?.conectada_por ?? null,
      conectada_en: fila?.conectada_en ?? null,
      renovada_en: fila?.renovada_en ?? null,
      dias_seguidos: corte === -1 ? diarias.length : corte,
      revisiones: revisiones.slice(0, 10),
    };
  }

  return { empezar, terminar, desconectar, conectar, revisar, resumen, nombre };
}
export type Conector = ReturnType<typeof crearServicio>;
