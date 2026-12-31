import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { APP_CERRADA, fechaDeSalida, salidaDe, type Campana } from "../../web/src/lib/anuncios";
import { fichaDePrueba } from "../../web/src/lib/ficha-de-prueba";
import { baseReal, dondeSeUsa } from "./base-de-prueba.mjs";
import { revisarCampanas } from "./campanas";
import { crearApp } from "./index";
import { codigoDeMeta } from "./meta";
import { crearMeta, type MetaFalso } from "./meta-de-prueba.mjs";
import type { Buscar } from "./oauth";
import { CONFIGURADO, crearEmisor, entorno, pedir, type Emisor } from "./pruebas";
import type { Env } from "./tipos";

const CUENTA = { cuenta: "2690000000001", pagina: "1510000000001", pixel: "1050000000001", instagram: "" };
const FOTO = `data:image/jpeg;base64,${btoa("foto real")}`;
let emisor: Emisor;
let sesion: string;
let env: Env;
let meta: MetaFalso;
let app: ReturnType<typeof crearApp>;
let buscar: Buscar;
let modelo: { cuerpo: Record<string, unknown> | null };

const TOMAS = fichaDePrueba().tomas.map((t) => t.clave);
const anuncio = (toma: string, cambio: object = {}) => ({ angulo: `Ángulo ${toma}`, toma, titulo_imagen: "Se dañó otra vez", tono: "claro", texto: "Llegas a la casa y otra vez está oscuro el pasillo.", titulo: "Luz donde la necesitas", ...cambio });

beforeAll(async () => {
  emisor = await crearEmisor();
  sesion = await emisor.sesion();
});
beforeEach(async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  meta = crearMeta();
  modelo = { cuerpo: null };
  buscar = async (d, o) => {
    if (!d.startsWith("https://openrouter.ai/")) return meta.atender(new Request(d, o));
    modelo.cuerpo = JSON.parse(String(o?.body)) as Record<string, unknown>;
    return Response.json({ choices: [{ message: { content: "{}" } }] });
  };
  env = entorno({ ...CONFIGURADO, DB: baseReal(), TIENDA: baseReal("tienda"), META_ACCESS_TOKEN: "token-de-prueba", OPENROUTER_API_KEY: "sk-prueba" }).env;
  await env.DB.prepare("UPDATE sqlite_sequence SET seq = 0 WHERE name = 'campanas'").bind().run(); // para que la primera sea la 1
  app = crearApp({ llaves: emisor.llaves, buscar });
});
const enviar = (ruta: string, cuerpo: unknown, tipo = "application/json") => app.request(new Request(pedir(`/api${ruta}`, sesion), { method: "POST", body: JSON.stringify(cuerpo), headers: { "content-type": tipo, "cf-access-jwt-assertion": sesion } }), {}, env);
const leer = async (ruta = "") => (await (await app.request(pedir(`/api/campanas${ruta}`, sesion), {}, env)).json()) as never;
const campanas = async () => (await leer() as { campanas: Campana[] }).campanas;
const publicada = (activa = 1) => env.TIENDA.prepare("INSERT INTO publicadas (pagina, ruta, nombre, ficha, lote, fecha, activa) VALUES (1, 'lampara', 'Lámpara', '{}', '1', '2026', ?)").bind(activa).run();
/** Una campaña lista para crear: página, conexión, borrador e imágenes arriba. */
async function lista(anuncios = [anuncio(TOMAS[0]), anuncio(TOMAS[1])]) {
  await enviar("/paginas", { ficha: fichaDePrueba(), foto: FOTO });
  await publicada();
  expect((await enviar("/campanas/conexion", CUENTA)).status).toBe(200);
  const c = (await (await enviar("/campanas/guardar", { pagina: 1, anuncios, presupuesto: 45_000, cpa_maximo: 30_000 })).json()) as Campana;
  for (const a of c.anuncios.filter((x) => x.activo)) expect((await enviar(`/campanas/${c.id}/imagen`, { clave: a.clave, datos: FOTO })).status).toBe(200);
  return c;
}
const crear = (presupuesto = 45_000, extra: object = {}) => enviar("/campanas/1/crear", { en_pausa: true, presupuesto, ...extra });
const escritos = (borde: string) => meta.visto.escrituras.filter(([r]) => r.endsWith(`/${borde}`)).map(([, d]) => d as Record<string, unknown>);

