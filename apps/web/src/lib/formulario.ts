// El formulario del pedido dentro de la página de venta. Las ciudades se traen solo cuando alguien empieza a llenarlo, y el
// pixel de Meta se carga después de la página: ninguno de los dos retrasa que abra.
import DEPARTAMENTOS from "../data/ciudades.json";
import type { Ficha } from "./pagina";
import { e, pesos, type EnTienda } from "./plantilla";
import { MEDIOS, precioAdelantado } from "./tienda";

export const ESTILO_FORMULARIO = `
.prueba{background:#fff1d6;color:#7a4d00;text-align:center;font-weight:700;font-size:14px;padding:8px 12px}
.pedido{background:#fff;color:var(--tinta);text-align:left;border-radius:18px;padding:20px 18px;margin:22px auto 0;max-width:560px}.pedido h3{margin-bottom:4px}
.pedido label{display:block;margin-top:13px;font-weight:600;font-size:15px}.pedido input:not([type=checkbox]),.pedido select{display:block;width:100%;margin-top:5px;font:inherit;font-weight:400;font-size:17px;padding:12px;border:1.5px solid #b9c5da;border-radius:11px;background:#fff;color:inherit;min-width:0}
.pedido .par{display:grid;grid-template-columns:1fr 1fr;gap:0 12px}.pedido .ok{display:flex;gap:10px;align-items:flex-start;font-weight:400;font-size:14px}.pedido .ok input{width:20px;height:20px;flex:none;accent-color:var(--marca)}.pedido a{color:var(--marca)}
.pedido fieldset{border:0;padding:0;margin-top:18px}.pedido legend{font-weight:600;font-size:15px}.pedido .forma{display:flex;gap:11px;align-items:flex-start;font-weight:400;border:1.5px solid #b9c5da;border-radius:11px;padding:12px 13px;margin-top:8px}.pedido .forma:has(:checked){border-color:var(--marca);background:var(--fondo)}.pedido .forma input{width:20px;height:20px;flex:none;margin:2px 0 0;padding:0;accent-color:var(--marca)}.pedido .forma b{display:block}.pedido .forma small{font-size:13px;color:var(--tenue)}
.pedido .trampa{position:absolute;left:-9999px}.resumen{background:var(--fondo);border-radius:12px;padding:13px 15px;margin-top:16px;font-size:15px}.resumen b{font-size:20px}
.pedido button{width:100%;border:0;cursor:pointer;font-family:inherit;max-width:none!important;background:var(--marca)!important;color:#fff!important}.pedido button:disabled{opacity:.6}.mal{color:#b3243d;font-weight:600;font-size:15px;margin-top:12px}.mal:empty{display:none}
@media(max-width:420px){.pedido .par{grid-template-columns:1fr}}`;

/** En la vista previa se ve igual, pero no se puede enviar. */
export function formularioHtml(f: Ficha, vista: boolean): string {
  const uno = f.ofertas[0];
  const opciones = f.ofertas.map((o) => `<option value="${o.unidades}" data-total="${pesos(o.precio)}" data-antes="${pesos(precioAdelantado(o.precio, f.adelantado))}">${e(o.texto)}, ${pesos(o.precio)}</option>`).join("");
  return `<form class="pedido" id="formulario" novalidate><h3>Pide el tuyo</h3><p class="nota" style="margin-top:0">${f.adelantado > 0 ? "Pagas al recibir o ahora, como prefieras." : "Pagas cuando lo recibes."}</p>
<label>¿Cuántos quieres?<select name="unidades">${opciones}</select></label>
<div class="par"><label>Nombre<input name="nombre" autocomplete="given-name" minlength="2" maxlength="50" required></label><label>Apellido<input name="apellido" autocomplete="family-name" minlength="2" maxlength="50" required></label></div>
<label>Celular, con WhatsApp<input name="celular" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="300 123 4567" maxlength="20" required></label>
<div class="par"><label>Departamento<select name="departamento" required><option value="">Escoge</option>${DEPARTAMENTOS.map((d) => `<option>${e(d.nombre)}</option>`).join("")}</select></label><label>Ciudad o municipio<select name="ciudad" required disabled><option value="">Primero el departamento</option></select></label></div>
<label>Dirección<input name="direccion" autocomplete="street-address" placeholder="Calle 10 # 23-45, apto 301" minlength="6" maxlength="120" required></label>
<div class="par"><label>Barrio o vereda<input name="barrio" minlength="2" maxlength="60" required></label><label>Algo para ubicarte (opcional)<input name="referencia" placeholder="Portería, casa azul…" maxlength="120"></label></div>
<label class="trampa" aria-hidden="true">Empresa<input name="empresa" tabindex="-1" autocomplete="off"></label>
${f.adelantado > 0 ? `<fieldset><legend>¿Cómo quieres pagar?</legend><label class="forma"><input type="radio" name="pago" value="recibir" checked><span><b>Al recibir, <span data-forma="recibir">${pesos(uno.precio)}</span></b><small>Le pagas al mensajero.</small></span></label><label class="forma"><input type="radio" name="pago" value="ahora"><span><b>Ahora, <span data-forma="ahora">${pesos(precioAdelantado(uno.precio, f.adelantado))}</span></b><small>${Math.round(f.adelantado * 100)} % menos, con ${MEDIOS}.</small></span></label></fieldset>` : ""}
<div class="resumen"><span data-que>${e(uno.texto)}</span>, con envío incluido<br><b data-total>${pesos(uno.precio)}</b><br><span data-cuando>Lo pagas al recibir</span>${f.entrega ? `. ${e(f.entrega)}` : ""}</div>
<label class="ok"><input type="checkbox" name="acepto" required><span>Acepto las <a href="/condiciones" target="_blank">condiciones de compra</a> y que usen mis datos para entregarme este pedido, como dice la <a href="/privacidad" target="_blank">política de privacidad</a>.</span></label>
<p class="mal" role="alert"></p><button class="boton" type="submit"${vista ? " disabled" : ""}>${vista ? "Vista previa: aquí se confirma el pedido" : "Confirmar mi pedido"}</button></form>`;
}

