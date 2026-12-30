// Los anuncios de una página: qué se le pide al modelo, cómo se revisa y qué dicen los resultados.
// Lo usan la pantalla y el Worker. El modelo solo escribe; la foto ya existe y el precio lo pone la página.
import config from "../data/config.generated.json";
import { sacarJson } from "./escritor";
import { decidir, type Decision } from "./metodologia";
import type { Ficha } from "./pagina";

export const ANUNCIOS = config.anuncios;
/** Va debajo del título en todos los anuncios. No la escribe el modelo: es una condición de venta. */
/** Van pegadas al enlace de cada anuncio. Son las que dicen después de cuál salió cada pedido. */
export const ETIQUETAS = "utm_source=meta&utm_medium=paid&utm_campaign={{campaign.id}}&utm_content={{ad.id}}&utm_term={{adset.id}}";
export const seguro = (nombre: string): string => nombre.replace(/[|{}]/g, " ").slice(0, 60);
/** Lo que va antes de la segunda barra es lo que se usa para reconocerlo. */
export const nombreDeAnuncio = (campana: number, a: { clave: string; angulo: string }): string => `TC-${campana} | ${a.clave} | ${seguro(a.angulo)}`;
/** Así queda el aviso de una campaña cuando lo único que falta es que Meta publique la app. */
export const APP_CERRADA = "Meta no deja crear los anuncios desde aquí mientras nuestra app siga sin publicar. La campaña y el conjunto sí quedaron, en pausa.";
export const faltaLaApp = (c: Campana): boolean => c.estado === "incompleta" && c.conjunto_meta !== null && c.salida !== null && (c.aviso === APP_CERRADA || /development mode/i.test(c.aviso ?? ""));
export const DESCRIPCION = "Pagas al recibir, envío incluido";

export interface Anuncio { clave: string; angulo: string; toma: string; titulo_imagen: string; tono: "claro" | "oscuro"; texto: string; titulo: string; activo: boolean }
export type EstadoDeCampana = "borrador" | "creando" | "incompleta" | "creada";
export interface Resultados { estado: string; presupuesto: number | null; gasto: number; impresiones: number; clics: number; anuncios: { clave: string; estado: string; gasto: number; impresiones: number; clics: number }[] }
export interface Campana {
  id: number; pagina: number; nombre: string; anuncios: Anuncio[]; presupuesto: number; cpa_maximo: number; estado: EstadoDeCampana; aviso: string | null;
  campana_meta: string | null; imagenes: string[]; conjunto_meta: string | null; salida: string | null; resultados: Resultados | null; revisada: string | null; fecha: string;
  pedidos: { total: number; por_anuncio: Record<string, number> };
}

const LARGOS = { angulo: [3, 60], titulo_imagen: [3, 40], texto: [20, 500], titulo: [3, 45] } as const;

