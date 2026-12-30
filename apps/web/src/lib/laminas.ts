// Arma cada lámina en el navegador: las fotos las hizo el modelo y el texto lo pone este código. Así el español sale
// siempre bien escrito, una misma foto sirve para varias láminas y cambiar una palabra no cuesta otra imagen.
import type { Lamina } from "./pagina";

const [ANCHO, ALTO_DE_PAGINA] = [960, 1280];
const TINTA = "#0b2a63";
const FONDO = "#f4f6fb";
const MARCA = "#1565b0";
const fuente = (tam: number, peso = 800) => `${peso} ${tam}px "Sora Variable", "Sora", "Segoe UI", sans-serif`;

/** Parte un texto en renglones que quepan. Recibe cómo medir para poder probarlo sin pantalla. */
export function renglones(texto: string, ancho: number, medir: (t: string) => number): string[] {
  const salida: string[] = [];
  let actual = "";
  for (const palabra of texto.split(/\s+/).filter(Boolean)) {
    const prueba = actual ? `${actual} ${palabra}` : palabra;
    if (actual && medir(prueba) > ancho) {
      salida.push(actual);
      actual = palabra;
    } else actual = prueba;
  }
  return actual ? [...salida, actual] : salida;
}

/** Qué pedazo de la foto se usa para llenar un espacio sin deformarla. «foco» va de 0 (arriba) a 1 (abajo). */
export function recorte(ancho: number, alto: number, aAncho: number, aAlto: number, foco = 0.5): [number, number, number, number] {
  const escala = Math.max(aAncho / ancho, aAlto / alto);
  const [w, h] = [aAncho / escala, aAlto / escala];
  return [Math.max(0, (ancho - w) / 2), Math.max(0, (alto - h) * foco), w, h]; // el máximo quita restos de redondeo
}

type Pincel = CanvasRenderingContext2D;
interface Letra { tam: number; color?: string; peso?: number; centrado?: boolean; maximo?: number; sombra?: string }

/** Escribe un texto dentro de un ancho; si no cabe en los renglones permitidos, lo achica. Devuelve dónde termina. */
function escribir(p: Pincel, texto: string, x: number, y: number, ancho: number, { tam, color = TINTA, peso = 800, centrado = false, maximo = 2, sombra }: Letra): number {
  let lineas: string[] = [];
  for (; tam > 18; tam -= 2) {
    p.font = fuente(tam, peso);
    lineas = renglones(texto, ancho, (t) => p.measureText(t).width);
    if (lineas.length <= maximo && lineas.every((l) => p.measureText(l).width <= ancho)) break;
  }
  p.save();
  p.fillStyle = color;
  p.textAlign = centrado ? "center" : "left";
  p.textBaseline = "top";
  if (sombra) Object.assign(p, { shadowColor: sombra, shadowBlur: tam * 0.35 });
  lineas.forEach((l, i) => p.fillText(l, centrado ? x + ancho / 2 : x, y + i * tam * 1.14));
  p.restore();
  return y + lineas.length * tam * 1.14;
}

function poner(p: Pincel, foto: ImageBitmap, x: number, y: number, w: number, h: number, { radio = 0, foco = 0.5 } = {}) {
  p.save();
  p.beginPath();
  p.roundRect(x, y, w, h, radio);
  p.clip();
  p.drawImage(foto, ...recorte(foto.width, foto.height, w, h, foco), x, y, w, h);
  p.restore();
}

function ficha(p: Pincel, numero: number, x: number, y: number, r = 34) {
  p.fillStyle = MARCA;
  p.beginPath();
  p.arc(x, y, r, 0, Math.PI * 2);
  p.fill();
  p.save();
  Object.assign(p, { fillStyle: "#fff", font: fuente(r * 1.1), textAlign: "center", textBaseline: "middle" });
  p.fillText(String(numero), x, y + 2);
  p.restore();
}

function senal(p: Pincel, bien: boolean, x: number, y: number, tam: number) {
  p.save();
  p.beginPath();
  if (bien) { p.moveTo(x, y + tam * 0.55); p.lineTo(x + tam * 0.38, y + tam * 0.9); p.lineTo(x + tam, y + tam * 0.1); }
  else { p.moveTo(x, y); p.lineTo(x + tam, y + tam); p.moveTo(x + tam, y); p.lineTo(x, y + tam); }
  Object.assign(p, { lineCap: "round", lineJoin: "round" });
  for (const [ancho, color] of [[tam * 0.38, "#fff"], [tam * 0.22, bien ? "#157a4b" : "#c0344c"]] as const) { p.lineWidth = ancho; p.strokeStyle = color; p.stroke(); }
  p.restore();
}

