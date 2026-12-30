// La ficha de una página de venta: textos, precios, qué fotos hay que hacer y con cuáles se arma cada lámina.
// La usan la pantalla y el Worker. Los textos nunca van en el código: llegan en un archivo y viven en la base.
export interface Toma { clave: string; escena: string; foto: boolean; apoyo?: string[] }
interface Base { clave: string; alt: string }
interface Renglon { toma: string; texto: string }
export type Lamina = Base & (
  | { tipo: "foto"; toma: string }
  | { tipo: "titulo"; toma: string; titulo: string; tono: "claro" | "oscuro"; pie?: string }
  | { tipo: "antes_despues"; antes: string; despues: string; titulo: string }
  | { tipo: "lista"; titulo: string; filas: Renglon[] }
  | { tipo: "pasos"; titulo: string; filas: Renglon[] }
  | { tipo: "partes"; toma: string; titulo: string; partes: string[] }
  | { tipo: "contra"; titulo: string; mal: Renglon[]; bien: Renglon }
);
export interface Ficha {
  nombre: string; producto_visual: string; estilo: string;
  franja: string; titulo: string; bajada: string; beneficios: string[];
  problema: { titulo: string; puntos: string[]; cierre: string };
  ofertas: { unidades: number; texto: string; precio: number }[]; destacada: number; adelantado: number;
  devolucion: { titulo: string; texto: string };
  galeria: string[];
  usos: { titulo: string; laminas: { clave: string; texto: string }[]; aviso: string };
  datos: { valor: string; texto: string }[];
  historia: { lamina: string; titulo: string; texto: string };
  comparar: { antes: string; despues: string; titulo: string; texto: string };
  tabla: { titulo: string; columnas: string[]; filas: string[][] };
  preguntas: { p: string; r: string }[];
  cierre: { titulo: string; texto: string };
  avisos: string[];
  entrega?: string;
  vendedor?: { nombre?: string; nit?: string; direccion?: string; telefono?: string; correo?: string };
  tomas: Toma[]; laminas: Lamina[];
  /** Las imágenes contra las que se compara, por lámina. */
  referencias?: Record<string, string>;
  comparada_con?: string;
}

/** Las fotos con que se arma una lámina. */
export function tomasDe(l: Lamina): string[] {
  switch (l.tipo) {
    case "antes_despues": return [l.antes, l.despues];
    case "lista": case "pasos": return l.filas.map((f) => f.toma);
    case "contra": return [...l.mal.map((f) => f.toma), l.bien.toma];
    default: return [l.toma];
  }
}

/** La instrucción completa para el modelo. */
export const escenaDe = (f: Ficha, t: Toma): string => [t.escena, t.foto ? `The product is ${f.producto_visual}. Keep it identical to the first reference image.` : "", f.estilo].filter(Boolean).join(" ");

/** Primero las que no dependen de otra. Una toma con apoyo necesita que esa foto ya exista. */
export function enOrden(tomas: Toma[]): Toma[] {
  const listas = new Set<string>();
  const salida: Toma[] = [];
  let faltan = [...tomas];
  while (faltan.length > 0) {
    const siguientes = faltan.filter((t) => (t.apoyo ?? []).every((a) => listas.has(a)));
    if (siguientes.length === 0) throw new Error("apoyos en círculo");
    for (const t of siguientes) listas.add(t.clave);
    salida.push(...siguientes);
    faltan = faltan.filter((t) => !listas.has(t.clave));
  }
  return salida;
}

/** Lo que la ley y el sentido común piden antes de publicar (Ley 1480 de 2011, artículos 47 y 50). */
export function faltaParaPublicar(f: Ficha): string[] {
  const v = f.vendedor ?? {};
  const datos: [string, string | undefined][] = [["nombre del vendedor", v.nombre], ["NIT", v.nit], ["dirección", v.direccion], ["teléfono", v.telefono], ["correo", v.correo], ["tiempo de entrega", f.entrega]];
  return datos.filter(([, valor]) => !valor?.trim()).map(([nombre]) => nombre);
}

// ---------- Revisión de un archivo que llega de afuera ----------

const CLAVE = /^[a-z0-9][a-z0-9-]{0,39}$/;
type Objeto = Record<string, unknown>;
class Mal extends Error {}
const exigir = (bien: boolean, donde: string): void => { if (!bien) throw new Mal(donde); };
const objeto = (x: unknown, donde: string): Objeto => { exigir(typeof x === "object" && x !== null && !Array.isArray(x), donde); return x as Objeto; };
const lista = (x: unknown, donde: string, minimo: number, maximo: number): unknown[] => { exigir(Array.isArray(x) && x.length >= minimo && x.length <= maximo, donde); return x as unknown[]; };
const texto = (x: unknown, donde: string, maximo = 400): void => exigir(typeof x === "string" && x.trim().length > 0 && x.length <= maximo, donde);
const plata = (x: unknown, donde: string): void => exigir(typeof x === "number" && Number.isInteger(x) && x >= 1_000 && x <= 10_000_000, donde);
const campos = (x: unknown, donde: string, nombres: string[], maximo?: number): Objeto => { const o = objeto(x, donde); for (const n of nombres) texto(o[n], `${donde}.${n}`, maximo); return o; };

