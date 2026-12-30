// La tienda pública: los datos de quien vende, que exige la ley, y las páginas que están publicadas.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Afuera, Campo, ENLACE, ENTRADA, ErrorBloque, Esqueleto, Estado, Panel, PRINCIPAL, Vacio } from "../components/ui";
import { num } from "../lib/formato";
import { faltaDelVendedor, type Vendedor } from "../lib/tienda";
import { Fallo } from "../lib/taller";
import { codigoDe, mensajeDePedido, pedirTienda, useTienda } from "../lib/tienda-api";

const CAMPOS: { k: keyof Vendedor; etiqueta: string; ayuda?: string; ejemplo?: string }[] = [
  { k: "marca", etiqueta: "Marca", ayuda: "La que ve el cliente en la página." },
  { k: "nombre", etiqueta: "Nombre de quien vende", ayuda: "Persona o empresa, como aparece en el RUT." },
  { k: "nit", etiqueta: "NIT", ayuda: "El del RUT, con el dígito de verificación.", ejemplo: "900.123.456-7" },
  { k: "direccion", etiqueta: "Dirección para notificaciones", ayuda: "Queda pública, con la ciudad.", ejemplo: "Calle 10 # 23-45, Cali" },
  { k: "whatsapp", etiqueta: "WhatsApp", ayuda: "A este número escriben los clientes.", ejemplo: "300 123 4567" },
  { k: "correo", etiqueta: "Correo" },
  { k: "entrega", etiqueta: "Tiempo de entrega", ayuda: "Sale en la página tal cual. Promete algo que se cumpla.", ejemplo: "Llega en 2 a 6 días hábiles" },
  { k: "pixel", etiqueta: "Identificador del pixel de Meta (opcional)", ayuda: "Solo los números. Sirve para medir los anuncios." },
];

export default function Tienda() {
  const tienda = useTienda();
  const [borrador, setBorrador] = useState<Vendedor | null>(null);
  const [estado, setEstado] = useState<"quieto" | "guardando" | "guardado">("quieto");
  const [fallo, setFallo] = useState<string | null>(null);
  useEffect(() => { if (tienda.datos) setBorrador((b) => b ?? tienda.datos?.vendedor ?? null); }, [tienda.datos]);
  if (tienda.fallo === "local") return <Vacio titulo="Esto se ve en la plataforma publicada">En esta copia local no hay tienda.</Vacio>;
  if (tienda.fallo) return <ErrorBloque titulo="No se pudo abrir la tienda" alReintentar={() => void tienda.cargar()}>{mensajeDePedido(tienda.fallo)}</ErrorBloque>;
  if (!tienda.datos || !borrador) return <Esqueleto filas={6} />;
  const { vendedor, publicadas, direccion } = tienda.datos;
  const falta = faltaDelVendedor(vendedor);

  const guardar = async () => {
    setEstado("guardando");
    setFallo(null);
    try {
      setBorrador(((await (await pedirTienda("/vendedor", borrador)).json()) as { vendedor: Vendedor }).vendedor);
      await tienda.cargar();
      setEstado("guardado");
    } catch (e) {
      const campo = e instanceof Fallo ? CAMPOS.find((c) => c.k === e.detalle) : undefined;
      setFallo(campo ? `Revisa «${campo.etiqueta}»${campo.ejemplo ? `. Va así: ${campo.ejemplo}` : ""}.` : mensajeDePedido(codigoDe(e)));
      setEstado("quieto");
    }
  };

  return (
    <>
      <p className="flex flex-wrap items-center gap-2 text-sm text-tinta">
        {falta.length > 0 ? <Estado tono="alerta">En pruebas</Estado> : <Estado tono="ok">Lista para vender</Estado>}
        <Afuera a={direccion}>{direccion.replace("https://", "")}</Afuera>
        {falta.length > 0 && <span className="text-tenue">Falta: {falta.join(", ")}.</span>}
      </p>
      <Panel titulo="Quién vende" ayuda="La ley exige mostrar estos datos en cada página (Ley 1480 de 2011, artículo 50). Se guardan en la base de la tienda, no en el repositorio, y puedes ir llenándolos por partes. Al completarlos se quita el aviso de prueba de las páginas publicadas.">
        <form onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
          <div className="grid gap-4 sm:grid-cols-2">
            {CAMPOS.map(({ k, etiqueta, ayuda, ejemplo }) => (
              <div key={k}>
                <Campo id={`v-${k}`} etiqueta={etiqueta}><input id={`v-${k}`} className={ENTRADA} value={borrador[k]} placeholder={ejemplo} maxLength={160} onChange={(e) => { setBorrador({ ...borrador, [k]: e.target.value }); setEstado("quieto"); }} /></Campo>
                {ayuda && <p className="mt-1 text-[13px] text-tenue">{ayuda}</p>}
              </div>
            ))}
          </div>
          {fallo && <div className="mt-4"><ErrorBloque titulo="No se guardó">{fallo}</ErrorBloque></div>}
          <div className="mt-4 flex items-center gap-3">
            <button type="submit" className={PRINCIPAL} disabled={estado === "guardando"}>{estado === "guardando" ? "Guardando…" : "Guardar"}</button>
            <p role="status" className="text-sm text-tenue">{estado === "guardado" ? "Guardado. Las páginas se actualizan en un minuto." : ""}</p>
          </div>
        </form>
      </Panel>
      <Panel titulo="Páginas publicadas">
        {publicadas.length === 0
          ? <p className="text-sm text-tenue">Todavía no hay ninguna. Se publican desde <Link className={ENLACE} to="/paginas">Páginas</Link>, cuando ya tienen todas las fotos.</p>
          : <ul className="divide-y divide-linea">{publicadas.map((p) => (
              <li key={p.pagina} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span><Link className={ENLACE} to={`/paginas?id=${p.pagina}`}>{p.nombre}</Link>{p.activa !== 1 && <span className="ml-2"><Estado tono="neutro">Pausada</Estado></span>}{!p.producto && <span className="ml-2"><Estado tono="alerta">Sin enlazar con Dropi</Estado></span>}</span>
                <span className="cifras text-tenue">{num(p.pedidos)} {p.pedidos === 1 ? "pedido" : "pedidos"} · <Afuera a={`${direccion}/${p.ruta}`}>Abrir</Afuera></span>
              </li>
            ))}</ul>}
      </Panel>
      <Panel titulo="Páginas legales" ayuda="Se arman solas con los datos de arriba. Son una base razonable, no un concepto jurídico: que las lea un abogado antes de crecer.">
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm"><Afuera a={`${direccion}/condiciones`}>Compras, envíos y devoluciones</Afuera><Afuera a={`${direccion}/privacidad`}>Política de privacidad</Afuera></p>
        <p className="mt-2 text-sm text-tenue">La de privacidad es el enlace que Meta pide para publicar la app.</p>
      </Panel>
    </>
  );
}
