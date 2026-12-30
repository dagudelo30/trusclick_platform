// Campañas de Meta: escribir los anuncios, crear la campaña en pausa y leer cómo le va. Nada de aquí enciende una
// campaña ni le sube el presupuesto: eso lo hace una persona en el administrador de anuncios.
import { Hono } from "hono";
import { ANUNCIOS, APP_CERRADA, DESCRIPCION, ETIQUETAS, fechaDeSalida, leerAnuncios, mensajesDeAnuncios, nombreDeAnuncio, salidaDe, seguro, type Anuncio, type Campana, type EstadoDeCampana, type Resultados } from "../../web/src/lib/anuncios";
import { ESCRITOR } from "../../web/src/lib/escritor";
import type { Ficha } from "../../web/src/lib/pagina";
import { dropi, encontrar, leerProducto } from "./dropi";
import { pedirAMeta, type CodigoMeta, type RespuestaDeMeta } from "./meta";
import type { Buscar } from "./oauth";
import { estadoDe, pedirAOpenRouter } from "./openrouter";
import { direccionDeLaTienda, guardarVendedor, leerAjustes } from "./rutas-tienda";
import type { Env, Variables } from "./tipos";

const SIN_CACHE = { "cache-control": "no-store" };
const NUMERO = /^\d{5,25}$/;
const FORMA = 2; // 2: presupuesto en la campaña, salida programada y atribución a un día del clic
const CREANDO_VENCE = 3 * 60_000; // si el Worker murió a mitad de camino, pasado esto se puede seguir

export interface ConexionMeta { cuenta: string; pagina: string; pixel: string; instagram: string | null }
interface EnMeta { campana?: string; conjunto?: string; imagenes?: Record<string, string>; creativos?: Record<string, string>; anuncios?: Record<string, string>; intentos?: number;
  /** Con qué forma se creó. Las que quedaron a medias con una forma vieja se arman de nuevo. */
  forma?: number; salida?: string; anteriores?: string[] }
interface Fila { id: number; pagina: number; nombre: string; anuncios: string; presupuesto: number; cpa_maximo: number; estado: EstadoDeCampana; meta: string; aviso: string | null; resultados: string | null; revisada: string | null; fecha: string }

class FalloMeta extends Error {
  constructor(readonly codigo: CodigoMeta | "presupuesto_distinto", readonly detalle = "") {
    super(codigo);
  }
}
const exigir = (r: RespuestaDeMeta): Record<string, unknown> => {
  if ("codigo" in r) throw new FalloMeta(r.codigo, r.detalle);
  return r.cuerpo;
};
const lista = (x: unknown): Record<string, unknown>[] => (Array.isArray(x) ? (x as Record<string, unknown>[]) : []);
const datosDe = (x: unknown): Record<string, unknown>[] => lista((x as { data?: unknown } | undefined)?.data);

// ---------- Conexión: qué cuenta, qué página y qué pixel ----------

export async function leerConexion(env: Env): Promise<ConexionMeta | null> {
  const fila = await env.DB.prepare("SELECT valor FROM parametros WHERE clave = 'meta' ORDER BY version DESC LIMIT 1").bind().first<{ valor: string }>();
  return fila ? (JSON.parse(fila.valor) as ConexionMeta) : null;
}

/** Lo que el token alcanza a ver. Si una parte no se puede leer, esa lista llega vacía y la pantalla lo dice. */
async function opciones(env: Env, buscar: Buscar, pedida: string | null) {
  const cuentas = datosDe(exigir(await pedirAMeta(env, buscar, "me/adaccounts", undefined, { fields: "account_id,name,currency,account_status,min_daily_budget", limit: "50" })))
    .map((c) => ({ id: String(c.account_id), nombre: String(c.name ?? c.account_id), moneda: String(c.currency ?? ""), activa: c.account_status === 1, minimo: Number(c.min_daily_budget) || null }));
  if (cuentas.length === 0) {
    // Sin cuentas no hay nada que escoger. El nombre dice a qué usuario del sistema hay que asignárselas.
    const yo = await pedirAMeta(env, buscar, "me", undefined, { fields: "name" });
    return { cuentas, cuenta: null, paginas: [], pixeles: [], instagram: [], usuario: "codigo" in yo ? null : String(yo.cuerpo.name ?? "") || null };
  }
  const cuenta = cuentas.find((c) => c.id === pedida)?.id ?? (cuentas.length === 1 ? cuentas[0].id : null);
  const leer = async (ruta: string, fields: string) => {
    const r = await pedirAMeta(env, buscar, ruta, undefined, { fields, limit: "50" });
    return "codigo" in r ? [] : datosDe(r.cuerpo).map((x) => ({ id: String(x.id), nombre: String(x.name ?? x.username ?? x.id) }));
  };
  if (!cuenta) return { cuentas, cuenta, paginas: [], pixeles: [], instagram: [] };
  const [paginas, propias, pixeles, instagram] = await Promise.all([leer(`act_${cuenta}/promote_pages`, "id,name"), leer("me/accounts", "id,name"), leer(`act_${cuenta}/adspixels`, "id,name"), leer(`act_${cuenta}/instagram_accounts`, "id,username")]);
  return { cuentas, cuenta, paginas: [...new Map([...paginas, ...propias].map((p) => [p.id, p])).values()], pixeles, instagram };
}

