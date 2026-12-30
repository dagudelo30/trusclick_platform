// Lo que Cloudflare le entrega al Worker: archivos de la web, base de datos y configuración.
export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  /** La base de la tienda pública: páginas publicadas y pedidos. */
  TIENDA: D1Database;
  /** Modelos de Cloudflare (Workers AI). No existe cuando la plataforma corre en el computador. */
  AI?: Ai;
  /** Dirección del equipo de Zero Trust: https://<equipo>.cloudflareaccess.com */
  TEAM_DOMAIN?: string;
  /** Etiqueta AUD de la aplicación de Access que protege este Worker. */
  POLICY_AUD?: string;
  /** Correos con permiso de entrar, separados por coma. Nunca se escriben en el repositorio. */
  ALLOWED_EMAILS?: string;
  /** Cifra los permisos guardados en la base. La crea el despliegue, una sola vez; nadie necesita verla. */
  LLAVE_CONEXIONES?: string;
  /** Un DropKiller simulado para probar en el computador. Solo se acepta una dirección http de localhost. */
  DROPKILLER_LOCAL?: string;
  /** Lo mismo, para un Dropi simulado. */
  DROPI_LOCAL?: string;
  /** Sesión simulada. Solo se atiende en localhost. */
  DEV_EMAIL?: string;
  /** Repositorio de GitHub, como dueño/nombre. Lo pone el despliegue: no se escribe en el código. */
  REPOSITORIO?: string;
  /** «si» cuando GitHub tiene guardado el permiso de ChatGPT. El permiso mismo nunca llega aquí. */
  CHATGPT_LISTO?: string;
  /** Token de GitHub que solo puede lanzar procesos de este repositorio. Sin él se lanzan a mano. */
  LANZADOR_GITHUB?: string;
  /** Llave de OpenRouter, con límite mensual. Paga las fotos y los textos de las páginas. */
  OPENROUTER_API_KEY?: string;
  /** Un OpenRouter simulado para probar en el computador. Solo se acepta una dirección http de localhost. */
  OPENROUTER_LOCAL?: string;
  /** Token del usuario del sistema de Meta, con la cuenta publicitaria y la página. Crea campañas en pausa y lee resultados. */
  META_ACCESS_TOKEN?: string;
  /** Un Meta simulado para probar en el computador. Solo se acepta una dirección http de localhost. */
  META_LOCAL?: string;
  /** Llave de la cuenta de Whop. Abre cobros y lee pagos. */
  WHOP_API_KEY?: string;
  /** Un Whop simulado para probar en el computador. Solo se acepta una dirección http de localhost. */
  WHOP_LOCAL?: string;
  /** Cambio desplegado; lo pone el proceso de despliegue. */
  VERSION?: string;
}

export type Variables = { correo: string };
