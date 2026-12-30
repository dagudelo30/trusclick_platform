// La página de venta, como un solo archivo HTML sin librerías ni tipografías que descargar: por eso abre rápido.
// Recibe la ficha y de dónde sale cada imagen. Todo texto pasa por «e», que lo escapa.
import { ESTILO_FORMULARIO, formularioHtml, guionFormulario } from "./formulario";
import type { Ficha } from "./pagina";
import { precioAdelantado } from "./tienda";

export const e = (t: unknown) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const pesos = (n: number) => `$ ${Math.round(n).toLocaleString("es-CO")}`;

const ESTILO = `
:root{--tinta:#0e1a33;--azul:#0b2a63;--marca:#1565b0;--tenue:#55627d;--linea:#dce3f0;--fondo:#f4f6fb;--sol:#ffb21a}
*{box-sizing:border-box;margin:0}html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{font:17px/1.5 "Avenir Next","Segoe UI",Roboto,system-ui,sans-serif;color:var(--tinta);background:#fff;padding-bottom:76px}
img{display:block;width:100%;height:auto}h1,h2,h3{line-height:1.12;letter-spacing:-.02em;font-weight:800;text-wrap:balance}
h1{font-size:clamp(28px,7.4vw,46px)}h2{font-size:clamp(25px,6vw,36px)}h3{font-size:21px}
.franja{background:var(--azul);color:#fff;text-align:center;font-weight:600;font-size:14px;padding:8px 12px}
.marca{padding:12px 18px;font-weight:800;font-size:19px;border-bottom:1px solid var(--linea)}
.caja{max-width:1080px;margin:0 auto;padding:0 18px}section{padding:38px 0}.gris{background:var(--fondo)}
.galeria{position:relative;margin:0 -18px}.riel{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none}.riel::-webkit-scrollbar{display:none}
.riel img{flex:0 0 100%;scroll-snap-align:center;aspect-ratio:3/4;max-height:58svh;object-fit:contain;background:var(--fondo)}
.cuenta{position:absolute;right:14px;bottom:12px;background:rgba(4,10,31,.72);color:#fff;border-radius:99px;font-size:13px;padding:3px 11px}
.precio{display:flex;align-items:baseline;gap:10px;margin:14px 0 4px}.precio b{font-size:34px;letter-spacing:-.02em}.precio span{color:var(--tenue);font-size:15px}
.oferta{display:flex;align-items:center;gap:12px;border:2px solid var(--linea);border-radius:14px;padding:13px 15px;margin-top:10px;cursor:pointer;position:relative}
.oferta input{accent-color:var(--marca);width:19px;height:19px}.oferta b{margin-left:auto;font-size:18px}.oferta:has(:checked){border-color:var(--marca);background:#eef5fd}
.oferta em{position:absolute;top:-11px;right:14px;background:var(--sol);font-weight:700;font-size:12px;line-height:1;font-style:normal;padding:4px 9px;border-radius:99px}
.boton{display:block;text-align:center;text-decoration:none;background:var(--marca);color:#fff;font-weight:700;font-size:18px;border-radius:14px;padding:16px;margin-top:14px}
.boton.dos{background:#fff;color:var(--azul);border:2px solid var(--azul);padding:12px;font-size:16px}
.lista{list-style:none;padding:0;margin-top:14px}.lista li{padding:5px 0 5px 32px;position:relative}.lista li:before{content:"✓";position:absolute;left:4px;font-weight:800;color:var(--marca)}
.sello{border-left:4px solid var(--sol);padding:4px 0 4px 14px;margin-top:20px;font-size:15px}
.tres{display:grid;grid-auto-flow:column;grid-auto-columns:72%;gap:14px;margin:18px -18px 0;padding:0 18px;overflow-x:auto;scroll-snap-type:x mandatory;scroll-padding:18px}.tres figure{scroll-snap-align:start}.tres img,.foto{border-radius:16px;overflow:hidden}figcaption{margin-top:7px;font-weight:600}
.datos{display:grid;grid-template-columns:1fr 1fr;gap:20px 18px}.datos b{display:block;font-size:27px;line-height:1.1}.datos span{color:var(--tenue);font-size:15px}
.nota{color:var(--tenue);font-size:14px;margin-top:12px}
.antes{position:relative;border-radius:16px;overflow:hidden;aspect-ratio:3/4}.antes img{position:absolute;inset:0;height:100%;object-fit:cover}.antes img+img{clip-path:inset(0 calc(100% - var(--c,50%)) 0 0)}
.antes input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:ew-resize}.antes i{position:absolute;top:0;bottom:0;left:var(--c,50%);width:3px;background:#fff;pointer-events:none}
.antes span{position:absolute;top:12px;background:rgba(4,10,31,.72);color:#fff;font-size:13px;border-radius:99px;padding:3px 11px}
.tabla{overflow-x:auto;margin-top:16px}table{border-collapse:collapse;width:100%;font-size:clamp(13px,3.6vw,16px);line-height:1.35}td,th{text-align:left;padding:10px 7px;border-bottom:1px solid var(--linea);vertical-align:top}th:nth-child(2),td:nth-child(2){background:#eef5fd;font-weight:700}
details{border-bottom:1px solid var(--linea);padding:14px 0}summary{font-weight:700;cursor:pointer}details p{margin-top:8px;color:var(--tenue)}
.fin{background:var(--azul);color:#fff;text-align:center}.fin .boton{background:var(--sol);color:var(--tinta);max-width:420px;margin:20px auto 0}
.pie{font-size:14px;color:var(--tenue);padding-block:26px}.pie p+p{margin-top:9px}
.fija{position:fixed;inset:auto 0 0;background:#fff;border-top:1px solid var(--linea);display:flex;align-items:center;gap:14px;padding:10px 18px calc(10px + env(safe-area-inset-bottom));z-index:5}.fija b{font-size:20px;white-space:nowrap}.fija .boton{margin:0;flex:1;padding:13px;font-size:16px}
:focus-visible{outline:3px solid var(--sol);outline-offset:2px}
@media(min-width:820px){.dos-col{display:grid;grid-template-columns:1fr 1fr;gap:44px;align-items:start}.galeria{margin:0}.riel img{max-height:none;border-radius:18px}.tres{grid-auto-columns:1fr;margin-inline:0;padding:0}.datos{grid-template-columns:repeat(4,1fr)}body{padding-bottom:0}.fija{display:none}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}`;

