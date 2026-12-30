// Taller de imágenes: cuánto gasta cada modelo y cómo leer lo que devuelve. Lo usan la pantalla y el Worker.
import config from "../data/config.generated.json";

export const TALLER = config.imagenes;
export interface Tarifa { por_imagen?: number; por_foto?: number; por_paso?: number; por_foto_y_paso?: number; por_cuadro?: number; por_paso_fijo?: number }
export interface Modelo { clave: string; nombre: string; modelo: string; nota: string; usa_foto: boolean; pasos?: number; neuronas: Tarifa }
export interface Formato { clave: string; nombre: string; ancho: number; alto: number }

export const MODELOS = TALLER.modelos as Modelo[];
export const FORMATOS = TALLER.formatos as Formato[];
export const modeloDe = (clave: string): Modelo | undefined => MODELOS.find((m) => m.clave === clave);
export const formatoDe = (clave: string): Formato | undefined => FORMATOS.find((f) => f.clave === clave);

/** El modelo que alcanza para más páginas: es el que se usa si nadie escoge otro. */
export const ECONOMICO = TALLER.economico;

/** Neuronas aproximadas de una imagen, con las tarifas publicadas. Cada foto de referencia cuenta como un cuadro de 512×512. */
export function neuronasDe(m: Modelo, f: Formato, fotos: number | boolean): number {
  const t = m.neuronas;
  const cuadros = (f.ancho * f.alto) / (512 * 512);
  const pasos = m.pasos ?? 0;
  const foto = m.usa_foto ? ((t.por_foto ?? 0) + (t.por_foto_y_paso ?? 0) * pasos) * Number(fotos) : 0;
  return Math.ceil((t.por_imagen ?? 0) + (t.por_paso ?? 0) * pasos * cuadros + (t.por_cuadro ?? 0) * Math.ceil(cuadros) + (t.por_paso_fijo ?? 0) * pasos + foto);
}

/** El nombre que se muestra, también para la foto real y las que se hicieron por fuera. */
export const nombreDeModelo = (clave: string): string => ({ foto: "Foto real", subida: "Hecha por fuera", chatgpt: TALLER.chatgpt.nombre })[clave] ?? modeloDe(clave)?.nombre ?? clave;

export interface Guardada { id: number; tanda: string; producto: string | null; nombre: string; modelo: string; formato: string; escena: string; segundos: number | null; neuronas: number | null; mejor: number; fecha: string }

/** Una imagen que ChatGPT todavía no entrega, o que no pudo hacer. */
export interface Encargada { id: number; tanda: string; nombre: string; producto: string | null; formato: string; escena: string; fecha: string; estado: "pendiente" | "haciendo" | "fallo"; codigo: string | null }

/** Cada comparación con lo que ya tiene y lo que está esperando, la más nueva primero. */
export function agrupar(imagenes: Guardada[], encargos: Encargada[]): { tanda: string; imagenes: Guardada[]; encargos: Encargada[] }[] {
  const fecha = new Map<string, string>();
  for (const x of [...encargos, ...imagenes]) if (x.fecha > (fecha.get(x.tanda) ?? "")) fecha.set(x.tanda, x.fecha);
  return [...fecha].sort((a, b) => b[1].localeCompare(a[1])).map(([tanda]) => ({ tanda, imagenes: imagenes.filter((i) => i.tanda === tanda), encargos: encargos.filter((e) => e.tanda === tanda) }));
}

/** Cuántas veces quedó cada modelo como «la mejor». */
export function marcador(imagenes: Pick<Guardada, "modelo" | "mejor">[]): [string, number][] {
  const cuenta = new Map<string, number>();
  for (const i of imagenes) if (i.mejor) cuenta.set(i.modelo, (cuenta.get(i.modelo) ?? 0) + 1);
  return [...cuenta].sort((a, b) => b[1] - a[1]);
}
