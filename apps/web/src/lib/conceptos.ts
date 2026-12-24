import { useMemo } from "react";
import { CONCEPTOS, type Concepto } from "../data/sinteticos";
import { useFiltros } from "./filtros";

/** Conceptos que pasan los filtros globales. El catálogo es de Colombia: con otro país no hay filas. */
export function useConceptos(): Concepto[] {
  const { filtros } = useFiltros();
  return useMemo(
    () => CONCEPTOS.filter((c) => filtros.pais === "CO"
      && (filtros.categoria === "todas" || c.categoria === filtros.categoria)
      && (filtros.proveedor === "todos" || c.proveedor === filtros.proveedor)),
    [filtros],
  );
}
