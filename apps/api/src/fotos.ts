// Trae la foto de un producto desde donde la tenga el proveedor. El navegador no puede leerla directo de otro sitio.
import type { Buscar } from "./oauth";

/** Un Worker no se identifica solo, y muchos servidores rechazan con 403 a quien no dice quién es. */
const QUIEN = "Trusclick/1.0";

export type FotoTraida = { respuesta: Response } | { detalle: string };

/**
 * Los proveedores suben las fotos con etiquetas de toda clase («image/jpg», ninguna, «application/octet-stream»…), así que
 * solo se rechaza lo que claramente no es una foto. Quien decide de verdad es el navegador, al abrirla.
 */
export async function traerFoto(buscar: Buscar, direccion: string): Promise<FotoTraida> {
  const r = await buscar(direccion, { headers: { accept: "image/*,*/*;q=0.5", "user-agent": QUIEN }, redirect: "manual" }).catch(() => null);
  if (!r) return { detalle: "el sitio de la foto no respondió" };
  const tipo = (r.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!r.ok) return { detalle: `el sitio de la foto respondió ${r.status}` };
  if (/^text\/|html|xml|json|javascript|^video\/|^audio\/|pdf/.test(tipo)) return { detalle: `no es una foto, es ${tipo}` };
  const conocido = /^image\/(webp|jpeg|png|avif|gif)$/.test(tipo) ? tipo : tipo === "image/jpg" || tipo === "image/pjpeg" ? "image/jpeg" : "application/octet-stream";
  return { respuesta: new Response(r.body, { headers: { "content-type": conocido, "cache-control": "private, max-age=3600" } }) };
}
