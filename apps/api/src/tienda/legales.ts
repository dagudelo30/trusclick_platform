// Las dos páginas que exige la ley, con los datos vigentes de quien vende: compras y devoluciones (Ley 1480 de 2011,
// artículos 47 y 50, con los cambios de la Ley 2439 de 2024) y tratamiento de datos (Ley 1581 de 2012).
import { e, PIE_LEGAL } from "../../../web/src/lib/plantilla";
import { enWhatsapp, faltaDelVendedor, type Vendedor } from "../../../web/src/lib/tienda";

const ESTILO = `body{font:17px/1.6 "Avenir Next","Segoe UI",Roboto,system-ui,sans-serif;color:#0e1a33;margin:0;background:#fff}main,footer{max-width:720px;margin:0 auto;padding:24px 18px}h1{font-size:30px;line-height:1.15;letter-spacing:-.02em}h2{font-size:20px;margin:28px 0 6px}a{color:#1565b0}footer{border-top:1px solid #dce3f0;color:#55627d;font-size:14px}li{margin:4px 0}.aviso{background:#fff1d6;padding:10px 14px;border-radius:10px}.lista{list-style:none;padding:0}.lista a{display:block;padding:16px;border:1px solid #dce3f0;border-radius:12px;margin:10px 0;font-weight:600;text-decoration:none}`;

export function pagina(titulo: string, cuerpo: string, v: Vendedor): string {
  return `<!doctype html><html lang="es-CO"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(titulo)} | ${e(v.marca)}</title><link rel="icon" href="data:,"><style>${ESTILO}</style></head><body><main><h1>${e(titulo)}</h1>${cuerpo}</main><footer>${PIE_LEGAL}</footer></body></html>`;
}

const pendiente = (v: Vendedor) => (faltaDelVendedor(v).length > 0 ? '<p class="aviso">Esta tienda todavía está en pruebas: aún no vende al público.</p>' : "");
const contacto = (v: Vendedor) => [v.whatsapp && `WhatsApp <a href="${e(enWhatsapp(v.whatsapp, "Hola, tengo una pregunta."))}">${e(v.whatsapp)}</a>`, v.correo && `correo <a href="mailto:${e(v.correo)}">${e(v.correo)}</a>`].filter(Boolean).join(" o ") || "los datos de contacto que publicaremos aquí";
const quien = (v: Vendedor) => `<p><b>${e(v.marca)}</b>${v.nombre ? ` es la marca con la que vende ${e(v.nombre)}` : ""}${v.nit ? `, NIT ${e(v.nit)}` : ""}${v.direccion ? `. Dirección para notificaciones: ${e(v.direccion)}` : ""}. Contacto: ${contacto(v)}.</p>`;

export const condiciones = (v: Vendedor): string => pagina("Compras, envíos y devoluciones", `${pendiente(v)}
<h2>Quién vende</h2>${quien(v)}
<h2>Cómo se compra</h2><p>Escoges la cantidad, llenas tus datos y confirmas. El precio que ves es el total en pesos colombianos, con impuestos y envío incluidos. Pagas al recibir. Antes de despachar te escribimos para confirmar los datos; hasta ese momento puedes cancelar sin costo.</p>
<h2>Envío</h2><p>${v.entrega ? `${e(v.entrega)}. ` : ""}Lo entrega una transportadora en la dirección que escribiste. Si no podemos cumplir el plazo o se agotó el producto, te avisamos y puedes cancelar la compra; si ya habías pagado, te devolvemos todo el dinero.</p>
<h2>Derecho de retracto</h2><p>Tienes <b>cinco días hábiles</b> desde que recibes el producto para arrepentirte de la compra, sin dar explicaciones. Nos escribes, y lo devuelves en las mismas condiciones en que llegó. El transporte de esa devolución corre por tu cuenta. Te devolvemos todo el dinero que pagaste en máximo <b>quince días calendario</b>, por el medio que acordemos contigo.</p>
<p>La ley excluye algunos productos, como los de uso personal, los perecederos y los hechos a tu medida.</p>
<h2>Garantía</h2><p>Si el producto llega dañado, equivocado o falla por un defecto, respondemos con la garantía legal: reparación gratis y, si la falla se repite o no se puede reparar, cambio o devolución del dinero. En garantía el transporte lo pagamos nosotros. Escríbenos con una foto o un video de la falla.</p>
<h2>Quejas y reclamos</h2><p>Escríbenos por ${contacto(v)}. Respondemos en máximo quince días hábiles. También puedes acudir a la <a href="https://www.sic.gov.co">Superintendencia de Industria y Comercio</a>.</p>
<h2>Fotos de los productos</h2><p>Las fotos de uso y los antes y después son ilustrativos y fueron creados para cada página. No son de clientes ni prometen un resultado.</p>`, v);

export const privacidad = (v: Vendedor): string => pagina("Política de privacidad", `${pendiente(v)}
<h2>Quién responde por tus datos</h2>${quien(v)}
<h2>Qué datos usamos</h2><ul><li>Los que escribes al pedir: nombre, celular, ciudad, dirección y barrio.</li><li>De qué anuncio llegaste y qué pediste.</li><li>Un resumen de tu dirección de internet que cambia cada día, para frenar pedidos falsos. No guardamos la dirección.</li></ul>
<h2>Para qué</h2><ul><li>Confirmar, despachar y entregar tu pedido, y atender devoluciones y garantías.</li><li>Cumplir obligaciones legales y contables.</li><li>Saber qué anuncios funcionan.</li></ul><p>No vendemos tus datos.</p>
<h2>Con quién los compartimos</h2><ul><li>Con Dropi, el proveedor del producto y la transportadora, para entregarte el pedido.</li><li>Con Cloudflare, que aloja esta tienda. Sus servidores pueden estar fuera de Colombia.</li>${v.pixel ? "<li>Con Meta (Facebook e Instagram): su pixel usa cookies y le informa que visitaste la página o que hiciste un pedido. No le enviamos tu nombre, tu celular ni tu dirección. Lo puedes limitar en las preferencias de anuncios de tu cuenta o bloqueando las cookies.</li>" : ""}</ul>
<h2>Cuánto tiempo</h2><p>Mientras dure la compra, la garantía y los plazos que exige la ley. Después los borramos.</p>
<h2>Tus derechos</h2><p>Puedes conocer, actualizar, corregir y pedir que borremos tus datos, y retirar tu autorización, cuando no haya una obligación legal que nos exija conservarlos. Escríbenos por ${contacto(v)}. Respondemos las consultas en diez días hábiles y los reclamos en quince. Si no quedas conforme, puedes acudir a la <a href="https://www.sic.gov.co">Superintendencia de Industria y Comercio</a>.</p>
<p>Esta política rige desde el 30 de diciembre de 2026, según la Ley 1581 de 2012.</p>`, v);