/** El pixel, sin el código que Meta sugiere pegar: hace lo mismo y espera a que la página termine de abrir. */
const pixelDe = (id: string) => `
window.fbq=function(){fbq.callMethod?fbq.callMethod.apply(fbq,arguments):fbq.queue.push(arguments)};window._fbq=fbq;fbq.push=fbq;fbq.loaded=!0;fbq.version="2.0";fbq.queue=[];
fbq("init","${id}");fbq("track","PageView");fbq("track","ViewContent",{content_ids:[RUTA],content_type:"product",currency:"COP",value:VALOR()});
const traer=()=>{const s=document.createElement("script");s.async=!0;s.src="https://connect.facebook.net/en_US/fbevents.js";document.head.append(s)};
document.readyState==="complete"?setTimeout(traer,300):addEventListener("load",()=>setTimeout(traer,300));`;

export function guionFormulario(t: EnTienda | null): string {
  return `
const F=$("#formulario"),C=F.elements,RADIOS=[...document.querySelectorAll("[name=oferta]")],fija=$(".fija"),RUTA=${JSON.stringify(t?.ruta ?? "")};
const AHORA=()=>C.pago?.value==="ahora",VALOR=()=>{const o=C.unidades.selectedOptions[0];return Number((AHORA()?o.dataset.antes:o.dataset.total).replace(/\\D/g,""))};const ENVIAR=()=>AHORA()?"Ir a pagar":"Confirmar mi pedido";
const poner=()=>{const o=C.unidades.selectedOptions[0];$("[data-que]").textContent=o.textContent.split(", $")[0];$("[data-total]:not(option)").textContent=AHORA()?o.dataset.antes:o.dataset.total;const r=$("[data-forma=recibir]");if(r){r.textContent=o.dataset.total;$("[data-forma=ahora]").textContent=o.dataset.antes;$("[data-cuando]").textContent=AHORA()?"Lo pagas ahora, en la página segura de Whop":"Lo pagas al recibir";${t ? 'F.querySelector("button").textContent=ENVIAR()' : ""}}};
if(C.pago)[...C.pago].forEach((r)=>r.addEventListener("change",poner));document.querySelector("[data-ahora]")?.addEventListener("click",()=>{if(C.pago){C.pago.value="ahora";poner()}});
RADIOS.forEach((r)=>r.addEventListener("change",()=>{C.unidades.value=r.value;poner()}));
C.unidades.addEventListener("change",()=>{const r=RADIOS.find((x)=>x.value===C.unidades.value);if(r){r.checked=!0;r.dispatchEvent(new Event("change"))}});
new IntersectionObserver(([x])=>{fija.style.visibility=x.isIntersecting?"hidden":""}).observe(F);
${t?.pixel && !t.prueba ? pixelDe(t.pixel) : "const fbq=null;"}
${t ? `
let ciudades=null,empezo=!1;const intento=crypto.randomUUID();
const traerCiudades=()=>ciudades??=fetch("/ciudades.json").then((r)=>r.ok?r.json():Promise.reject()).catch(()=>{ciudades=null;return null});
F.addEventListener("focusin",()=>{traerCiudades();if(!empezo){empezo=!0;fbq&&fbq("track","InitiateCheckout",{content_ids:[RUTA],content_type:"product",currency:"COP",value:VALOR()})}});
const llenar=async()=>{const s=C.ciudad,d=C.departamento.value;s.disabled=!0;s.replaceChildren(new Option(d?"Un momento…":"Primero el departamento",""));if(!d)return;
const lista=(await traerCiudades())?.find((x)=>x[0]===d)?.[1];if(d!==C.departamento.value)return;if(!lista){s.replaceChildren(new Option("No cargó: escoge otra vez el departamento",""));C.departamento.value="";return}
s.replaceChildren(new Option("Escoge",""),...lista.map(([id,n])=>new Option(n,id)));s.disabled=!1;if(lista.length===1)s.value=lista[0][0]};
C.departamento.addEventListener("change",llenar);if(C.departamento.value)llenar();
const MAL={nombre:"Escribe tu nombre.",apellido:"Escribe tu apellido.",celular:"Revisa el celular: son diez números y empieza por 3.",departamento:"Escoge el departamento.",ciudad:"Escoge la ciudad.",direccion:"Escribe la dirección completa.",barrio:"Escribe el barrio o la vereda.",referencia:"Ese texto quedó muy largo.",acepto:"Para enviarte el pedido necesitamos que aceptes las condiciones.",muchos:"Ya recibimos varios pedidos desde aquí. Escríbenos por WhatsApp.",cerrada:"Este producto ya no está disponible.",pago:"No se pudo abrir el pago. Prueba de nuevo, o escoge pagar al recibir."};
const avisar=(k)=>{F.querySelector(".mal").textContent=MAL[k]??"No se pudo enviar. Revisa tu conexión y prueba de nuevo.";C[k]?.focus?.()};
F.addEventListener("submit",async(ev)=>{ev.preventDefault();F.querySelector(".mal").textContent="";
const malo=[...C].find((x)=>x.name&&x.name!=="celular"&&!x.disabled&&!x.checkValidity());const cel=C.celular.value.replace(/\\D/g,"").replace(/^57(?=3)/,"");
const orden=["nombre","apellido","celular","departamento","ciudad","direccion","barrio","referencia","acepto"].find((k)=>k==="celular"?!/^3\\d{9}$/.test(cel):k==="ciudad"?!C.ciudad.value:malo&&!C[k].checkValidity());
if(orden)return avisar(orden);
const b=F.querySelector("button");b.disabled=!0;b.textContent=AHORA()?"Abriendo el pago…":"Enviando…";
const galleta=(n)=>document.cookie.match("(?:^|; )"+n+"=([^;]*)")?.[1]??"",q=new URLSearchParams(location.search),origen={};
for(const k of ["utm_source","utm_medium","utm_campaign","utm_content","utm_term","fbclid"])if(q.get(k))origen[k]=q.get(k).slice(0,300);for(const k of ["_fbp","_fbc"])if(galleta(k))origen[k]=galleta(k).slice(0,300);
try{const r=await fetch("/pedido",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...Object.fromEntries(new FormData(F)),ruta:RUTA,intento,origen})});
const x=await r.json();if(!r.ok){b.disabled=!1;b.textContent=ENVIAR();return avisar(x.campo)}
if(x.pagar){location.href=x.pagar;return}
fbq&&fbq("track","Purchase",{content_ids:[RUTA],content_type:"product",currency:"COP",value:x.total,num_items:x.unidades},{eventID:intento});
const h=document.createElement("div");h.className="pedido";h.tabIndex=-1;h.innerHTML='<h3></h3><p style="margin-top:8px"></p><a class="boton" style="background:#157a4b;color:#fff" rel="noopener">Confirmar por WhatsApp</a><p class="nota">Si nos escribes, lo despachamos más rápido. Si no, te escribimos nosotros.</p>';
h.querySelector("h3").textContent="Recibimos tu pedido "+x.numero;h.querySelector("p").textContent=x.producto+", "+x.valor+". Lo pagas cuando lo recibas.";
const w=h.querySelector("a");if(x.whatsapp)w.href=x.whatsapp;else{w.nextElementSibling.textContent="Te escribimos para confirmar los datos antes de enviarlo.";w.remove()}
F.replaceWith(h);h.focus();h.scrollIntoView({block:"center"});fija.remove()}
catch{b.disabled=!1;b.textContent=ENVIAR();avisar("")}});
// Si vuelve atrás desde el pago, la página empieza de nuevo: es otro pedido.
addEventListener("pageshow",(x)=>{if(x.persisted)location.reload()});poner();` : 'F.addEventListener("submit",(x)=>x.preventDefault());'}`;
}