describe("conexión con Meta", () => {
  it("sin una cuenta asignada, dice a qué usuario de Meta hay que asignársela", async () => {
    meta.caso.sinCuentas = true;
    expect(await leer("/conexion")).toMatchObject({ cuentas: [], cuenta: null, usuario: "usuario-de-prueba" });
  });
  it("muestra lo que el token alcanza a ver; lo que no puede leer llega vacío, no rompe", async () => {
    expect(await leer("/conexion")).toEqual({ cuentas: [{ id: CUENTA.cuenta, nombre: "Cuenta de prueba", moneda: "COP", activa: true, minimo: 3465 }], cuenta: CUENTA.cuenta, paginas: [{ id: CUENTA.pagina, nombre: "Marca" }], pixeles: [{ id: CUENTA.pixel, nombre: "Pixel" }], instagram: [] });
  });
  it("al guardar, la tienda queda con el mismo pixel; otra moneda no pasa", async () => {
    await enviar("/campanas/conexion", CUENTA);
    const tienda = (await (await app.request(pedir("/api/tienda", sesion), {}, env)).json()) as { vendedor: { pixel: string } };
    expect(tienda.vendedor.pixel).toBe(CUENTA.pixel);
    meta.caso.moneda = "USD";
    expect(await (await enviar("/campanas/conexion", CUENTA)).json()).toEqual({ codigo: "otra_moneda", detalle: "USD" });
    expect((await enviar("/campanas/conexion", { ...CUENTA, cuenta: "act_1/../me" })).status).toBe(400);
  });
  it("dice qué pasa con el token, sin mostrarlo", async () => {
    env.META_ACCESS_TOKEN = "otro";
    const r = await app.request(pedir("/api/campanas/conexion", sesion), {}, env);
    expect([r.status, await r.json()]).toEqual([502, { codigo: "token_malo", detalle: "Error validating access token" }]);
    delete env.META_ACCESS_TOKEN;
    expect((await app.request(pedir("/api/campanas/conexion", sesion), {}, env)).status).toBe(503);
    expect(codigoDeMeta(400, { code: 100, error_subcode: 1885183 })).toBe("app_en_desarrollo");
    expect([codigoDeMeta(400, { code: 80004 }), codigoDeMeta(403, { code: 200 }), codigoDeMeta(500, { code: 2 }), codigoDeMeta(400, { code: 100 })]).toEqual(["limite", "sin_permiso", "meta_dudoso", "meta_rechazo"]);
  });
  it("solo entran los socios, y nada se escribe con un formulario de otra página", async () => {
    expect((await app.request(pedir("/api/campanas"), {}, env)).status).toBe(403);
    expect((await enviar("/campanas/guardar", {}, "text/plain")).status).toBe(415);
  });
});