// ---------- Crear ----------

const nombreDe = (f: Fila, salida: string) => `TC-${f.id} | ${fechaDeSalida(salida)} | ${seguro(f.nombre)} | CBO`;

/** Un paso ya hecho no se repite. Si antes hubo una respuesta dudosa, primero se busca por el nombre, que es único. */
async function paso(env: Env, buscar: Buscar, { ya, donde, crear, nombre, prefijo = nombre, saltar = [], datos, buscarAntes }: { ya: string | undefined; donde: string; crear: string; nombre: string; prefijo?: string; saltar?: string[]; datos: Record<string, unknown>; buscarAntes: boolean }): Promise<string> {
  if (ya) return ya;
  if (buscarAntes) {
    const existente = datosDe(exigir(await pedirAMeta(env, buscar, donde, undefined, { fields: "id,name", limit: "100" }))).find((x) => String(x.name).startsWith(prefijo) && !saltar.includes(String(x.id)));
    if (existente) return String(existente.id);
  }
  return String(exigir(await pedirAMeta(env, buscar, crear, { name: nombre, ...datos })).id);
}

async function crearCreativo(env: Env, buscar: Buscar, cx: ConexionMeta, a: Anuncio, nombre: string, imagen: string, enlace: string): Promise<string> {
  let apagadas = [...ANUNCIOS.mejoras_apagadas];
  for (;;) {
    const r = await pedirAMeta(env, buscar, `act_${cx.cuenta}/adcreatives`, {
      name: nombre,
      object_story_spec: {
        page_id: cx.pagina, ...(cx.instagram ? { instagram_user_id: cx.instagram } : {}),
        link_data: { image_hash: imagen, link: enlace, message: a.texto, name: a.titulo, description: DESCRIPCION, call_to_action: { type: ANUNCIOS.boton, value: { link: enlace } } },
      },
      url_tags: ETIQUETAS,
      degrees_of_freedom_spec: { creative_features_spec: Object.fromEntries(apagadas.map((k) => [k, { enroll_status: "OPT_OUT" }])) },
      contextual_multi_ads: { enroll_status: "OPT_OUT" },
    });
    // Meta retira y agrega «mejoras» seguido. Si no reconoce una, nada que apagar: se quita de la lista y se insiste.
    const sobra = "codigo" in r && r.codigo === "meta_rechazo" ? apagadas.find((k) => new RegExp(`\\b${k}\\b`).test(r.detalle ?? "")) : undefined;
    if (!sobra) return String(exigir(r).id);
    apagadas = apagadas.filter((k) => k !== sobra);
  }
}

/** Solo la venta que llega máximo a un día del clic. No se cuenta la de quien vio el anuncio y no lo tocó. */
const ATRIBUCION = [{ event_type: "CLICK_THROUGH", window_days: ANUNCIOS.atribucion_clic_dias }];

