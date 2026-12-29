// Cifrado de lo que no puede quedar legible en la base: AES-GCM de 256 bits con el secreto LLAVE_CONEXIONES,
// que solo existe en el Worker. Cada texto queda atado a su uso: lo cifrado para uno no se puede abrir como otro.
const LARGO_MINIMO = 32;

export const llaveValida = (llave: string | undefined): llave is string => (llave ?? "").trim().length >= LARGO_MINIMO;

export function aBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const b of bytes) binario += String.fromCharCode(b);
  return btoa(binario).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function deBase64Url(texto: string): Uint8Array<ArrayBuffer> {
  const binario = atob(texto.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(binario, (c) => c.charCodeAt(0));
}

export const aleatorio = (bytes = 32): string => aBase64Url(crypto.getRandomValues(new Uint8Array(bytes)));

export async function huella(texto: string): Promise<string> {
  return aBase64Url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto))));
}

async function importar(llave: string): Promise<CryptoKey> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(llave.trim()));
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function cifrar(llave: string, uso: string, valor: unknown): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cifrado = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: new TextEncoder().encode(uso) },
    await importar(llave),
    new TextEncoder().encode(JSON.stringify(valor)),
  );
  return `${aBase64Url(iv)}.${aBase64Url(new Uint8Array(cifrado))}`;
}

/** Lanza un error si el texto fue alterado, si se cifró con otra llave o si era para otro uso. */
export async function descifrar<T>(llave: string, uso: string, texto: string): Promise<T> {
  const [iv, cifrado] = texto.split(".");
  const claro = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: deBase64Url(iv ?? ""), additionalData: new TextEncoder().encode(uso) },
    await importar(llave),
    deBase64Url(cifrado ?? ""),
  );
  return JSON.parse(new TextDecoder().decode(claro)) as T;
}