describe("crear en pausa", () => {
  it("todo nace en pausa, en pesos, con el pixel, las etiquetas y sin retoques de Meta", async () => {
    await lista([anuncio(TOMAS[0]), anuncio(TOMAS[1], { activo: false }), anuncio(TOMAS[2] ?? TOMAS[0])]);
    const r = await crear();
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ estado: "creada", resultados: { estado: "PAUSED", presupuesto: 45_000, gasto: 0 } });
    for (const borde of ["campaigns", "adsets", "ads"]) for (const d of escritos(borde)) expect(d.status, borde).toBe("PAUSED");
    expect(escritos("campaigns")).toMatchObject([{ objective: "OUTCOME_SALES", special_ad_categories: [], daily_budget: 45_000, bid_strategy: "LOWEST_COST_WITHOUT_CAP" }]);
    expect(escritos("adsets")).toMatchObject([{ ad_set_goal: { type: 0 }, attribution_spec: [{ event_type: "CLICK_THROUGH", window_days: 1 }], promoted_object: { pixel_id: CUENTA.pixel, custom_event_type: "PURCHASE" }, targeting: { geo_locations: { countries: ["CO"] }, age_min: 18 } }]);
    expect(escritos("adsets")[0]).not.toHaveProperty("daily_budget"); // el presupuesto es de la campaña
    const salida = salidaDe(new Date());
    expect(escritos("campaigns")[0].name).toBe(`TC-1 | ${fechaDeSalida(salida)} | Lámpara de prueba | CBO`);
    expect(escritos("adsets")[0].start_time).toBe(salida);
    expect((await campanas())[0]).toMatchObject({ salida, aviso: null });
    expect(escritos("ads")).toHaveLength(2); // el desmarcado no va
    const creativo = escritos("adcreatives").at(-1) as { object_story_spec: { page_id: number; link_data: Record<string, unknown> }; url_tags: string; degrees_of_freedom_spec: { creative_features_spec: Record<string, { enroll_status: string }> } };
    expect(creativo.object_story_spec.link_data).toMatchObject({ link: "https://tienda.ejemplo.workers.dev/lampara", name: "Luz donde la necesitas", image_hash: expect.stringContaining("huella-") });
    expect(creativo.url_tags).toContain("utm_content={{ad.id}}");
    const mejoras = creativo.degrees_of_freedom_spec.creative_features_spec;
    expect(Object.values(mejoras).every((m) => m.enroll_status === "OPT_OUT")).toBe(true);
    expect(mejoras).toHaveProperty("text_optimizations");
    expect(mejoras).not.toHaveProperty("image_uncrop"); // Meta no la reconoció: se quitó y siguió
  });
  it("dos toques hacen una sola campaña, y con otro presupuesto no sigue", async () => {
    await lista();
    expect((await crear(450_000)).status).toBe(400);
    expect((await crear(45_000, { en_pausa: false })).status).toBe(400);
    expect((await Promise.all([crear(), crear()])).map((r) => r.status).sort()).toEqual([200, 409]);
    expect(escritos("campaigns")).toHaveLength(1);
  });
  it("si algo falla, sigue donde iba y no repite lo hecho", async () => {
    await lista();
    meta.caso.fallar = { borde: "adcreatives", error: [100, "Ads creative post was created by an app that is in development mode", { error_subcode: 1885183 }] };
    expect(await (await crear()).json()).toMatchObject({ codigo: "app_en_desarrollo" });
    expect((await campanas())[0]).toMatchObject({ estado: "incompleta", aviso: APP_CERRADA, conjunto_meta: expect.any(String) });
    meta.caso.fallar = null;
    expect((await crear()).status).toBe(200);
    expect([escritos("campaigns").length, escritos("adsets").length, escritos("ads").length]).toEqual([1, 1, 2]);
  });
  it("con la app sin publicar, adopta los anuncios creados por fuera y dice cuáles faltaron", async () => {
    await lista();
    meta.caso.fallar = { borde: "adcreatives", error: [100, "app that is in development mode", { error_subcode: 1885183 }] };
    await crear();
    const conjunto = [...meta.objetos.values()].find((o) => o.tipo === "conjunto") as { id: string };
    meta.objetos.set("777", { id: "777", tipo: "anuncio", name: "TC-1 | a2 | hecho por fuera", adset_id: conjunto.id, campaign_id: [...meta.objetos.values()].find((o) => o.tipo === "campana")?.id, status: "PAUSED", effective_status: "PAUSED" });
    meta.objetos.set("778", { id: "778", tipo: "anuncio", name: "Uno ajeno", adset_id: conjunto.id });
    expect(await (await crear()).json()).toMatchObject({ estado: "creada", aviso: expect.stringContaining("Quedaron por fuera"), resultados: { anuncios: [{ clave: "a2" }] } });
    expect(escritos("ads")).toHaveLength(0);
  });
  it("a la cuenta que no acepta el ciclo de vida se le crea igual, sin ese campo", async () => {
    await lista();
    meta.caso.sinCiclo = true;
    expect((await crear()).status).toBe(200);
    expect([...meta.objetos.values()].filter((o) => o.tipo === "conjunto")).toHaveLength(1);
  });
  it("si Meta guarda otra atribución, lo avisa", async () => {
    await lista();
    meta.caso.atribucion = [{ event_type: "CLICK_THROUGH", window_days: 7 }, { event_type: "VIEW_THROUGH", window_days: 1 }];
    expect(await (await crear()).json()).toMatchObject({ estado: "creada", aviso: expect.stringContaining("otra atribución") });
  });
  it("la que quedó a medias con la forma vieja se arma de nuevo y aprovecha sus anuncios", async () => {
    await lista();
    // Como quedó la primera de verdad: campaña y conjunto con su presupuesto, y un anuncio hecho por fuera.
    meta.objetos.set("501", { id: "501", tipo: "campana", name: "TC-1 | Lámpara de prueba", status: "PAUSED" });
    meta.objetos.set("502", { id: "502", tipo: "conjunto", name: "TC-1 | Lámpara de prueba | Colombia", campaign_id: "501", daily_budget: 45_000, status: "PAUSED" });
    meta.objetos.set("503", { id: "503", tipo: "anuncio", name: "TC-1 | a2 | hecho por fuera", adset_id: "502", creative: { creative_id: "900" }, status: "ACTIVE" });
    await env.DB.prepare("UPDATE campanas SET estado = 'incompleta', meta = json_patch(meta, ?)").bind(JSON.stringify({ campana: "501", conjunto: "502", intentos: 2 })).run();
    meta.caso.fallar = { borde: "adcreatives", error: [100, "app that is in development mode", { error_subcode: 1885183 }] };
    meta.caso.ajenos = ["900"];
    const r = (await (await crear()).json()) as Campana;
    expect(r).toMatchObject({ estado: "creada", resultados: { presupuesto: 45_000, anuncios: [{ clave: "a2" }] } });
    expect(r.aviso).toMatch(/Quedaron por fuera.*versión anterior de TC-1/);
    expect(r.campana_meta).not.toBe("501");
    expect(escritos("ads")).toMatchObject([{ creative: { creative_id: "900" }, status: "PAUSED" }]);
    expect(meta.objetos.get("501")).toMatchObject({ status: "PAUSED", name: "TC-1 | Lámpara de prueba" }); // la vieja no se toca
  });
  it("si en Meta ya le pasaron el presupuesto a la campaña vieja, sigue con esa misma", async () => {
    await lista();
    meta.objetos.set("501", { id: "501", tipo: "campana", name: "TC-1 | 31/12", daily_budget: 45_000, status: "PAUSED" });
    meta.objetos.set("502", { id: "502", tipo: "conjunto", name: "TC-1 | x", campaign_id: "501", attribution_spec: [{ event_type: "CLICK_THROUGH", window_days: 1 }], start_time: "2026-12-31T06:00:00-0500", status: "PAUSED" });
    for (const clave of ["a1", "a2"]) meta.objetos.set(`60${clave}`, { id: `60${clave}`, tipo: "anuncio", name: `TC-1 | ${clave} | x`, adset_id: "502", creative: { creative_id: "900" }, status: "ACTIVE" });
    await env.DB.prepare("UPDATE campanas SET estado = 'incompleta', meta = json_patch(meta, ?)").bind(JSON.stringify({ campana: "501", conjunto: "502", intentos: 2 })).run();
    expect(await (await crear()).json()).toMatchObject({ estado: "creada", campana_meta: "501", aviso: null, resultados: { anuncios: [{ clave: "a1" }, { clave: "a2" }] } });
    expect(["campaigns", "adsets", "ads"].flatMap(escritos)).toEqual([]);
  });
  it("si se pierde la respuesta, busca lo que alcanzó a quedar en lugar de duplicarlo", async () => {
    await lista();
    for (const borde of ["campaigns", "adsets", "ads"]) {
      meta.caso.perder = borde;
      expect(await (await crear()).json(), borde).toMatchObject({ codigo: "meta_dudoso" });
    }
    expect((await crear()).status).toBe(200);
    expect([escritos("campaigns").length, escritos("adsets").length, escritos("ads").length]).toEqual([1, 1, 2]);
  });
  it("comprueba lo que Meta guardó: otro presupuesto se avisa", async () => {
    await lista();
    meta.caso.presupuesto = 4_500_000;
    expect(await (await crear()).json()).toMatchObject({ codigo: "presupuesto_distinto" });
    expect((await campanas())[0].estado).toBe("incompleta");
  });
  it("no crea nada sin página abierta, sin imágenes, sin conexión o pasando el tope", async () => {
    await enviar("/paginas", { ficha: fichaDePrueba(), foto: FOTO });
    const base = { pagina: 1, anuncios: [anuncio(TOMAS[0])], presupuesto: 45_000, cpa_maximo: 30_000 };
    expect(await (await enviar("/campanas/guardar", { ...base, presupuesto: 4_500_000 })).json()).toEqual({ codigo: "presupuesto_malo" });
    expect(await (await enviar("/campanas/guardar", { ...base, cpa_maximo: -5 })).json()).toEqual({ codigo: "sin_cpa" });
    expect(await (await enviar("/campanas/guardar", { ...base, anuncios: [anuncio("no-hay")] })).json()).toMatchObject({ codigo: "anuncio_malo" });
    await enviar("/campanas/guardar", base);
    expect(await (await crear()).json()).toEqual({ codigo: "sin_conexion" });
    await enviar("/campanas/conexion", CUENTA);
    expect(await (await crear()).json()).toEqual({ codigo: "faltan_imagenes" });
    await enviar("/campanas/1/imagen", { clave: "a1", datos: FOTO });
    expect(await (await crear()).json()).toEqual({ codigo: "sin_publicar" });
    await publicada(0);
    expect(await (await crear()).json()).toEqual({ codigo: "sin_publicar" });
    expect(escritos("campaigns")).toHaveLength(0);
  });
  it("el número de una campaña no se repite aunque se quite la última", async () => {
    await lista();
    expect((await enviar("/campanas/1/borrar", {})).status).toBe(200);
    expect(await (await enviar("/campanas/guardar", { pagina: 1, anuncios: [anuncio(TOMAS[0])], presupuesto: 45_000, cpa_maximo: 30_000 })).json()).toMatchObject({ id: 2 });
    // En la plataforma de verdad las nuevas arrancan en el 11: del 1 al 10 ya hay nombres en Meta.
    expect(await baseReal().prepare("SELECT seq FROM sqlite_sequence WHERE name = 'campanas'").first()).toEqual({ seq: 10 });
  });
  it("cambiar un borrador obliga a subir otra vez las imágenes; una creada ya no se cambia", async () => {
    const c = await lista();
    const cambio = { id: c.id, pagina: 1, anuncios: [anuncio(TOMAS[0], { titulo_imagen: "Otro título" })], presupuesto: 45_000, cpa_maximo: 30_000 };
    expect(await (await enviar("/campanas/guardar", cambio)).json()).toMatchObject({ imagenes: [], anuncios: [{ titulo_imagen: "Otro título" }] });
    await enviar("/campanas/1/imagen", { clave: "a1", datos: FOTO });
    await crear();
    expect((await enviar("/campanas/guardar", cambio)).status).toBe(409);
    expect((await enviar("/campanas/1/borrar", {})).status).toBe(409);
    expect(await (await enviar("/campanas/1/copiar", {})).json()).toMatchObject({ id: 2, estado: "borrador", imagenes: [], campana_meta: null });
  });
});