/** Un velo arriba para que el título se lea sobre cualquier foto. */
function velo(p: Pincel, claro: boolean, alto: number, desdeAbajo = false, ALTO = ALTO_DE_PAGINA) {
  const g = p.createLinearGradient(0, desdeAbajo ? ALTO : 0, 0, desdeAbajo ? ALTO - alto : alto);
  const c = claro ? "255,255,255" : "4,10,31";
  g.addColorStop(0, `rgba(${c},.88)`);
  g.addColorStop(0.55, `rgba(${c},.6)`);
  g.addColorStop(1, `rgba(${c},0)`);
  p.fillStyle = g;
  p.fillRect(0, desdeAbajo ? ALTO - alto : 0, ANCHO, alto);
}

function dibujar(p: Pincel, l: Lamina, foto: (clave: string) => ImageBitmap, ALTO = ALTO_DE_PAGINA) {
  p.fillStyle = FONDO;
  p.fillRect(0, 0, ANCHO, ALTO);
  switch (l.tipo) {
    case "foto":
      return poner(p, foto(l.toma), 0, 0, ANCHO, ALTO);
    case "titulo": {
      const oscuro = l.tono === "oscuro"; // el color de la letra
      poner(p, foto(l.toma), 0, 0, ANCHO, ALTO);
      velo(p, oscuro, 420, false, ALTO);
      escribir(p, l.titulo, 60, 64, ANCHO - 120, { tam: 92, color: oscuro ? TINTA : "#fff", centrado: true });
      if (l.pie) {
        velo(p, oscuro, 240, true, ALTO);
        escribir(p, l.pie, 60, ALTO - 110, ANCHO - 120, { tam: 44, peso: 700, color: oscuro ? TINTA : "#fff", centrado: true, maximo: 1 });
      }
      return;
    }
    case "antes_despues": {
      const [banda, mitad] = [132, (ALTO - 132) / 2];
      poner(p, foto(l.antes), 0, 0, ANCHO, mitad);
      poner(p, foto(l.despues), 0, mitad + banda, ANCHO, mitad);
      p.fillStyle = MARCA;
      p.fillRect(0, mitad, ANCHO, banda);
      escribir(p, l.titulo, 40, mitad + 36, ANCHO - 80, { tam: 60, color: "#fff", centrado: true, maximo: 1 });
      escribir(p, "ANTES", 44, 36, 500, { tam: 54, color: "#fff", sombra: "rgba(4,10,31,.9)" });
      escribir(p, "DESPUÉS", 44, mitad + banda + 36, 500, { tam: 54, color: "#fff", sombra: "rgba(4,10,31,.9)" });
      return;
    }
    case "lista": {
      const inicio = escribir(p, l.titulo, 50, 50, ANCHO - 100, { tam: 78, centrado: true }) + 34;
      const alto = (ALTO - inicio - 40) / l.filas.length;
      l.filas.forEach((f, i) => {
        const y = inicio + i * alto;
        p.fillStyle = "#c9d6ea";
        p.fillRect(50, y, ANCHO - 100, 3);
        poner(p, foto(f.toma), 50, y + 18, 330, alto - 36, { radio: 18 });
        escribir(p, f.texto, 420, y + alto / 2 - 58, ANCHO - 470, { tam: 54 });
      });
      return;
    }
    case "pasos": {
      const inicio = escribir(p, l.titulo, 50, 46, ANCHO - 100, { tam: 74, centrado: true, maximo: 1 }) + 24;
      const alto = (ALTO - inicio) / l.filas.length;
      l.filas.forEach((f, i) => {
        const y = inicio + i * alto;
        poner(p, foto(f.toma), 0, y + 104, ANCHO, alto - 104, { foco: 0.45 });
        ficha(p, i + 1, 84, y + 50, 38);
        escribir(p, f.texto, 144, y + 22, ANCHO - 200, { tam: 50, maximo: 1 });
      });
      return;
    }
    case "partes": {
      poner(p, foto(l.toma), 0, 0, ANCHO, ALTO);
      velo(p, true, 330, false, ALTO);
      escribir(p, l.titulo, 50, 56, ANCHO - 100, { tam: 96, centrado: true, maximo: 1 });
      const alto = 128;
      const inicio = ALTO - l.partes.length * alto - 44;
      p.fillStyle = "rgba(255,255,255,.93)";
      p.beginPath();
      p.roundRect(40, inicio - 24, ANCHO - 80, l.partes.length * alto + 28, 28);
      p.fill();
      l.partes.forEach((t, i) => {
        ficha(p, i + 1, 106, inicio + i * alto + 52, 36);
        escribir(p, t, 166, inicio + i * alto + 28, ANCHO - 240, { tam: 44, peso: 700, maximo: 1 });
      });
      return;
    }
    case "contra": {
      p.fillStyle = "#fff";
      p.fillRect(0, 0, ANCHO, 170);
      escribir(p, l.titulo, 40, 42, ANCHO - 80, { tam: 88, centrado: true, maximo: 1 });
      const alto = (ALTO - 170) / l.mal.length;
      l.mal.forEach((f, i) => {
        const y = 170 + i * alto;
        poner(p, foto(f.toma), 24, y + 20, 336, alto - 118, { radio: 22 });
        senal(p, false, 52, y + 48, 58);
        escribir(p, f.texto, 14, y + alto - 90, 356, { tam: 34, centrado: true });
      });
      poner(p, foto(l.bien.toma), 384, 170, ANCHO - 384, ALTO - 170);
      senal(p, true, 590, 210, 150);
      p.fillStyle = MARCA;
      p.fillRect(384, ALTO - 128, ANCHO - 384, 128);
      escribir(p, l.bien.texto, 404, ALTO - 94, ANCHO - 424, { tam: 54, color: "#fff", centrado: true, maximo: 1 });
    }
  }
}

