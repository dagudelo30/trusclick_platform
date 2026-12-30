// Lo que Cloudflare ejecuta: la plataforma, y una puerta interna para la tienda. «Cobros» no tiene dirección en internet;
// solo la puede llamar el Worker «tienda», que la declara en wrangler.tienda.json. Así la tienda cobra sin conocer la llave.
import { WorkerEntrypoint } from "cloudflare:workers";
import { abrirCobro, revisarCobro } from "./cobros";
import plataforma from "./index";
import type { Env } from "./tipos";

export class Cobros extends WorkerEntrypoint<Env> {
  abrir(pedido: number, tienda: string): Promise<string | null> {
    return abrirCobro(this.env, pedido, tienda);
  }
  revisar(pedido: number): Promise<void> {
    return revisarCobro(this.env, pedido);
  }
}

export default plataforma;
