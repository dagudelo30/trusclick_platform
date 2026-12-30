// Lo que el taller hace en el navegador: achicar la foto, leer lo que devuelve cada modelo y hablar con la API.
export class Fallo extends Error {
  /** «detalle» es lo que dijo el servicio, cuando no se sabe explicar de otra forma. */
  constructor(readonly codigo: string, readonly detalle = "") {
    super(codigo);
  }
}

export const MENSAJES: Record<string, string> = {
  cuota: "Se acabó la cuota gratis de hoy. Se reinicia a las 7 p. m. No se cobra nada.",
  rechazada: "el filtro automático de Cloudflare la bloqueó tres veces seguidas. Se equivoca seguido, sobre todo con fotos que traen marcas, letreros o personas. Prueba con una foto limpia del producto o con otro modelo.",
  modelo_fallo: "El modelo no respondió bien. Prueba de nuevo.",
  sin_ia: "La plataforma todavía no tiene acceso a los modelos de Cloudflare.",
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

/** Unos modelos entregan la imagen y otros un JSON con la imagen en base64. */
export async function leerImagen(r: Response): Promise<Blob> {
  if ((r.headers.get("content-type") ?? "").startsWith("image/")) return r.blob();
  const cuerpo = (await r.json().catch(() => null)) as { image?: unknown; result?: { image?: unknown } } | null;
  const base64 = cuerpo?.image ?? cuerpo?.result?.image;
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

/** La foto de referencia: los modelos exigen menos de 512×512. */
export const paraReferencia = (foto: Blob) => comprimir(foto, 510, "image/jpeg", 0.9);
/** ChatGPT sí recibe la foto grande: conserva mejor los detalles del producto. */
export const paraChatgpt = (foto: Blob) => comprimir(foto, 1_024, "image/jpeg", 0.88);
export const paraGuardar = (imagen: Blob) => comprimir(imagen, 1_440, "image/webp", 0.86);