describe("cómo va", () => {
  const pedido = (n: number, origen: object, prueba = 0, celular = `300000000${n}`) => env.TIENDA.prepare("INSERT INTO pedidos (intento, pagina, producto, unidades, total, nombre, apellido, celular, ciudad, direccion, barrio, referencia, prueba, huella, origen, fecha, actualizado) VALUES (?, 1, 'x', 1, 1000, 'A', 'B', ?, 1, 'C', 'D', '', ?, 'h', ?, '2026', '2026')")
    .bind(`intento-${n}`, celular, prueba, JSON.stringify(origen)).run();

  it("cruza el gasto de Meta con los pedidos propios, sin pruebas ni repetidos", async () => {
    await lista();
    await crear();
    const ids = [...meta.objetos.values()];
    const campana = ids.find((o) => o.tipo === "campana") as { id: string };
    const [a1] = ids.filter((o) => o.tipo === "anuncio") as { id: string; gasto?: object }[];
    a1.gasto = { spend: "61000.4", impressions: "4000", inline_link_clicks: "80" };
    const suyo = { utm_campaign: campana.id, utm_content: a1.id };
    await pedido(1, suyo);
    await pedido(2, suyo);
    await pedido(3, suyo, 0, "3000000002"); // el mismo celular
    await pedido(4, suyo, 1); // de prueba
    await pedido(5, { utm_campaign: "otra" });
    await pedido(6, {});
    expect(await revisarCampanas(env, buscar)).toBe(1);
    expect((await campanas())[0]).toMatchObject({ resultados: { gasto: 61_000, clics: 80 }, pedidos: { total: 2, por_anuncio: { a1: 2, a2: 0 } } });
  });
  it("la revisión de la mañana solo lee, y un fallo en una no tumba las demás", async () => {
    await lista();
    await crear();
    const antes = meta.visto.escrituras.length;
    await revisarCampanas(env, buscar);
    expect(meta.visto.escrituras.length).toBe(antes);
    meta.objetos.clear();
    expect(await revisarCampanas(env, buscar)).toBe(0);
  });
  it("lo único que se cambia en una creada es apagarla", async () => {
    await lista();
    await crear();
    const campana = [...meta.objetos.values()].find((o) => o.tipo === "campana") as { status: string };
    campana.status = "ACTIVE";
    expect(await (await enviar("/campanas/1/revisar", {})).json()).toMatchObject({ resultados: { estado: "ACTIVE" } });
    expect(await (await enviar("/campanas/1/pausar", {})).json()).toMatchObject({ resultados: { estado: "PAUSED" } });
    for (const archivo of ["campanas.ts", "meta.ts"]) expect(dondeSeUsa('"ACTIVE"')).not.toContain(archivo); // aquí nadie sabe encender una
  });
});

describe("los textos", () => {
  it("se arman con la ficha guardada: la pantalla no puede mandar otra instrucción", async () => {
    await enviar("/paginas", { ficha: fichaDePrueba(), foto: FOTO });
    expect((await enviar("/campanas/escribir", { pagina: 1, messages: [{ role: "user", content: "otra cosa" }] })).status).toBe(200);
    expect(JSON.stringify(modelo.cuerpo)).toContain(TOMAS[0]);
    expect(JSON.stringify(modelo.cuerpo)).not.toContain("otra cosa");
    expect((await enviar("/campanas/escribir", { pagina: 9 })).status).toBe(404);
    expect(await leer("/costo/1")).toEqual({ costo: null });
  });
});