async function crearEnMeta(env: Env, buscar: Buscar, f: Fila, cx: ConexionMeta, enlace: string): Promise<{ leido: Resultados; aviso: string | null }> {
  const m = JSON.parse(f.meta) as EnMeta;
  const guardar = () => env.DB.prepare("UPDATE campanas SET meta = ?, actualizado = ? WHERE id = ?").bind(JSON.stringify(m), new Date().toISOString(), f.id).run();
  const buscarAntes = (m.intentos ?? 0) > 0;
  m.intentos = (m.intentos ?? 0) + 1;
  await guardar();
  const cuenta = `act_${cx.cuenta}`;

  // Quedó a medias con otra forma: se arma una campaña nueva y se aprovechan los anuncios que la vieja ya tenga.
  // La vieja se queda en Meta, en pausa; borrarla es de una persona.
  // Si alguien ya le pasó el presupuesto a la campaña en Meta, se sigue con esa misma.
  if (m.campana && m.conjunto && m.forma !== FORMA) {
    const [c, s] = [exigir(await pedirAMeta(env, buscar, m.campana, undefined, { fields: "daily_budget" })), exigir(await pedirAMeta(env, buscar, m.conjunto, undefined, { fields: "start_time" }))];
    if (Number(c.daily_budget) > 0) {
      m.forma = FORMA;
      m.salida = typeof s.start_time === "string" ? s.start_time : undefined;
    }
  }
  if (m.campana && m.forma !== FORMA) {
    if (m.conjunto) {
      const hechos = datosDe(exigir(await pedirAMeta(env, buscar, `${m.conjunto}/ads`, undefined, { fields: "id,name,creative{id}", limit: "100" })));
      for (const a of JSON.parse(f.anuncios) as Anuncio[]) {
        const creativo = (hechos.find((x) => String(x.name).startsWith(`TC-${f.id} | ${a.clave} |`))?.creative as { id?: unknown } | undefined)?.id;
        if (creativo) (m.creativos ??= {})[a.clave] ??= String(creativo);
      }
    }
    m.anteriores = [...(m.anteriores ?? []), m.campana];
    delete m.campana;
    delete m.conjunto;
    delete m.anuncios;
    delete m.salida;
  }
  m.forma = FORMA;
  // Mientras no haya conjunto, la salida se puede mover: retomarla otro día no la deja con una fecha pasada.
  if (!m.salida || (!m.conjunto && Date.parse(m.salida) < Date.now() + 10 * 60_000)) m.salida = salidaDe(new Date());
  const nombre = nombreDe(f, m.salida);
  await guardar();

  // El presupuesto va en la campaña y Meta lo reparte. El conjunto no lleva presupuesto ni estrategia de puja propios.
  m.campana = await paso(env, buscar, { ya: m.campana, buscarAntes, donde: `${cuenta}/campaigns`, crear: `${cuenta}/campaigns`, nombre, prefijo: `TC-${f.id} |`, saltar: m.anteriores, datos: {
    objective: "OUTCOME_SALES", buying_type: "AUCTION", special_ad_categories: [], status: "PAUSED",
    daily_budget: String(f.presupuesto), // el peso no tiene centavos en Meta: va el valor tal cual
    bid_strategy: "LOWEST_COST_WITHOUT_CAP",
  } });
  await guardar();
  const conjunto = {
    campaign_id: m.campana, status: "PAUSED", start_time: m.salida,
    billing_event: "IMPRESSIONS", optimization_goal: "OFFSITE_CONVERSIONS", destination_type: "WEBSITE",
    promoted_object: { pixel_id: cx.pixel, custom_event_type: "PURCHASE" },
    attribution_spec: ATRIBUCION,
    targeting: {
      geo_locations: { countries: ["CO"], location_types: ["home", "recent"] }, excluded_geo_locations: { regions: ANUNCIOS.sin_anunciar.map((r) => ({ key: r.clave })) },
      age_min: ANUNCIOS.edad_minima, age_max: 65, targeting_automation: { advantage_audience: 1 },
    },
  };
  const armarConjunto = (datos: Record<string, unknown>) => paso(env, buscar, { ya: m.conjunto, buscarAntes, donde: `${m.campana}/adsets`, crear: `${cuenta}/adsets`, nombre: `${nombre} | Colombia`, prefijo: `TC-${f.id} |`, datos });
  // Ciclo de vida de los clientes: «Obtener conversiones de todos los públicos». Es lo que Meta hace si no se le dice nada,
  // así que a las cuentas que todavía no aceptan el campo se les crea igual, sin él.
  m.conjunto = await armarConjunto({ ...conjunto, ad_set_goal: { type: 0 } }).catch((e: unknown) => {
    if (e instanceof FalloMeta && e.codigo === "sin_ciclo_de_vida") return armarConjunto(conjunto);
    throw e;
  });
  await guardar();
  const van = (JSON.parse(f.anuncios) as Anuncio[]).filter((a) => a.activo);
  // Mientras Meta no publique la app, los anuncios se pueden crear por fuera, en este mismo conjunto. Si el nombre empieza
  // por el de aquí, se adoptan: así la campaña se sigue desde la plataforma.
  if (buscarAntes) {
    const hechos = datosDe(exigir(await pedirAMeta(env, buscar, `${m.conjunto}/ads`, undefined, { fields: "id,name", limit: "100" })));
    for (const a of van) {
      const suyo = hechos.find((x) => String(x.name).startsWith(`TC-${f.id} | ${a.clave} |`));
      if (suyo) (m.anuncios ??= {})[a.clave] ??= String(suyo.id);
    }
    await guardar();
  }
  const prestados = m.anteriores?.length ? van.some((a) => m.creativos?.[a.clave]) : false;
  const faltan: string[] = [];
  let cerrada: FalloMeta | null = null;
  for (const a of van) {
    if (m.anuncios?.[a.clave]) continue;
    const suyo = nombreDeAnuncio(f.id, a);
    try {
      (m.creativos ??= {})[a.clave] ??= await crearCreativo(env, buscar, cx, a, suyo, (m.imagenes ?? {})[a.clave], enlace);
      await guardar();
      (m.anuncios ??= {})[a.clave] = await paso(env, buscar, { ya: undefined, buscarAntes, donde: `${m.conjunto}/ads`, crear: `${cuenta}/ads`, nombre: suyo, datos: { adset_id: m.conjunto, creative: { creative_id: m.creativos[a.clave] }, status: "PAUSED" } });
      await guardar();
    } catch (e) {
      // Con la app sin publicar no se pueden hacer anuncios nuevos, pero los que ya existen sirven.
      if (!(e instanceof FalloMeta) || e.codigo !== "app_en_desarrollo") throw e;
      cerrada = e;
      faltan.push(a.titulo);
    }
  }
  if (cerrada && Object.keys(m.anuncios ?? {}).length === 0) throw cerrada;

  // No basta con que Meta diga que sí: se vuelve a leer lo que quedó guardado.
  const leido = await leerDeMeta(env, buscar, m, false);
  if (leido.presupuesto !== f.presupuesto) throw new FalloMeta("presupuesto_distinto", `Meta guardó ${leido.presupuesto ?? "nada"} y se pidió ${f.presupuesto}`);
  const c = exigir(await pedirAMeta(env, buscar, m.conjunto, undefined, { fields: "attribution_spec,start_time" }));
  const guardada = lista(c.attribution_spec).filter((x) => Number(x.window_days) > 0).map((x) => `${String(x.event_type)} ${String(x.window_days)}`).join();
  const avisos = [
    faltan.length > 0 ? `Quedaron por fuera: ${faltan.join(", ")}. La app de Meta sigue sin publicar.` : "",
    guardada !== ATRIBUCION.map((x) => `${x.event_type} ${x.window_days}`).join() ? "Meta guardó otra atribución. Revísala allá antes de encenderla." : "",
    Date.parse(String(c.start_time)) !== Date.parse(m.salida) ? "Meta guardó otra fecha de salida. Revísala allá antes de encenderla." : "",
    m.anteriores?.length ? `En Meta sigue en pausa la versión anterior de TC-${f.id}, la que no dice CBO. Bórrala allá para no confundirlas.` : "",
    prestados ? "Los anuncios que ya estaban en Meta conservan los textos que tenían allá." : "",
  ].filter(Boolean);
  return { leido, aviso: avisos.join(" ") || null };
}