const GUION = `
const $=(s)=>document.querySelector(s),r=$(".riel"),n=$(".cuenta");
r.addEventListener("scroll",()=>{n.textContent=Math.round(r.scrollLeft/r.clientWidth)+1+" / "+r.children.length},{passive:true});
document.querySelectorAll("[name=oferta]").forEach((o)=>o.addEventListener("change",()=>document.querySelectorAll("[data-precio]").forEach((x)=>{x.textContent=x.dataset.precio==="antes"?o.dataset.antes:o.dataset.hoy})));
const c=$(".antes input");c.addEventListener("input",()=>c.parentElement.style.setProperty("--c",c.value+"%"));`;

/** La ley pide que el comprador tenga a la mano a quién reclamarle. */
export const PIE_LEGAL = '<p><a href="/condiciones">Compras, envíos y devoluciones</a> · <a href="/privacidad">Privacidad</a> · <a href="https://www.sic.gov.co" rel="noopener">Superintendencia de Industria y Comercio</a></p>';

/** Lo que cambia cuando la página está publicada. «prueba»: todavía faltan los datos de quien vende. */
export interface EnTienda { ruta: string; prueba: boolean; pixel: string }

/** «imagen» devuelve la dirección de cada lámina. Una que falte se deja en blanco, con su espacio reservado. */
export function paginaHtml(f: Ficha, imagen: (clave: string) => string | null, { vista = false, tienda = null }: { vista?: boolean; tienda?: EnTienda | null } = {}): string {
  const alt = new Map(f.laminas.map((l) => [l.clave, l.alt]));
  const vacia = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='960' height='1280'%3E%3Crect width='100%25' height='100%25' fill='%23dce3f0'/%3E%3C/svg%3E";
  const img = (clave: string, primera = false) => `<img src="${e(imagen(clave) ?? vacia)}" alt="${e(alt.get(clave) ?? "")}" width="960" height="1280" ${primera ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
  const uno = f.ofertas[0];
  const antes = (n: number) => pesos(precioAdelantado(n, f.adelantado));
  const v = f.vendedor ?? {};
  const marca = v.marca || "Trusclick";
  const boton = '<a class="boton" href="#pedir">Pedir y pagar al recibir</a>';
  return `<!doctype html><html lang="es-CO"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(f.nombre)} | ${e(marca)}</title><meta name="description" content="${e(f.bajada)}">${vista || tienda?.prueba ? '<meta name="robots" content="noindex">' : ""}<link rel="icon" href="data:,"><style>${ESTILO}${ESTILO_FORMULARIO}</style></head><body>
