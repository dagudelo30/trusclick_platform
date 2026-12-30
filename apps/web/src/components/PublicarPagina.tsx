// Publicar una página en la tienda, y enlazarla con el producto de Dropi que se va a despachar.
import { useState } from "react";
import { Link } from "react-router-dom";
import { fechaCorta } from "../lib/conexion";
import { faltaDelVendedor } from "../lib/tienda";
import { codigoDe, mensajeDePedido, pedirTienda, type Tienda } from "../lib/tienda-api";
import { BuscarEnDropi } from "./NuevaPagina";
import { Afuera, ENLACE, ErrorBloque, Estado, Panel, PRINCIPAL, SECUNDARIO } from "./ui";

export default function PublicarPagina({ pagina, laminas, tienda, alCambiarProducto }: { pagina: { id: number; producto: string | null; producto_nombre: string | null }; laminas: Record<string, string> | null; tienda: Tienda; alCambiarProducto: (id: string, nombre: string) => void }) {
  const [avance, setAvance] = useState<string | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const [buscando, setBuscando] = useState(false);
  if (!tienda.datos) return null;
  const { vendedor, publicadas, direccion } = tienda.datos;
  const publicada = publicadas.find((p) => p.pagina === pagina.id);
  const falta = faltaDelVendedor(vendedor);
  const enlace = publicada && `${direccion}/${publicada.ruta}`;

  const hacer = async (texto: string, accion: () => Promise<unknown>) => {
    setAvance(texto);
    setFallo(null);
    await accion().then(() => tienda.cargar()).catch((e: unknown) => setFallo(mensajeDePedido(codigoDe(e))));
    setAvance(null);
  };
  const publicar = () => hacer("Subiendo las láminas…", async () => {
    const lote = String(Date.now());
    const todas = Object.entries(laminas ?? {});
    for (const [i, [clave, datos]] of todas.entries()) {
      setAvance(`Subiendo las láminas… ${i + 1} de ${todas.length}`);
      await pedirTienda("/lamina", { pagina: pagina.id, lote, clave, datos });
    }
    await pedirTienda("/publicar", { pagina: pagina.id, lote });
  });
  const enlazar = (id: string, nombre: string) => hacer("Enlazando…", async () => {
    await pedirTienda("/producto", { pagina: pagina.id, producto: id, nombre });
    alCambiarProducto(id, nombre);
    setBuscando(false);
  });

  return (
    <Panel titulo="Publicar en la tienda">
      <p className="text-sm text-tinta">
        {!publicada ? <Estado tono="neutro">Sin publicar</Estado> : publicada.activa !== 1 ? <Estado tono="neutro">Pausada</Estado> : falta.length > 0 ? <Estado tono="alerta">Publicada como prueba</Estado> : <Estado tono="ok">Abierta al público</Estado>}
        {publicada && enlace && <span className="ml-2"><Afuera a={enlace}>{enlace.replace("https://", "")}</Afuera> <span className="text-tenue">desde el {fechaCorta(publicada.fecha)}</span></span>}
      </p>
      {falta.length > 0 && <p className="mt-2 max-w-[75ch] text-sm text-tinta">Puedes publicarla ya para probar el recorrido: sale con un aviso de prueba arriba. Para vender de verdad falta: {falta.join(", ")}. Se llenan en <Link className={ENLACE} to="/tienda">Tienda</Link>, y al completarlos se quita el aviso.</p>}
      <p className="mt-3 text-sm text-tinta">
        <span className="text-tenue">Se despacha desde: </span>{pagina.producto ? <>{pagina.producto_nombre ?? "producto de Dropi"} (Dropi {pagina.producto})</> : <Estado tono="alerta">Sin enlazar con Dropi</Estado>}{" "}
        <button type="button" className={ENLACE} disabled={avance !== null} onClick={() => setBuscando(!buscando)}>{buscando ? "Cancelar" : pagina.producto ? "Cambiar" : "Enlazar"}</button>
      </p>
      {buscando && <div className="mt-3 rounded-lg border border-linea p-3"><BuscarEnDropi soloDatos escoger={(p) => void enlazar(p.id, p.nombre)} /></div>}
      {fallo && <div className="mt-3"><ErrorBloque titulo="No se pudo">{fallo}</ErrorBloque></div>}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" className={PRINCIPAL} disabled={avance !== null || !laminas} onClick={() => void publicar()}>{publicada ? "Publicar los cambios" : "Publicar"}</button>
        {publicada && <button type="button" className={SECUNDARIO} disabled={avance !== null} onClick={() => void hacer("Un momento…", () => pedirTienda("/activa", { pagina: pagina.id, activa: publicada.activa !== 1 }))}>{publicada.activa === 1 ? "Pausar" : "Volver a abrir"}</button>}
        {publicada?.activa === 1 && <Link className={`text-sm ${ENLACE}`} to={`/anuncios?pagina=${pagina.id}`}>Hacer anuncios</Link>}
        <p role="status" className="text-sm text-tenue">{avance ?? (laminas ? "" : "Primero deben estar todas las fotos.")}</p>
      </div>
    </Panel>
  );
}