// ---------- Leer cómo va ----------

async function leerDeMeta(env: Env, buscar: Buscar, m: EnMeta, conGasto = true): Promise<Resultados> {
  const c = exigir(await pedirAMeta(env, buscar, String(m.campana), undefined, { fields: "effective_status,daily_budget,adsets.limit(5){daily_budget},ads.limit(20){id,effective_status}" }));
  const gasto = conGasto ? datosDe(exigir(await pedirAMeta(env, buscar, `${m.campana}/insights`, undefined, { level: "ad", date_preset: "maximum", fields: "ad_id,spend,impressions,inline_link_clicks", limit: "50" }))) : [];
  const estados = new Map(datosDe(c.ads).map((a) => [String(a.id), String(a.effective_status)]));
  const anuncios = Object.entries(m.anuncios ?? {}).map(([clave, id]) => {
    const g = gasto.find((x) => String(x.ad_id) === id);
    return { clave, estado: estados.get(id) ?? "DELETED", gasto: Math.round(Number(g?.spend ?? 0)), impresiones: Number(g?.impressions ?? 0), clics: Number(g?.inline_link_clicks ?? 0) };
  });
  const total = (k: string) => Math.round(gasto.reduce((s, g) => s + Number(g[k] ?? 0), 0)); // incluye anuncios agregados a mano en Meta
  const presupuestos = datosDe(c.adsets).map((a) => Number(a.daily_budget) || 0);
  const delConjunto = presupuestos.length > 0 ? presupuestos.reduce((a, b) => a + b, 0) : null; // las que se crearon antes del cambio, o si alguien lo pasa allá
  return { estado: String(c.effective_status), presupuesto: Number(c.daily_budget) || delConjunto, gasto: total("spend"), impresiones: total("impressions"), clics: total("inline_link_clicks"), anuncios };
}

async function revisar(env: Env, buscar: Buscar, f: Fila): Promise<void> {
  const r = await leerDeMeta(env, buscar, JSON.parse(f.meta) as EnMeta);
  const ahora = new Date().toISOString();
  await env.DB.prepare("UPDATE campanas SET resultados = ?, revisada = ?, aviso = NULL, actualizado = ? WHERE id = ?").bind(JSON.stringify(r), ahora, ahora, f.id).run();
}

