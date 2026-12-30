// Las campañas, desde la pantalla: cómo pedirle cosas a la API y qué decir cuando algo falla.
import { armarAnuncios, type Anuncio, type Campana } from "./anuncios";
import { Fallo, MENSAJES as DEL_TALLER, pedir } from "./taller";

export interface ConexionMeta { cuenta: string; pagina: string; pixel: string; instagram: string | null }
export interface Opcion { id: string; nombre: string }
export interface OpcionesDeMeta { usuario?: string | null; cuentas: (Opcion & { moneda: string; activa: boolean; minimo: number | null })[]; cuenta: string | null; paginas: Opcion[]; pixeles: Opcion[]; instagram: Opcion[] }
export interface DatosDeCampanas { conexion: ConexionMeta | null; tiene_token: boolean; campanas: Campana[] }

export const pedirCampanas = (ruta: string, cuerpo?: unknown) => pedir(ruta, cuerpo, "/api/campanas");

const MENSAJES: Record<string, string> = {
  sin_meta: "Falta el token de Meta. Guárdalo en los secretos de GitHub con el nombre META_ACCESS_TOKEN y vuelve a lanzar el Despliegue.",
  token_malo: "Meta ya no acepta el token. Genera otro en el usuario del sistema «trusclick» y reemplázalo en los secretos de GitHub.",
  app_en_desarrollo: "Meta no encontró anuncios de esta campaña, y no deja crearlos desde aquí mientras nuestra app siga sin publicar. La campaña y el conjunto sí quedaron, en pausa. Abajo están los anuncios listos para subirlos a mano.",
  sin_ciclo_de_vida: "Meta no aceptó la estrategia de ciclo de vida en esta cuenta.",
  sin_permiso: "Al usuario del sistema «trusclick» le falta un permiso o que le asignen la cuenta, la página o el pixel, en el administrador comercial de Meta.",
  limite: "Meta pidió esperar por tantas consultas seguidas. Prueba en unos minutos; lo hecho no se pierde.",
  ya_no_esta: "Meta dice que eso ya no existe. Tal vez lo borraron allá.",
  meta_rechazo: "Meta no lo aceptó.",
  meta_dudoso: "Meta no contestó claro. Toca «Seguir donde iba»: primero se revisa qué alcanzó a quedar, para no repetirlo.",
  presupuesto_distinto: "Meta guardó otro presupuesto. No la enciendas hasta corregirlo allá.",
  otra_moneda: "Esa cuenta publicitaria no está en pesos colombianos.",
  sin_conexion: "Primero escoge la cuenta, la página y el pixel.",
  anuncio_malo: "Hay un anuncio con un texto muy corto o muy largo.",
  presupuesto_malo: "El presupuesto está por fuera de lo permitido.",
  sin_cpa: "Con ese precio y ese costo no queda para pagar anuncios. Revisa el precio en la página.",
  faltan_imagenes: "Falta subir la imagen de un anuncio.",
  sin_publicar: "La página no está abierta en la tienda. Publícala primero.",
  ya_cambio: "Esa campaña ya cambió, tal vez la movió tu socio. La lista quedó al día.",
};
export const explicarCampana = (e: unknown): string => {
  const [codigo, detalle] = e instanceof Fallo ? [e.codigo, e.detalle] : ["", ""];
  return `${MENSAJES[codigo] ?? DEL_TALLER[codigo] ?? "Algo falló y no se sabe qué. Prueba de nuevo."}${detalle && !["sin_permiso", "app_en_desarrollo", "token_malo"].includes(codigo) ? ` (${detalle})` : ""}`;
};

/** Encarga los textos. Si algo no cuadra, se lo devuelve al modelo una vez. */
export async function escribirAnuncios(pagina: number, tomas: string[]): Promise<Anuncio[]> {
  let correccion: { anterior: string; problema: string } | undefined;
  for (let intento = 1; ; intento++) {
    const r = (await (await pedirCampanas("/escribir", { pagina, ...(correccion ? { correccion } : {}) })).json().catch(() => null)) as { choices?: { message?: { content?: unknown } }[] } | null;
    const texto = r?.choices?.[0]?.message?.content;
    if (typeof texto !== "string" || !texto) throw new Fallo("modelo_fallo");
    const armados = armarAnuncios(texto, tomas);
    if ("anuncios" in armados) return armados.anuncios;
    if (intento === 2) throw new Fallo("texto_malo", armados.problema);
    correccion = { anterior: texto, problema: armados.problema };
  }
}