const abiertas = new Map<string, Promise<ImageBitmap>>(); // una foto sale en varias láminas
const abrir = (datos: string) => {
  const ya = abiertas.get(datos);
  if (ya) return ya;
  const nueva = fetch(datos).then((r) => r.blob()).then((b) => createImageBitmap(b));
  abiertas.set(datos, nueva);
  return nueva;
};

async function lienzoCon(l: Lamina, claves: string[], fotos: Record<string, string>, ALTO: number, escala: number): Promise<HTMLCanvasElement | null> {
  if (claves.some((c) => !fotos[c])) return null;
  await Promise.all([document.fonts.load(fuente(80)), document.fonts.load(fuente(40, 700))]).catch(() => null);
  const mapas = new Map(await Promise.all(claves.map(async (c) => [c, await abrir(fotos[c])] as const)));
  const lienzo = document.createElement("canvas");
  [lienzo.width, lienzo.height] = [ANCHO * escala, ALTO * escala];
  const pincel = lienzo.getContext("2d");
  if (!pincel) return null;
  pincel.scale(escala, escala);
  dibujar(pincel, l, (c) => mapas.get(c) as ImageBitmap, ALTO);
  return lienzo;
}

/** La lámina terminada como imagen, o null si todavía le falta alguna foto. */
export async function armarLamina(l: Lamina, claves: string[], fotos: Record<string, string>): Promise<string | null> {
  const lienzo = await lienzoCon(l, claves, fotos, ALTO_DE_PAGINA, 1);
  if (!lienzo) return null;
  const webp = lienzo.toDataURL("image/webp", 0.8);
  return webp.startsWith("data:image/webp") ? webp : lienzo.toDataURL("image/jpeg", 0.82); // Safari no guarda en WebP y devolvería un PNG enorme
}

/** La imagen de un anuncio: 1080×1350, la medida que Meta pide para el celular, en JPEG. */
export async function armarImagenDeAnuncio(a: { toma: string; titulo_imagen: string; tono: "claro" | "oscuro" }, foto: string): Promise<string | null> {
  const lienzo = await lienzoCon({ clave: "anuncio", alt: "", tipo: "titulo", toma: a.toma, titulo: a.titulo_imagen, tono: a.tono }, [a.toma], { [a.toma]: foto }, 1200, 1.125);
  return lienzo?.toDataURL("image/jpeg", 0.88) ?? null;
}
