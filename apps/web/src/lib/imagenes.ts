// Taller de imágenes: cuánto gasta cada modelo y cómo leer lo que devuelve. Lo usan la pantalla y el Worker.
import config from "../data/config.generated.json";

export const TALLER = config.imagenes;
export interface Tarifa { por_imagen?: number; por_foto?: number; por_paso?: number; por_foto_y_paso?: number; por_cuadro?: number; por_paso_fijo?: number }
/** Los de OpenRouter tienen precio en dólares; los de Cloudflare, en neuronas. */
export interface Modelo { clave: string; nombre: string; modelo: string; nota: string; usa_foto: boolean; proveedor?: "openrouter"; dolares?: number; resolucion?: string; salida?: string; pasos?: number; neuronas?: Tarifa }
export interface Formato { clave: string; nombre: string; ancho: number; alto: number; relacion: string }

export const MODELOS = TALLER.modelos as Modelo[];
export const FORMATOS = TALLER.formatos as Formato[];
export const modeloDe = (clave: string): Modelo | undefined => MODELOS.find((m) => m.clave === clave);
export const formatoDe = (clave: string): Formato | undefined => FORMATOS.find((f) => f.clave === clave);

/** El de las páginas. Si falta la llave de OpenRouter, se usa el económico, que es gratis. */
export const PRINCIPAL = TALLER.principal;
export const ECONOMICO = TALLER.economico;
/** Con cuál se sigue cuando uno no se ofrece en la región. null si ya se probaron todos. */
export const respaldoDe = (probados: string[]): string | null => [PRINCIPAL, ...(TALLER.respaldos as string[])].find((m) => !probados.includes(m)) ?? null;
export const esDeOpenRouter = (clave: string): boolean => modeloDe(clave)?.proveedor === "openrouter";

/** Neuronas aproximadas de una imagen, con las tarifas publicadas. Cada foto de referencia cuenta como un cuadro de 512×512. */
export function neuronasDe(m: Modelo, f: Formato, fotos: number | boolean): number {
  const t = m.neuronas;
  if (!t) return 0;
  const cuadros = (f.ancho * f.alto) / (512 * 512);
  const pasos = m.pasos ?? 0;
  const foto = m.usa_foto ? ((t.por_foto ?? 0) + (t.por_foto_y_paso ?? 0) * pasos) * Number(fotos) : 0;
  return Math.ceil((t.por_imagen ?? 0) + (t.por_paso ?? 0) * pasos * cuadros + (t.por_cuadro ?? 0) * Math.ceil(cuadros) + (t.por_paso_fijo ?? 0) * pasos + foto);
}

/** «US$0,21». Menos de un centavo se muestra como un centavo: así nunca parece gratis. */
export const enDolares = (n: number): string => `US$${(n > 0 ? Math.max(n, 0.01) : 0).toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Lo que le queda a la llave de OpenRouter antes de llegar a su límite. */
export interface Saldo { tope: number | null; queda: number | null; reinicio: string | null }
export function fraseDelSaldo(s: Saldo): string {
  if (s.tope === null || s.queda === null) return "La llave de OpenRouter no tiene límite. Ponle uno mensual para que no se pase.";
  const cada = ({ monthly: " este mes", weekly: " esta semana", daily: " hoy" })[s.reinicio ?? ""] ?? "";
  return `A la llave le quedan ${enDolares(s.queda)} de ${enDolares(s.tope)}${cada}.`;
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