/** La revisión de la mañana. Solo lee. Devuelve cuántas pudo mirar. */
export async function revisarCampanas(env: Env, buscar: Buscar = (d, o) => fetch(d, o)): Promise<number> {
  const desde = new Date(Date.now() - ANUNCIOS.seguir_dias * 86_400_000).toISOString();
  const { results } = await env.DB.prepare("SELECT * FROM campanas WHERE estado = 'creada' AND fecha > ? ORDER BY id DESC LIMIT 10").bind(desde).all<Fila>();
  let bien = 0;
  for (const f of results) await revisar(env, buscar, f).then(() => bien++, (e: unknown) => console.warn(`Campañas: ${e instanceof FalloMeta ? e.codigo : "error"}`));
  return bien;
}

/** Los pedidos propios de cada campaña, por las etiquetas del enlace. Las pruebas no cuentan y un mismo celular cuenta una vez. */
async function pedidosDe(env: Env, campanas: string[]): Promise<Map<string, { total: number; por_anuncio: Record<string, number> }>> {
  const salida = new Map<string, { total: number; por_anuncio: Record<string, number> }>();
  if (campanas.length === 0) return salida;
  const { results } = await env.TIENDA.prepare(`SELECT origen ->> 'utm_campaign' AS campana, origen ->> 'utm_content' AS anuncio, celular FROM pedidos WHERE prueba = 0 AND pago <> 'pendiente' AND origen ->> 'utm_campaign' IN (${campanas.map(() => "?").join(",")}) GROUP BY 1, 3`)
    .bind(...campanas).all<{ campana: string; anuncio: string | null }>();
  for (const { campana, anuncio } of results) {
    const c = salida.get(campana) ?? { total: 0, por_anuncio: {} };
    c.total++;
    if (anuncio) c.por_anuncio[anuncio] = (c.por_anuncio[anuncio] ?? 0) + 1;
    salida.set(campana, c);
  }
  return salida;
}

async function paraLaPantalla(env: Env, filas: Fila[]): Promise<Campana[]> {
  const metas = filas.map((f) => JSON.parse(f.meta) as EnMeta);
  const pedidos = await pedidosDe(env, metas.flatMap((m) => m.campana ?? []));
  return filas.map(({ meta: _, ...f }, i) => {
    const m = metas[i];
    const p = pedidos.get(m.campana ?? "");
    const vencida = f.estado === "creando" && Date.now() - Date.parse((filas[i] as Fila & { actualizado: string }).actualizado) > CREANDO_VENCE;
    return {
      id: f.id, pagina: f.pagina, nombre: f.nombre, presupuesto: f.presupuesto, cpa_maximo: f.cpa_maximo, aviso: f.aviso, revisada: f.revisada, fecha: f.fecha, estado: vencida ? "incompleta" : f.estado,
      anuncios: JSON.parse(f.anuncios) as Anuncio[], campana_meta: m.campana ?? null, conjunto_meta: m.conjunto ?? null, salida: m.forma === FORMA ? (m.salida ?? null) : null, imagenes: Object.keys(m.imagenes ?? {}), resultados: f.resultados ? (JSON.parse(f.resultados) as Resultados) : null,
      pedidos: { total: p?.total ?? 0, por_anuncio: Object.fromEntries(Object.entries(m.anuncios ?? {}).map(([clave, id]) => [clave, p?.por_anuncio[id] ?? 0])) },
    };
  });
}

// ---------- Rutas ----------

const ESTADO_HTTP: Partial<Record<CodigoMeta, 409 | 429 | 503>> = { sin_meta: 503, limite: 429 };

