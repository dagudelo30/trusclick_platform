// Un toque para preguntarle a Dropi por un producto: si sigue ahí, cuánto queda, cuánto cuesta y cuánto vale enviarlo.
import { useState } from "react";
import { Link } from "react-router-dom";
import { FALTA_CONECTAR, fechaCorta, mensajeDe } from "../lib/conexion";
import { avisosDe, envioPromedio, type Aviso, type Verificacion } from "../lib/dropi";
import { cop, num } from "../lib/formato";
import { ENLACE, Estado, SECUNDARIO } from "./ui";

const AVISOS: Record<Aviso, { tono: "riesgo" | "alerta" | "ok"; texto: string }> = {
  no_esta: { tono: "riesgo", texto: "No aparece en Dropi con ese nombre" },
  agotado: { tono: "riesgo", texto: "Agotado" },
  poco_stock: { tono: "alerta", texto: "Queda poco" },
  subio: { tono: "alerta", texto: "Subió de costo" },
  bajo: { tono: "ok", texto: "Bajó de costo" },
  sin_envio: { tono: "alerta", texto: "Nadie cotizó el envío" },
  envio_caro: { tono: "alerta", texto: "El envío sale más caro que en tu calculadora" },
};

function Resultado({ v, costo, flete }: { v: Verificacion; costo: number; flete: number }) {
  const avisos = avisosDe(v, costo, flete);
  const promedio = envioPromedio(v.envios);
  return (
    <div className="mt-2 rounded-lg bg-fondo p-3 text-sm text-tinta">
      <p className="flex flex-wrap items-center gap-1.5">
        {avisos.length === 0 && <Estado tono="ok">Todo como en la lista</Estado>}
        {avisos.map((a) => <Estado key={a} tono={AVISOS[a].tono}>{AVISOS[a].texto}</Estado>)}
        <span className="text-[13px] text-tenue">Dropi, {fechaCorta(v.fecha)}</span>
      </p>
      {!v.encontrado && <p className="mt-2">Pudo salir del catálogo o cambiar de nombre. Búscalo con «Ver en Dropi» antes de pautar.</p>}
      {v.encontrado && (
        <>
          <p className="cifras mt-2">
            {v.stock === null ? "Dropi no dice cuántas quedan" : `Quedan ${num(v.stock)}`}{v.variantes > 0 ? ` entre ${num(v.variantes)} variantes${v.agotadas > 0 ? `, ${num(v.agotadas)} agotadas` : ""}` : ""}.
            {v.costo !== null && ` Cuesta ${cop(v.costo)}${v.costo === costo ? "" : `; en la lista estaba a ${cop(costo)}`}.`}
          </p>
          {promedio !== null && <p className="cifras mt-1">Enviar una contra entrega, vendida a {cop(v.precio)}, vale {cop(promedio)} en promedio. Tu calculadora supone {cop(flete)}.</p>}
          <ul className="cifras mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-tenue">
            {v.envios.map((e) => <li key={e.ciudad}>{e.ciudad}: {e.minimo === null ? (e.motivo ?? "sin cotización") : `${cop(e.minimo)}, ${e.transportadora}`}</li>)}
          </ul>
        </>
      )}
    </div>
  );
}

export default function RevisionDropi({ v, costo, precio, flete, producto, verificar }: { v: Verificacion | undefined; costo: number; precio: number; flete: number; producto: string; verificar: (producto: string, precio: number) => Promise<string | null> }) {
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);
  const revisar = async () => {
    setOcupado(true);
    setFallo(await verificar(producto, precio));
    setOcupado(false);
  };
  return (
    <div className="mt-3" aria-busy={ocupado}>
      <button type="button" className={SECUNDARIO} disabled={ocupado} onClick={() => void revisar()}>{ocupado ? "Preguntándole a Dropi…" : v ? "Revisar otra vez en Dropi" : "Revisar en Dropi"}</button>
      {fallo !== null && <p role="alert" className="mt-2 text-sm text-riesgo">{mensajeDe(fallo, "Dropi")} {FALTA_CONECTAR.includes(fallo) && <Link className={ENLACE} to="/data-center">Ir a la conexión</Link>}</p>}
      {v && <Resultado v={v} costo={costo} flete={flete} />}
    </div>
  );
}