/** Devuelve la ficha si está completa y coherente, o dónde está el problema. */
export function leerFicha(cuerpo: unknown): { ficha: Ficha } | { problema: string } {
  try {
    const f = campos(cuerpo, "ficha", ["nombre", "producto_visual", "estilo", "franja", "titulo", "bajada"], 600);
    lista(f.beneficios, "beneficios", 1, 6).forEach((b, i) => texto(b, `beneficios.${i}`));
    const problema = campos(f.problema, "problema", ["titulo", "cierre"]);
    lista(problema.puntos, "problema.puntos", 1, 8).forEach((b, i) => texto(b, `problema.puntos.${i}`));
    const ofertas = lista(f.ofertas, "ofertas", 1, 4).map((x, i) => { const o = campos(x, `ofertas.${i}`, ["texto"]); plata(o.precio, `ofertas.${i}.precio`); exigir(Number.isInteger(o.unidades) && (o.unidades as number) > 0, `ofertas.${i}.unidades`); return o.unidades; });
    exigir(ofertas.includes(f.destacada), "destacada");
    exigir(typeof f.adelantado === "number" && f.adelantado >= 0 && f.adelantado <= 0.3, "adelantado");
    campos(f.devolucion, "devolucion", ["titulo", "texto"]);
    lista(f.datos, "datos", 1, 6).forEach((d, i) => campos(d, `datos.${i}`, ["valor", "texto"]));
    lista(f.preguntas, "preguntas", 1, 12).forEach((d, i) => campos(d, `preguntas.${i}`, ["p", "r"], 800));
    lista(f.avisos, "avisos", 0, 6).forEach((a, i) => texto(a, `avisos.${i}`));
    campos(f.cierre, "cierre", ["titulo", "texto"]);
    const tabla = campos(f.tabla, "tabla", ["titulo"]);
    const columnas = lista(tabla.columnas, "tabla.columnas", 2, 4);
    columnas.forEach((x, i) => texto(x, `tabla.columnas.${i}`));
    lista(tabla.filas, "tabla.filas", 1, 8).forEach((x, i) => lista(x, `tabla.filas.${i}`, columnas.length + 1, columnas.length + 1).forEach((y, j) => texto(y, `tabla.filas.${i}.${j}`)));

    const tomas = lista(f.tomas, "tomas", 1, 40).map((x, i) => { const t = campos(x, `tomas.${i}`, ["clave", "escena"], 1_200); exigir(CLAVE.test(String(t.clave)) && typeof t.foto === "boolean", `tomas.${i}`); return t as unknown as Toma; });
    const claves = new Set(tomas.map((t) => t.clave));
    exigir(claves.size === tomas.length, "tomas repetidas");
    for (const t of tomas) if (t.apoyo !== undefined) lista(t.apoyo, `tomas.${t.clave}.apoyo`, 1, 2).forEach((a) => exigir(claves.has(String(a)), `tomas.${t.clave}.apoyo`));
    enOrden(tomas);

    const laminas = lista(f.laminas, "laminas", 1, 40).map((x, i) => {
      const donde = `laminas.${i}`;
      const l = campos(x, donde, ["clave", "alt", "tipo"]);
      const renglones = (y: unknown, minimo: number, maximo: number) => lista(y, donde, minimo, maximo).forEach((r) => campos(r, donde, ["toma", "texto"]));
      if (l.tipo === "titulo") { campos(l, donde, ["toma", "titulo"]); exigir(l.tono === "claro" || l.tono === "oscuro", `${donde}.tono`); if (l.pie !== undefined) texto(l.pie, `${donde}.pie`); }
      else if (l.tipo === "antes_despues") campos(l, donde, ["antes", "despues", "titulo"]);
      else if (l.tipo === "lista") { texto(l.titulo, donde); renglones(l.filas, 2, 5); }
      else if (l.tipo === "pasos") { texto(l.titulo, donde); renglones(l.filas, 2, 4); }
      else if (l.tipo === "partes") { campos(l, donde, ["toma", "titulo"]); lista(l.partes, donde, 1, 4).forEach((p) => texto(p, donde)); }
      else if (l.tipo === "contra") { texto(l.titulo, donde); renglones(l.mal, 1, 3); campos(l.bien, donde, ["toma", "texto"]); }
      else { exigir(l.tipo === "foto", `${donde}.tipo`); texto(l.toma, donde); }
      exigir(CLAVE.test(String(l.clave)), donde);
      for (const t of tomasDe(l as unknown as Lamina)) exigir(claves.has(t), `${donde}: no existe la toma ${t}`);
      return String(l.clave);
    });
    exigir(new Set(laminas).size === laminas.length, "láminas repetidas");
    const existe = (x: unknown, donde: string) => exigir(laminas.includes(String(x)), `${donde}: no existe esa lámina`);
    lista(f.galeria, "galeria", 1, 12).forEach((x) => existe(x, "galeria"));
    const usos = campos(f.usos, "usos", ["titulo", "aviso"]);
    lista(usos.laminas, "usos.laminas", 1, 6).forEach((x) => existe(campos(x, "usos.laminas", ["clave", "texto"]).clave, "usos"));
    existe(campos(f.historia, "historia", ["titulo", "texto", "lamina"]).lamina, "historia");
    const comparar = campos(f.comparar, "comparar", ["titulo", "texto", "antes", "despues"]);
    existe(comparar.antes, "comparar");
    existe(comparar.despues, "comparar");
    if (f.entrega !== undefined) texto(f.entrega, "entrega");
    if (f.vendedor !== undefined) for (const [k, v] of Object.entries(objeto(f.vendedor, "vendedor"))) exigir(typeof v === "string" && v.length <= 200, `vendedor.${k}`);
    if (f.comparada_con !== undefined) texto(f.comparada_con, "comparada_con", 30);
    if (f.referencias !== undefined) for (const [k, v] of Object.entries(objeto(f.referencias, "referencias"))) { existe(k, "referencias"); exigir(typeof v === "string" && v.startsWith("https://") && v.length <= 400, `referencias.${k}`); }
    return { ficha: cuerpo as Ficha };
  } catch (error) {
    return { problema: error instanceof Mal ? error.message : "apoyos en círculo" };
  }
}