export function rutasDeCampanas(buscar: Buscar = (d, o) => fetch(d, o)) {
  const rutas = new Hono<{ Bindings: Env; Variables: Variables }>();
  // Exigir JSON impide que otra página web use la sesión del socio.
  rutas.use("*", async (c, next) => {
    if (c.req.method !== "GET" && !(c.req.header("content-type") ?? "").toLowerCase().startsWith("application/json")) return c.json({ codigo: "respuesta_inesperada" }, 415, SIN_CACHE);
    return next();
  });
  rutas.onError((error, c) => {
    if (error instanceof FalloMeta) return c.json({ codigo: error.codigo, detalle: error.detalle }, ESTADO_HTTP[error.codigo as CodigoMeta] ?? 502, SIN_CACHE);
    console.warn(`Campañas: ${error instanceof Error ? error.name : "error"}`);
    return c.json({ codigo: "base" }, 503, SIN_CACHE);
  });
  const cuerpo = async (c: { req: { json(): Promise<unknown> } }) => ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const una = (env: Env, id: string) => env.DB.prepare("SELECT * FROM campanas WHERE id = ?").bind(Number(id)).first<Fila>();
  const fichaDe = async (env: Env, pagina: number) => {
    const p = await env.DB.prepare("SELECT nombre, ficha, producto, producto_nombre FROM paginas WHERE id = ?").bind(pagina).first<{ nombre: string; ficha: string; producto: string | null; producto_nombre: string | null }>();
    return p && { ...p, ficha: JSON.parse(p.ficha) as Ficha };
  };
  const entero = (x: unknown, minimo: number, maximo: number): x is number => typeof x === "number" && Number.isInteger(x) && x >= minimo && x <= maximo;

  rutas.get("/", async (c) => {
    const { results } = await c.env.DB.prepare("SELECT * FROM campanas ORDER BY id DESC LIMIT 50").bind().all<Fila>();
    const [conexion, campanas] = await Promise.all([leerConexion(c.env), paraLaPantalla(c.env, results)]);
    return c.json({ conexion, tiene_token: Boolean(c.env.META_ACCESS_TOKEN?.trim()), campanas }, 200, SIN_CACHE);
  });

  rutas.get("/conexion", async (c) => {
    const pedida = c.req.query("cuenta") ?? (await leerConexion(c.env))?.cuenta ?? null;
    return c.json(await opciones(c.env, buscar, pedida), 200, SIN_CACHE);
  });
  rutas.post("/conexion", async (c) => {
    const p = await cuerpo(c);
    const [cuenta, pagina, pixel] = [p.cuenta, p.pagina, p.pixel].map(String);
    const instagram = typeof p.instagram === "string" && NUMERO.test(p.instagram) ? p.instagram : null;
    if (![cuenta, pagina, pixel].every((x) => NUMERO.test(x))) return c.json({ codigo: "respuesta_inesperada" }, 400, SIN_CACHE);
    const a = exigir(await pedirAMeta(c.env, buscar, `act_${cuenta}`, undefined, { fields: "currency,account_status" }));
    if (a.currency !== "COP") return c.json({ codigo: "otra_moneda", detalle: String(a.currency) }, 409, SIN_CACHE); // los presupuestos van en pesos enteros
    const conexion: ConexionMeta = { cuenta, pagina, pixel, instagram };
    await c.env.DB.prepare("INSERT INTO parametros (clave, version, valor, autor) SELECT 'meta', COALESCE(MAX(version), 0) + 1, ?1, ?2 FROM parametros WHERE clave = 'meta'").bind(JSON.stringify(conexion), c.get("correo")).run();
    // El pixel de la campaña y el de la tienda tienen que ser el mismo, o Meta no se entera de las ventas.
    await guardarVendedor(c.env, { ...(await leerAjustes(c.env)), pixel });
    return c.json({ conexion }, 200, SIN_CACHE);
  });

  // Los textos. Vuelven a la pantalla, que los revisa y los guarda como borrador.
  rutas.post("/escribir", async (c) => {
    const p = await cuerpo(c);
    const pagina = await fichaDe(c.env, Number(p.pagina));
    if (!pagina) return c.json({ codigo: "no_existe" }, 404, SIN_CACHE);
    const { anterior, problema } = (p.correccion ?? {}) as Record<string, unknown>;
    const correccion = typeof anterior === "string" && anterior.length <= 20_000 && typeof problema === "string" && problema.length <= 300 ? { anterior, problema } : undefined;
    const r = await pedirAOpenRouter(c.env, buscar, "/chat/completions", { model: ESCRITOR.modelo, messages: mensajesDeAnuncios(pagina.ficha, correccion), max_tokens: 6_000, reasoning: { effort: ESCRITOR.esfuerzo } });
    return "codigo" in r ? c.json(r, estadoDe(r.codigo), SIN_CACHE) : new Response(r.respuesta.body, { headers: { ...SIN_CACHE, "content-type": "application/json; charset=utf-8" } });
  });

  // Cuánto cuesta hoy el producto, para calcular el CPA máximo. Si Dropi no contesta, la persona escribe el costo.
  rutas.get("/costo/:pagina{[0-9]+}", async (c) => {
    const p = await fichaDe(c.env, Number(c.req.param("pagina")));
    if (!p?.producto || !p.producto_nombre) return c.json({ costo: null }, 200, SIN_CACHE);
    const encontrado = await dropi.conectar(c.env, { buscar }).then((q) => encontrar(q, String(p.producto), String(p.producto_nombre))).catch(() => null);
    return c.json({ costo: encontrado ? leerProducto(encontrado).costo : null }, 200, SIN_CACHE);
  });

  rutas.post("/guardar", async (c) => {
    const p = await cuerpo(c);
    const pagina = await fichaDe(c.env, Number(p.pagina));
    if (!pagina) return c.json({ codigo: "no_existe" }, 404, SIN_CACHE);
    const r = leerAnuncios(p.anuncios, pagina.ficha.tomas.map((t) => t.clave));
    if ("problema" in r) return c.json({ codigo: "anuncio_malo", detalle: r.problema }, 400, SIN_CACHE);
    if (!entero(p.presupuesto, 1_000, ANUNCIOS.tope_diario)) return c.json({ codigo: "presupuesto_malo" }, 400, SIN_CACHE);
    if (!entero(p.cpa_maximo, 1, 5_000_000)) return c.json({ codigo: "sin_cpa" }, 400, SIN_CACHE);
    const ahora = new Date().toISOString();
    const fila = p.id === undefined
      ? await c.env.DB.prepare("INSERT INTO campanas (pagina, nombre, anuncios, presupuesto, cpa_maximo, autor, fecha, actualizado) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7) RETURNING *").bind(p.pagina, pagina.nombre, JSON.stringify(r.anuncios), p.presupuesto, p.cpa_maximo, c.get("correo"), ahora).first<Fila>()
      // Al cambiar los textos o la foto hay que volver a subir las imágenes.
      : await c.env.DB.prepare("UPDATE campanas SET anuncios = ?, presupuesto = ?, cpa_maximo = ?, meta = '{}', aviso = NULL, actualizado = ? WHERE id = ? AND pagina = ? AND estado = 'borrador' RETURNING *").bind(JSON.stringify(r.anuncios), p.presupuesto, p.cpa_maximo, ahora, Number(p.id), p.pagina).first<Fila>();
    return fila ? c.json((await paraLaPantalla(c.env, [fila]))[0], 200, SIN_CACHE) : c.json({ codigo: "ya_cambio" }, 409, SIN_CACHE);
  });

  // La imagen terminada, con su texto, llega del navegador y pasa a la cuenta publicitaria. Aquí solo queda su huella.
  rutas.post("/:id{[0-9]+}/imagen", async (c) => {
    const p = await cuerpo(c);
    const base64 = typeof p.datos === "string" && p.datos.length <= 2_000_000 ? /^data:image\/jpeg;base64,([A-Za-z0-9+/]+=*)$/.exec(p.datos)?.[1] : null;
    const [f, cx] = await Promise.all([una(c.env, c.req.param("id")), leerConexion(c.env)]);
    if (!f || !["borrador", "incompleta"].includes(f.estado)) return c.json({ codigo: "ya_cambio" }, 409, SIN_CACHE);
    if (!cx) return c.json({ codigo: "sin_conexion" }, 409, SIN_CACHE);
    if (!base64 || !(JSON.parse(f.anuncios) as Anuncio[]).some((a) => a.clave === p.clave)) return c.json({ codigo: "respuesta_inesperada" }, 400, SIN_CACHE);
    const r = exigir(await pedirAMeta(c.env, buscar, `act_${cx.cuenta}/adimages`, { bytes: base64 }));
    const huella = Object.values((r.images ?? {}) as Record<string, { hash?: string }>)[0]?.hash;
    if (!huella) return c.json({ codigo: "meta_dudoso" }, 502, SIN_CACHE);
    await c.env.DB.prepare("UPDATE campanas SET meta = json_set(json_set(meta, '$.imagenes', json(COALESCE(meta -> 'imagenes', '{}'))), '$.imagenes.' || ?1, ?2) WHERE id = ?3").bind(p.clave, huella, f.id).run();
    return c.json({ ok: true }, 200, SIN_CACHE);
  });

  // Crea todo en pausa. Pide el presupuesto otra vez: si no es el que la persona vio, no sigue.
  rutas.post("/:id{[0-9]+}/crear", async (c) => {
    const p = await cuerpo(c);
    const [f, cx] = await Promise.all([una(c.env, c.req.param("id")), leerConexion(c.env)]);
    if (!f) return c.json({ codigo: "no_existe" }, 404, SIN_CACHE);
    if (!cx) return c.json({ codigo: "sin_conexion" }, 409, SIN_CACHE);
    if (p.en_pausa !== true || p.presupuesto !== f.presupuesto) return c.json({ codigo: "respuesta_inesperada" }, 400, SIN_CACHE);
    const van = (JSON.parse(f.anuncios) as Anuncio[]).filter((a) => a.activo);
    const subidas = (JSON.parse(f.meta) as EnMeta).imagenes ?? {};
    if (van.length === 0 || van.some((a) => !subidas[a.clave])) return c.json({ codigo: "faltan_imagenes" }, 409, SIN_CACHE);
    const publicada = await c.env.TIENDA.prepare("SELECT ruta FROM publicadas WHERE pagina = ? AND activa = 1").bind(f.pagina).first<{ ruta: string }>();
    if (!publicada) return c.json({ codigo: "sin_publicar" }, 409, SIN_CACHE);
    // Solo una solicitud logra pasar a «creando»: dos toques no hacen dos campañas.
    const ahora = new Date();
    const tomada = await c.env.DB.prepare("UPDATE campanas SET estado = 'creando', aviso = NULL, actualizado = ?1 WHERE id = ?2 AND (estado IN ('borrador', 'incompleta') OR (estado = 'creando' AND actualizado < ?3)) RETURNING *")
      .bind(ahora.toISOString(), f.id, new Date(ahora.getTime() - CREANDO_VENCE).toISOString()).first<Fila>();
    if (!tomada) return c.json({ codigo: "ya_cambio" }, 409, SIN_CACHE);
    const cerrar = (estado: EstadoDeCampana, aviso: string | null, resultados: Resultados | null) => {
      const fecha = new Date().toISOString();
      return c.env.DB.prepare("UPDATE campanas SET estado = ?, aviso = ?, resultados = ?, revisada = ?, actualizado = ? WHERE id = ? RETURNING *").bind(estado, aviso, resultados && JSON.stringify(resultados), resultados && fecha, fecha, f.id).first<Fila>();
    };
    try {
      const { leido, aviso } = await crearEnMeta(c.env, buscar, tomada, cx, `${direccionDeLaTienda(c.req.url)}/${publicada.ruta}`);
      return c.json((await paraLaPantalla(c.env, [(await cerrar("creada", aviso, leido)) as Fila]))[0], 200, SIN_CACHE);
    } catch (e) {
      const fallo = e instanceof FalloMeta ? e : null;
      await cerrar("incompleta", fallo ? (fallo.codigo === "app_en_desarrollo" ? APP_CERRADA : fallo.detalle || fallo.codigo) : "La base de datos no respondió", null);
      throw e;
    }
  });

  rutas.post("/:id{[0-9]+}/revisar", async (c) => {
    const f = await una(c.env, c.req.param("id"));
    if (f?.estado !== "creada") return c.json({ codigo: "ya_cambio" }, 409, SIN_CACHE);
    await revisar(c.env, buscar, f);
    return c.json((await paraLaPantalla(c.env, [(await una(c.env, c.req.param("id"))) as Fila]))[0], 200, SIN_CACHE);
  });

  // Lo único que la plataforma cambia en una campaña ya creada: apagarla.
  rutas.post("/:id{[0-9]+}/pausar", async (c) => {
    const f = await una(c.env, c.req.param("id"));
    const campana = f ? (JSON.parse(f.meta) as EnMeta).campana : undefined;
    if (!f || !campana) return c.json({ codigo: "ya_cambio" }, 409, SIN_CACHE);
    exigir(await pedirAMeta(c.env, buscar, campana, { status: "PAUSED" }));
    await revisar(c.env, buscar, f);
    return c.json((await paraLaPantalla(c.env, [(await una(c.env, c.req.param("id"))) as Fila]))[0], 200, SIN_CACHE);
  });

  rutas.post("/:id{[0-9]+}/copiar", async (c) => {
    const ahora = new Date().toISOString();
    const fila = await c.env.DB.prepare("INSERT INTO campanas (pagina, nombre, anuncios, presupuesto, cpa_maximo, autor, fecha, actualizado) SELECT pagina, nombre, anuncios, presupuesto, cpa_maximo, ?1, ?2, ?2 FROM campanas WHERE id = ?3 RETURNING *").bind(c.get("correo"), ahora, Number(c.req.param("id"))).first<Fila>();
    return fila ? c.json((await paraLaPantalla(c.env, [fila]))[0], 200, SIN_CACHE) : c.json({ codigo: "no_existe" }, 404, SIN_CACHE);
  });

  // Solo la quita de aquí. Lo que ya esté en Meta se queda allá, en pausa.
  rutas.post("/:id{[0-9]+}/borrar", async (c) => {
    const fila = await c.env.DB.prepare("DELETE FROM campanas WHERE id = ? AND estado IN ('borrador', 'incompleta') RETURNING id").bind(Number(c.req.param("id"))).first();
    return fila ? c.json({ ok: true }, 200, SIN_CACHE) : c.json({ codigo: "ya_cambio" }, 409, SIN_CACHE);
  });

  return rutas;
}
