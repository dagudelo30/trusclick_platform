// Un Whop simulado, con la forma de las respuestas de su API. Sirve para las pruebas y para el computador.
export function crearWhop() {
  const caso = { llave: "llave-de-prueba", fallar: null, sinCuenta: false };
  const visto = { cobros: [], consultas: 0 };
  const pagos = [];
  let n = 0;
  const json = (cuerpo, estado = 200) => new Response(JSON.stringify(cuerpo), { status: estado, headers: { "content-type": "application/json" } });
  const error = (estado, message) => json({ error: { type: "api_error", message } }, estado);
  return {
    caso, visto, pagos,
    /** Lo que pasa cuando el cliente paga (o lo intenta) en la página de Whop. */
    pagar(cobro, cambio = {}) {
      const c = visto.cobros.find((x) => x.id === cobro);
      pagos.unshift({ id: `pay_${++n}`, status: "paid", substatus: "succeeded", currency: "cop", checkout_configuration_id: cobro, metadata: c?.datos.metadata ?? null, ...cambio });
    },
    async atender(solicitud) {
      const u = new URL(solicitud.url);
      if (solicitud.headers.get("authorization") !== `Bearer ${caso.llave}`) return error(401, "Invalid API key");
      const ruta = u.pathname.replace("/api/v1", "");
      if (caso.fallar?.ruta === ruta) return error(caso.fallar.estado, caso.fallar.mensaje ?? "Error");
      if (solicitud.method === "GET" && ruta === "/payments") {
        visto.consultas++;
        const [cuantos, desde] = [Number(u.searchParams.get("first") ?? 20), Number(u.searchParams.get("after") ?? 0)];
        return json({ data: pagos.slice(desde, desde + cuantos), page_info: { has_next_page: pagos.length > desde + cuantos, end_cursor: String(desde + cuantos) } });
      }
      if (solicitud.method === "GET" && ruta === "/accounts/me") return caso.sinCuenta ? error(403, "Missing scope") : json({ id: "biz_prueba", title: "Cuenta de prueba", verification: { individual: { status: "approved" }, business: null }, capabilities: { accept_card_payments: "active", accept_bank_payments: "pending" } });
      if (solicitud.method === "POST" && ruta === "/checkout_configurations") {
        const unica = solicitud.headers.get("idempotency-key");
        const datos = await solicitud.json();
        const ya = visto.cobros.find((x) => x.unica === unica);
        if (ya) return json({ id: ya.id, purchase_url: ya.enlace });
        if (datos.variant?.title?.length > 80 || !(datos.variant?.initial_price > 0)) return error(400, "Invalid variant");
        const id = `ch_${++n}`;
        const enlace = `https://whop.com/checkout/${id}/`;
        visto.cobros.push({ id, unica, datos, enlace });
        return json({ id, purchase_url: enlace });
      }
      return error(404, "Not found");
    },
  };
}