const INSTRUCCIONES = `Escribes anuncios de Facebook e Instagram para una tienda colombiana que vende por internet y cobra al entregar. Recibes los textos de una página de venta ya aprobada y la lista de fotos que existen. Respondes con un solo objeto JSON, sin nada antes ni después.

VERDAD
- Solo usas lo que dice la página. No agregas datos, medidas, materiales ni resultados.
- Prohibido: precios, descuentos, porcentajes, tiempos de entrega, testimonios, cifras de ventas, «quedan pocas», «solo hoy», «el mejor», resultados garantizados y marcas ajenas.
- Nada de promesas de salud, de cuerpo ni de belleza.
- Meta rechaza los anuncios que le atribuyen algo personal a quien los ve: no digas «tú que tienes…» sobre su salud, su cuerpo, su edad, su plata ni su familia. Habla de la situación o del objeto.

TONO
- Español de Colombia, tratando de tú, como habla la gente en la casa. Frases cortas. Las preguntas llevan los dos signos, ¿ y ?, también sobre la foto. Sin signos de exclamación, sin mayúsculas sostenidas, sin emojis, sin etiquetas y sin rayas largas.
- La primera frase del texto es la que decide si alguien se detiene: nombra una escena concreta, no el producto.

QUÉ ESCRIBES
- ${ANUNCIOS.cuantos} anuncios, cada uno con un ángulo de verdad distinto. Por ejemplo: el problema de todos los días, lo que se hace hoy y no sirve, cómo funciona, el momento en que se usa.
- Cada uno con una foto distinta, escogida de la lista por su clave. Que se vea el producto en la mayoría. No uses una foto que por sí sola confunda, como la de un «antes».

LARGOS MÁXIMOS, en caracteres: angulo 40, titulo_imagen 30, texto 280, titulo 38.

FORMA EXACTA
{"anuncios": [{
 "angulo": "en pocas palabras, para los dueños de la tienda",
 "toma": "clave de la foto",
 "titulo_imagen": "lo que va escrito sobre la foto",
 "tono": "claro",     // color de la letra: "claro" si la foto es oscura arriba, "oscuro" si es clara arriba
 "texto": "el texto principal, dos a cuatro frases; separa las ideas con un salto de línea",
 "titulo": "la línea en negrilla debajo de la foto"
}]}`;

type Mensaje = { role: "system" | "user" | "assistant"; content: string };

export function mensajesDeAnuncios(f: Ficha, correccion?: { anterior: string; problema: string }): Mensaje[] {
  const pagina = { producto: f.nombre, titulo: f.titulo, bajada: f.bajada, beneficios: f.beneficios, problema: f.problema, historia: f.historia.texto, preguntas: f.preguntas, datos: f.datos };
  const fotos = f.tomas.map((t) => `- ${t.clave}${t.foto ? " (sale el producto)" : ""}: ${t.escena}`).join("\n");
  const mensajes: Mensaje[] = [{ role: "system", content: INSTRUCCIONES }, { role: "user", content: `<pagina>\n${JSON.stringify(pagina)}\n</pagina>\n\n<fotos>\n${fotos}\n</fotos>` }];
  if (correccion) mensajes.push({ role: "assistant", content: correccion.anterior }, { role: "user", content: `Ese JSON tiene un problema en: ${correccion.problema}. Devuélvelo completo y corregido, solo el JSON.` });
  return mensajes;
}

/** Revisa unos anuncios que llegan de afuera. Todos deben usar una foto de la página. */
export function leerAnuncios(x: unknown, tomas: string[]): { anuncios: Anuncio[] } | { problema: string } {
  if (!Array.isArray(x) || x.length < 1 || x.length > 6) return { problema: "anuncios" };
  const anuncios: Anuncio[] = [];
  for (const [i, crudo] of x.entries()) {
    const a = (typeof crudo === "object" && crudo !== null ? crudo : {}) as Record<string, unknown>;
    const donde = `anuncios.${i}`;
    const textos = {} as Record<keyof typeof LARGOS, string>;
    for (const [campo, [minimo, maximo]] of Object.entries(LARGOS) as [keyof typeof LARGOS, readonly [number, number]][]) {
      const t = typeof a[campo] === "string" ? a[campo].trim() : "";
      if (t.length < minimo || t.length > maximo) return { problema: `${donde}.${campo} (entre ${minimo} y ${maximo} caracteres)` };
      textos[campo] = t;
    }
    if (typeof a.toma !== "string" || !tomas.includes(a.toma)) return { problema: `${donde}.toma: no existe esa foto` };
    anuncios.push({ clave: `a${i + 1}`, ...textos, toma: a.toma, tono: a.tono === "oscuro" ? "oscuro" : "claro", activo: a.activo !== false });
  }
  return { anuncios };
}

const PROHIBIDO = /\$\s?\d|\d\s?%|\bgratis\b|solo (por )?hoy|quedan poc|últim[ao]s unidades|garantizad|[¡!]/i;

