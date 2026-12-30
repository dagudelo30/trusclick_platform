// Los textos y los precios de una página, para corregirlos a mano. Cambiar una palabra no cuesta otra foto: las láminas se
// vuelven a armar con las que ya hay.
import { useMemo, useState } from "react";
import { camposDeTexto, conCambios } from "../lib/escritor";
import type { Ficha } from "../lib/pagina";
import { explicar } from "../lib/taller";
import { Campo, ENTRADA, ErrorBloque, PRINCIPAL } from "./ui";

export default function TextosDePagina({ ficha, guardar }: { ficha: Ficha; guardar: (f: Ficha) => Promise<void> }) {
  const [cambios, setCambios] = useState<Record<string, string>>({});
  const [estado, setEstado] = useState<"quieto" | "guardando" | "guardado">("quieto");
  const [fallo, setFallo] = useState<string | null>(null);
  const campos = useMemo(() => camposDeTexto(ficha), [ficha]);
  const cambiar = (clave: string, valor: string) => { setEstado("quieto"); setCambios((x) => ({ ...x, [clave]: valor })); };
  const enviar = async () => {
    setEstado("guardando");
    setFallo(null);
    try {
      const textos = campos.filter((c) => cambios[c.ruta.join(".")] !== undefined).map((c) => ({ ruta: c.ruta, valor: cambios[c.ruta.join(".")].trim() }));
      const precios = ficha.ofertas.flatMap((_, i) => (cambios[`precio.${i}`] === undefined ? [] : [{ ruta: ["ofertas", i, "precio"], valor: Number(cambios[`precio.${i}`]) }]));
      await guardar(conCambios(ficha, [...textos, ...precios]));
      setCambios({});
      setEstado("guardado");
    } catch (e) {
      setFallo(explicar(e));
      setEstado("quieto");
    }
  };
  return (
    <details className="rounded-xl border border-linea bg-superficie p-4 sm:p-5">
      <summary className="cursor-pointer font-display text-[15px] font-semibold text-tinta">Corregir textos y precios</summary>
      <form className="mt-4" onSubmit={(e) => { e.preventDefault(); void enviar(); }}>
        <div className="grid gap-3 sm:grid-cols-3">
          {ficha.ofertas.map((o, i) => <Campo key={o.unidades} id={`t-precio-${i}`} etiqueta={`Precio de ${o.unidades}`}><input id={`t-precio-${i}`} type="number" min={1000} step={10} required className={ENTRADA} value={cambios[`precio.${i}`] ?? o.precio} onChange={(e) => cambiar(`precio.${i}`, e.target.value)} /></Campo>)}
        </div>
        <div className="mt-3 grid max-h-[32rem] gap-3 overflow-y-auto pr-1 md:grid-cols-2">
          {campos.map(({ ruta, etiqueta, valor }) => {
            const clave = ruta.join(".");
            const comun = { id: `t-${clave}`, required: true, className: ENTRADA, value: cambios[clave] ?? valor };
            return <Campo key={clave} id={comun.id} etiqueta={etiqueta}>{valor.length > 60 ? <textarea rows={3} {...comun} onChange={(e) => cambiar(clave, e.target.value)} /> : <input {...comun} onChange={(e) => cambiar(clave, e.target.value)} />}</Campo>;
          })}
        </div>
        {fallo && <div className="mt-3"><ErrorBloque titulo="No se guardó">{fallo}</ErrorBloque></div>}
        <div className="mt-4 flex items-center gap-3">
          <button type="submit" className={PRINCIPAL} disabled={Object.keys(cambios).length === 0 || estado === "guardando"}>{estado === "guardando" ? "Guardando…" : "Guardar cambios"}</button>
          <p role="status" className="text-sm text-tenue">{estado === "guardado" ? "Guardado." : Object.keys(cambios).length > 0 ? "Hay cambios sin guardar." : ""}</p>
        </div>
      </form>
    </details>
  );
}
