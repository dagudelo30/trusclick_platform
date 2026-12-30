// La tienda y los pedidos, desde la pantalla: qué hay y cómo pedirle cosas a la API.
import { useCallback, useEffect, useState } from "react";
import { Fallo, mensajeDelTaller, pedir } from "./taller";
import { mensajeDe } from "./conexion";
import type { Pedido, Vendedor } from "./tienda";

export interface Publicada { pagina: number; ruta: string; nombre: string; activa: number; producto: string | null; producto_nombre: string | null; fecha: string; pedidos: number }
export interface DatosDeTienda { vendedor: Vendedor; publicadas: Publicada[]; direccion: string }

export const pedirTienda = (ruta: string, cuerpo?: unknown) => pedir(ruta, cuerpo, "/api/tienda");
export const pedirPedidos = (ruta: string, cuerpo?: unknown) => pedir(ruta, cuerpo, "/api/pedidos");
export const codigoDe = (e: unknown): string => (e instanceof Fallo ? e.codigo : "");

export function useTienda() {
  const [datos, setDatos] = useState<DatosDeTienda | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const cargar = useCallback(async () => {
    try {
      setDatos((await (await pedirTienda("")).json()) as DatosDeTienda);
      setFallo(null);
    } catch (e) {
      setFallo(codigoDe(e) || "base");
    }
  }, []);
  useEffect(() => void cargar(), [cargar]);
  return { datos, fallo, cargar };
}
export type Tienda = ReturnType<typeof useTienda>;

export interface PaginaDePedido { pagina: number; nombre: string; ruta: string; producto: string | null }
export interface Preparado {
  producto: { id: string; nombre: string; costo: number | null; stock: number | null };
  variantes: { id: number; nombre: string; stock: number; costo: number | null }[];
  envio: { valor: number; transportadora: string | null } | null;
  comprador: { entrega: number; devuelve: number; tipo: string; riesgo: string } | null;
}

const MENSAJES: Record<string, string> = {
  sin_producto: "Esta página no está enlazada con un producto de Dropi. Enlázalo en Páginas, donde dice «Se despacha desde», y vuelve a publicarla.",
  no_esta_en_dropi: "Dropi ya no muestra ese producto. En Páginas puedes enlazar el de otro proveedor.",
  ya_cambio: "Ese pedido ya cambió, tal vez lo movió tu socio. La lista quedó al día.",
  dropi_no_acepto: "Dropi no aceptó la orden. No se creó nada; abajo está lo que dijo.",
  por_revisar: "No se supo si la orden quedó creada. No la repitas: usa «Buscarla en Dropi».",
  no_aparece: "No aparece en Dropi una orden de este cliente. Míralo también en la página de Dropi antes de volver a enviarla.",
  dato_malo: "Hay un dato que no se entiende. Revísalo.",
};
const DEL_TALLER = ["base", "local", "sin_respuesta", "faltan_laminas"];
export const mensajeDePedido = (codigo: string): string => MENSAJES[codigo] ?? (DEL_TALLER.includes(codigo) ? mensajeDelTaller(codigo) : mensajeDe(codigo, "Dropi"));

export type { Pedido };
