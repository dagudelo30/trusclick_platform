// Lo que el taller hace en el navegador: achicar la foto, leer lo que devuelve cada modelo y hablar con la API.
import { armarFicha, leerLinea, type Encargo } from "./escritor";
import type { Ficha } from "./pagina";

export class Fallo extends Error {
  /** «detalle» es lo que dijo el servicio, cuando no se sabe explicar de otra forma. */
  constructor(readonly codigo: string, readonly detalle = "") {
    super(codigo);
  }
}

export const MENSAJES: Record<string, string> = {
  cuota: "Se acabó la cuota gratis de hoy. Se reinicia a las 7 p. m. No se cobra nada.",
  rechazada: "el filtro automático del modelo la bloqueó. Se equivoca seguido, sobre todo con fotos que traen marcas, letreros o personas. Prueba con una foto limpia del producto o con otro modelo.",
  modelo_fallo: "El modelo no respondió bien. Prueba de nuevo.",
  sin_ia: "La plataforma todavía no tiene acceso a los modelos de Cloudflare.",
  sin_openrouter: "Falta la llave de OpenRouter. Guárdala en los secretos de GitHub con el nombre OPENROUTER_API_KEY y vuelve a lanzar el Despliegue.",
  llave_mala: "OpenRouter no aceptó la llave. Revisa que esté activa, o crea otra y reemplázala en los secretos de GitHub.",
  sin_saldo: "Se acabó el saldo de OpenRouter. Recarga y sigue donde ibas: lo que ya está hecho no se pierde.",
  tope_llave: "La llave llegó a su límite. Súbelo en OpenRouter o espera a que se reinicie.",
  otra_region: "La empresa de ese modelo no lo ofrece en nuestra región. Escoge otro.",
  ocupado: "El modelo está ocupado. Espera un momento y pide las que faltan.",
  texto_malo: "Los textos salieron incompletos dos veces. Prueba de nuevo.",
  sin_chatgpt: "ChatGPT todavía no está conectado. Los pasos están en docs/12 del repositorio.",
  repo_publico: "ChatGPT solo se puede usar con el repositorio en privado. Cámbialo en GitHub y prueba de nuevo.",
  tope_chatgpt: "Ya se pidieron las imágenes de ChatGPT que caben en un día. El tope se cambia en config/imagenes.yaml.",
  cupo_chatgpt: "Tu plan de ChatGPT no tiene cupo por ahora. Espera a que se renueve y pídela otra vez.",
  permiso_chatgpt: "ChatGPT ya no acepta el permiso guardado. Hay que iniciar sesión otra vez: docs/12, paso 2.",
  chatgpt_tarde: "ChatGPT no respondió a tiempo. Pídela otra vez.",
  chatgpt_fallo: "ChatGPT no entregó la imagen. El motivo está en GitHub, pestaña Actions.",
  sin_foto: "No se pudo traer la foto del proveedor. Descárgala y súbela tú.",
  sin_apoyo: "Le falta la foto en que se apoya, que tampoco salió. Haz primero esa.",
  ficha_mala: "La plataforma no aceptó la ficha. Pásale este aviso a Claude.",
  no_existe: "Esa página ya no está. Recarga la lista.",
  faltan_laminas: "Todavía faltan láminas. Haz primero todas las fotos.",
  dato_malo: "Hay un dato que no se entiende.",
  foto_invalida: "Ese archivo no se pudo leer como imagen.",
  base: "La base de datos no respondió. Prueba de nuevo.",
  sin_respuesta: "No hubo conexión. Prueba de nuevo.",
};
export const mensajeDelTaller = (codigo: string): string => MENSAJES[codigo] ?? "Algo falló y no se sabe qué. Prueba de nuevo.";

/** Lo que se le muestra a la persona, con lo que dijo el servicio cuando ayuda a saber qué pasó. */
export const explicar = (e: unknown): string => {
  const [codigo, detalle] = e instanceof Fallo ? [e.codigo, e.detalle] : ["", ""];
  return `${mensajeDelTaller(codigo)}${detalle ? ` (${detalle})` : ""}`;
};

/** Una petición a la API del taller. Si falla, lanza el código que respondió. */
export async function pedir(ruta: string, cuerpo?: unknown, base = "/api/imagenes"): Promise<Response> {
  let r: Response;
  try {
    r = await fetch(`${base}${ruta}`, cuerpo === undefined ? {} : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) });
  } catch {
    throw new Fallo("sin_respuesta");
  }
  const tipo = r.headers.get("content-type") ?? "";
  if (!r.ok) {
    const { codigo = "", detalle } = (tipo.includes("json") ? await r.json() : {}) as { codigo?: string; detalle?: string };
    throw new Fallo(codigo, detalle);
  }
  if (tipo.includes("text/html")) throw new Fallo("local"); // sin la API, el servidor local devuelve la página
  return r;
}

