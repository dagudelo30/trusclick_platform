// Filtros globales del encabezado: país, categoría, proveedor y período.
import { createContext, useContext, useState, type ReactNode } from "react";

export interface Filtros { pais: string; categoria: string; proveedor: string; periodo: string }
const INICIAL: Filtros = { pais: "CO", categoria: "todas", proveedor: "todos", periodo: "7d" };

const Contexto = createContext<{ filtros: Filtros; cambiar: (parcial: Partial<Filtros>) => void }>({ filtros: INICIAL, cambiar: () => {} });

export function ProveedorDeFiltros({ children }: { children: ReactNode }) {
  const [filtros, setFiltros] = useState(INICIAL);
  return <Contexto.Provider value={{ filtros, cambiar: (parcial) => setFiltros((f) => ({ ...f, ...parcial })) }}>{children}</Contexto.Provider>;
}

export const useFiltros = () => useContext(Contexto);
