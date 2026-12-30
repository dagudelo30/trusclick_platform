// Mientras Meta no publique nuestra app, los anuncios se pegan a mano en el conjunto que ya creó la plataforma. Aquí está
// cada dato listo para copiar. Con el nombre exacto, después se reconocen solos.
import { useEffect, useState } from "react";
import { DESCRIPCION, ETIQUETAS, nombreDeAnuncio, type Anuncio, type Campana } from "../lib/anuncios";
import { armarImagenDeAnuncio } from "../lib/laminas";
import { Afuera, Panel, PRINCIPAL, SECUNDARIO } from "./ui";

function Copiar({ que, texto }: { que: string; texto: string }) {
  const [hecho, setHecho] = useState<boolean | null>(null);
  const copiar = () => void navigator.clipboard.writeText(texto).then(() => setHecho(true), () => setHecho(false)).then(() => setTimeout(() => setHecho(null), 2_000));
  return (
    <div className="flex items-start justify-between gap-3 border-t border-linea py-2">
      <div className="min-w-0"><dt className="text-[13px] text-tenue">{que}</dt><dd className="whitespace-pre-line break-words text-sm text-tinta">{texto}</dd></div>
      <button type="button" className={`${SECUNDARIO} shrink-0`} aria-label={`Copiar ${que.toLowerCase()}`} onClick={copiar}>{hecho === null ? "Copiar" : hecho ? "Copiado" : "Cópialo a mano"}</button>
    </div>
  );
}

function Uno({ c, a, foto, enlace }: { c: Campana; a: Anuncio; foto: string | undefined; enlace: string }) {
  const [imagen, setImagen] = useState<string | null>(null);
  useEffect(() => {
    let vigente = true;
    if (foto) void armarImagenDeAnuncio(a, foto).then((x) => vigente && setImagen(x));
    return () => { vigente = false; };
  }, [a, foto]);
  const nombre = nombreDeAnuncio(c.id, a);
  return (
    <li className="grid gap-4 rounded-xl border border-linea p-4 sm:grid-cols-[180px_1fr]">
      <div>
        {imagen ? <img src={imagen} alt={`Anuncio: ${a.titulo_imagen}`} className="aspect-[4/5] w-full rounded-lg object-cover" /> : <div className="aspect-[4/5] w-full rounded-lg bg-fondo" />}
        {imagen && <a className={`${SECUNDARIO} mt-2 block text-center`} href={imagen} download={`TC-${c.id}-${a.clave}.jpg`}>Descargar imagen</a>}
      </div>
      <dl>
        <Copiar que="Nombre del anuncio" texto={nombre} />
        <Copiar que="Texto principal" texto={a.texto} />
        <Copiar que="Título" texto={a.titulo} />
        <Copiar que="Descripción" texto={DESCRIPCION} />
        <Copiar que="URL del sitio web" texto={enlace} />
        <Copiar que="Parámetros de URL" texto={ETIQUETAS} />
      </dl>
    </li>
  );
}

export default function SubirAMano({ c, cuenta, enlace, fotos, ocupado, reconocer }: { c: Campana; cuenta: string; enlace: string; fotos: Record<string, string>; ocupado: boolean; reconocer: () => void }) {
  return (
    <Panel titulo="Subir los anuncios a mano" ayuda="La campaña y el conjunto ya están en Meta, en pausa y bien configurados. Falta pegar los anuncios allá. Es temporal, mientras nuestra app de Meta siga sin publicar.">
      <ol className="max-w-[75ch] list-decimal space-y-1.5 pl-5 text-sm text-tinta">
        <li><Afuera a={`https://adsmanager.facebook.com/adsmanager/manage/ads?act=${cuenta}&selected_campaign_ids=${c.campana_meta}&selected_adset_ids=${c.conjunto_meta}`}>Abre este conjunto en Meta</Afuera> y toca «Crear». Escoge la campaña y el conjunto que ya existen, los de TC-{c.id}; no crees otros.</li>
        <li>Formato «Una sola imagen». Descarga la imagen de aquí y súbela, y copia cada dato en su casilla. El botón es «Comprar».</li>
        <li><b>El nombre va idéntico.</b> Con él la plataforma reconoce el anuncio.</li>
        <li>Los «Parámetros de URL» van al final, en «Seguimiento». Con ellos se sabe qué anuncio trajo cada pedido.</li>
        <li>Apaga las mejoras de Advantage+ para que Meta no cambie la foto ni los textos.</li>
        <li>Duplica el primero para hacer los demás y toca «Publicar». No enciendas la campaña.</li>
      </ol>
      <button type="button" className={`mt-4 ${PRINCIPAL}`} disabled={ocupado} onClick={reconocer}>{ocupado ? "Buscándolos en Meta…" : "Ya los publiqué, reconocerlos"}</button>
      <ul className="mt-5 grid gap-4 xl:grid-cols-2">{c.anuncios.filter((a) => a.activo).map((a) => <Uno key={a.clave} c={c} a={a} foto={fotos[a.toma]} enlace={enlace} />)}</ul>
    </Panel>
  );
}