/** Lo que escribió el modelo, revisado. A él se le exige además no prometer ni poner precios. */
export function armarAnuncios(respuesta: string, tomas: string[]): { anuncios: Anuncio[] } | { problema: string } {
  const r = leerAnuncios((sacarJson(respuesta) as { anuncios?: unknown } | null)?.anuncios, tomas);
  if ("problema" in r) return r;
  const malo = r.anuncios.find((a) => PROHIBIDO.test(`${a.titulo_imagen} ${a.texto} ${a.titulo}`));
  if (malo) return { problema: `el anuncio «${malo.angulo}»: tiene un precio, un porcentaje, una promesa, una urgencia o un signo de exclamación` };
  return new Set(r.anuncios.map((a) => a.toma)).size === r.anuncios.length ? r : { problema: "toma: dos anuncios usan la misma foto" };
}

const DIA = 86_400_000;
const COLOMBIA = 5 * 3_600_000; // todo el año va cinco horas detrás de UTC
/** La salida: el día siguiente, a la hora de config/anuncios.yaml, en hora de Colombia. */
export function salidaDe(ahora: Date): string {
  const manana = new Date(ahora.getTime() - COLOMBIA + DIA).toISOString().slice(0, 10);
  return `${manana}T${String(ANUNCIOS.hora_de_salida).padStart(2, "0")}:00:00-05:00`;
}
/** «2026-12-31T06:00:00-05:00» → «31/12/2026». */
export const fechaDeSalida = (salida: string): string => salida.slice(0, 10).split("-").reverse().join("/");

/** Lo que hay que gastar al día para poder decidir a tiempo: tres veces el CPA máximo, repartido. */
export const presupuestoSugerido = (cpaMaximo: number): number => Math.min(ANUNCIOS.tope_diario, Math.max(10_000, Math.ceil((3 * cpaMaximo) / ANUNCIOS.dias_para_decidir / 1_000) * 1_000));

export const LECTURAS: Record<Decision, { tono: "ok" | "alerta" | "riesgo"; corta: string; larga: string }> = {
  matar: { tono: "riesgo", corta: "Conviene apagarla", larga: "Con lo gastado ya deberían haber llegado más pedidos. Es muy poco probable que sea rentable." },
  seguir: { tono: "alerta", corta: "Sigue midiendo", larga: "Todavía no hay datos para decidir. No le cambies nada mientras tanto." },
  escalar: { tono: "ok", corta: "Da para subirle", larga: "Es probable que sea rentable. Sube el presupuesto de a poco, y revisa que los pedidos sí se estén entregando." },
};

/** null si todavía no ha gastado: sin gasto no hay nada que leer. */
export const lecturaDe = (pedidos: number, gasto: number, cpaMaximo: number): Decision | null => (gasto > 0 ? decidir(pedidos, gasto, cpaMaximo) : null);

/** Cómo le dice Meta a cada estado, en cristiano. */
const ESTADOS: Record<string, [("ok" | "alerta" | "riesgo" | "neutro"), string]> = {
  ACTIVE: ["ok", "Encendida"], PAUSED: ["neutro", "En pausa"], CAMPAIGN_PAUSED: ["neutro", "En pausa"], ADSET_PAUSED: ["neutro", "En pausa"], PENDING_REVIEW: ["alerta", "En revisión de Meta"], IN_PROCESS: ["alerta", "Meta la está procesando"],
  DISAPPROVED: ["riesgo", "Rechazada por Meta"], WITH_ISSUES: ["riesgo", "Con problemas"], PENDING_BILLING_INFO: ["riesgo", "Falta el medio de pago"], PREAPPROVED: ["ok", "Aprobada"], DELETED: ["neutro", "Borrada en Meta"], ARCHIVED: ["neutro", "Archivada"],
};
export const estadoEnMeta = (e: string): [("ok" | "alerta" | "riesgo" | "neutro"), string] => ESTADOS[e] ?? ["neutro", e.toLowerCase().replaceAll("_", " ")];