${tienda?.prueba ? '<div class="prueba">Página de prueba: todavía no estamos vendiendo.</div>' : ""}
<div class="franja">${e(f.franja)}</div><header class="marca">${e(marca)}</header><main>
<div class="caja dos-col" style="padding-top:16px;padding-bottom:30px"><div class="galeria"><div class="riel" tabindex="0" aria-label="Fotos del producto">${f.galeria.map((c, i) => img(c, i === 0)).join("")}</div><span class="cuenta">1 / ${f.galeria.length}</span></div>
<div><h1 style="margin-top:14px">${e(f.titulo)}</h1><div class="precio"><b data-precio="hoy">${pesos(uno.precio)}</b><span>pagas al recibir${f.entrega ? `, ${e(f.entrega)}` : ""}</span></div>
${boton}<p style="margin-top:18px">${e(f.bajada)}</p><ul class="lista">${f.beneficios.map((b) => `<li>${e(b)}</li>`).join("")}</ul>
<fieldset style="border:0;padding:0;margin-top:22px"><legend style="font-weight:700">¿Cuántos quieres?</legend>${f.ofertas.map((o, i) => `<label class="oferta"><input type="radio" name="oferta" value="${o.unidades}" data-hoy="${pesos(o.precio)}" data-antes="${antes(o.precio)}"${i === 0 ? " checked" : ""}>${e(o.texto)}${o.unidades === f.destacada ? "<em>Pack destacado</em>" : ""}<b>${pesos(o.precio)}</b></label>`).join("")}</fieldset>
${boton}${f.adelantado > 0 ? `<a class="boton dos" href="#pedir" data-ahora>Pagar ahora con ${Math.round(f.adelantado * 100)} % menos: <span data-precio="antes">${antes(uno.precio)}</span></a>` : ""}
<div class="sello"><b>${e(f.devolucion.titulo)}</b><br>${e(f.devolucion.texto)}</div></div></div>
<section class="gris"><div class="caja"><h2>${e(f.problema.titulo)}</h2><ul class="lista">${f.problema.puntos.map((b) => `<li>${e(b)}</li>`).join("")}</ul><p style="margin-top:12px;font-weight:600">${e(f.problema.cierre)}</p></div></section>
<section><div class="caja"><h2>${e(f.usos.titulo)}</h2><div class="tres">${f.usos.laminas.map((u) => `<figure>${img(u.clave)}<figcaption>${e(u.texto)}</figcaption></figure>`).join("")}</div><p class="nota">${e(f.usos.aviso)}</p></div></section>
<section class="gris"><div class="caja datos">${f.datos.map((d) => `<div><b>${e(d.valor)}</b><span>${e(d.texto)}</span></div>`).join("")}</div></section>
<section><div class="caja dos-col"><div class="foto">${img(f.historia.lamina)}</div><div><h2 style="margin-top:18px">${e(f.historia.titulo)}</h2><p style="margin-top:10px">${e(f.historia.texto)}</p></div></div></section>
<section class="gris"><div class="caja dos-col"><div><h2>${e(f.comparar.titulo)}</h2><p style="margin:10px 0 18px">${e(f.comparar.texto)}</p></div><div class="antes">${img(f.comparar.despues)}${img(f.comparar.antes)}<span style="left:12px">Antes</span><span style="right:12px">Después</span><i></i><input type="range" min="0" max="100" value="50" aria-label="Comparar antes y después"></div></div></section>
<section><div class="caja"><h2>${e(f.tabla.titulo)}</h2><div class="tabla"><table><thead><tr><th></th>${f.tabla.columnas.map((c) => `<th>${e(c)}</th>`).join("")}</tr></thead><tbody>${f.tabla.filas.map((x) => `<tr>${x.map((y) => `<td>${e(y)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></div></section>
<section class="gris"><div class="caja"><h2>Lo que casi todos preguntan</h2>${f.preguntas.map((q) => `<details><summary>${e(q.p)}</summary><p>${e(q.r)}</p></details>`).join("")}</div></section>
<section class="fin" id="pedir"><div class="caja"><h2>${e(f.cierre.titulo)}</h2><p style="margin-top:10px">${e(f.cierre.texto)}</p>${formularioHtml(f, vista)}</div></section></main>
<footer class="caja pie">${f.avisos.map((a) => `<p>${e(a)}</p>`).join("")}<p><b>${e(marca)}</b>${[v.nombre && `vende ${v.nombre}`, v.nit && `NIT ${v.nit}`, v.direccion, v.telefono && `WhatsApp ${v.telefono}`, v.correo].filter(Boolean).map((x) => `, ${e(x)}`).join("")}</p>${tienda ? PIE_LEGAL : ""}</footer>
<div class="fija"><b data-precio="hoy">${pesos(uno.precio)}</b><a class="boton" href="#pedir">Pedir ahora</a></div>
<script>${GUION}${guionFormulario(tienda)}</script></body></html>`;
}