/** Unos modelos entregan la imagen y otros un JSON con la imagen en base64, cada servicio en su propio campo. */
export async function leerImagen(r: Response): Promise<Blob> {
  if ((r.headers.get("content-type") ?? "").startsWith("image/")) return r.blob();
  const cuerpo = (await r.json().catch(() => null)) as { image?: unknown; result?: { image?: unknown }; data?: { b64_json?: unknown }[] } | null;
  const base64 = cuerpo?.data?.[0]?.b64_json ?? cuerpo?.image ?? cuerpo?.result?.image;
  if (typeof base64 !== "string" || !base64) throw new Fallo("modelo_fallo");
  const limpia = base64.replace(/^data:[^,]*,/, "");
  try {
    return new Blob([Uint8Array.from(atob(limpia), (l) => l.charCodeAt(0))]);
  } catch {
    throw new Fallo("modelo_fallo");
  }
}

/** Mantiene la proporción y nunca agranda. */
export function medidas(ancho: number, alto: number, maximo: number): [number, number] {
  const escala = Math.min(1, maximo / Math.max(ancho, alto));
  return [Math.max(1, Math.round(ancho * escala)), Math.max(1, Math.round(alto * escala))];
}

/** Vuelve a guardar la imagen más liviana, como texto. */
export async function comprimir(imagen: Blob, maximo: number, tipo: "image/webp" | "image/jpeg", calidad: number): Promise<string> {
  const mapa = await createImageBitmap(imagen).catch(() => {
    throw new Fallo("foto_invalida");
  });
  const [ancho, alto] = medidas(mapa.width, mapa.height, maximo);
  const lienzo = document.createElement("canvas");
  lienzo.width = ancho;
  lienzo.height = alto;
  const pincel = lienzo.getContext("2d");
  if (!pincel) throw new Fallo("foto_invalida");
  pincel.fillStyle = "#fff"; // una foto con fondo transparente quedaría negra en JPEG
  pincel.fillRect(0, 0, ancho, alto);
  pincel.drawImage(mapa, 0, 0, ancho, alto);
  mapa.close();
  return lienzo.toDataURL(tipo, calidad);
}

/** La foto real de una página. OpenRouter la recibe así; para los de Cloudflare se achica al pedir. */
export const paraPagina = (foto: Blob) => comprimir(foto, 800, "image/jpeg", 0.86);
/** La foto de referencia: los modelos de Cloudflare exigen menos de 512×512. */
export const paraReferencia = (foto: Blob) => comprimir(foto, 510, "image/jpeg", 0.9);
/** ChatGPT sí recibe la foto grande: conserva mejor los detalles del producto. */
export const paraChatgpt = (foto: Blob) => comprimir(foto, 1_024, "image/jpeg", 0.88);
export const paraGuardar = (imagen: Blob) => comprimir(imagen, 1_440, "image/webp", 0.86);

/** Encarga los textos y arma la ficha. Si algo no cuadra, se lo devuelve al modelo una vez para que lo corrija. */
export async function escribirFicha(encargo: Encargo, avanza: (letras: number) => void): Promise<Ficha> {
  let correccion: Encargo["correccion"];
  for (let intento = 1; ; intento++) {
    const { ofertas, ...resto } = encargo;
    const r = await pedir("/escribir", { ...resto, ...(correccion ? { correccion } : {}) }, "/api/paginas");
    if (!r.body) throw new Fallo("modelo_fallo");
    const lector = r.body.pipeThrough(new TextDecoderStream()).getReader();
    let [texto, resta, cortada] = ["", "", false];
    for (;;) {
      const { value, done } = await lector.read().catch(() => { throw new Fallo("sin_respuesta"); });
      const lineas = (resta + (value ?? "") + (done ? "\n" : "")).split("\n");
      resta = lineas.pop() ?? "";
      for (const linea of lineas) {
        const trozo = leerLinea(linea);
        if (trozo?.error) throw new Fallo(trozo.error.codigo === 402 ? "sin_saldo" : trozo.error.codigo === 429 ? "ocupado" : "modelo_fallo", trozo.error.mensaje.slice(0, 160));
        texto += trozo?.texto ?? "";
        cortada ||= trozo?.cortada ?? false;
      }
      avanza(texto.length);
      if (done) break;
    }
    const armada = armarFicha(texto, ofertas);
    if ("ficha" in armada) return armada.ficha;
    if (intento === 2 || cortada || !texto) throw new Fallo("texto_malo", armada.problema);
    correccion = { anterior: texto, problema: armada.problema };
  }
}
