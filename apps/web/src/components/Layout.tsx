// Estructura común: barra lateral con el logo y los doce módulos, encabezado en azul
// profundo con los filtros globales y el aviso de datos sintéticos, y el contenido.
import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { CATEGORIAS, ES_SINTETICO, PROVEEDORES } from "../data/sinteticos";
import { useFiltros } from "../lib/filtros";
import { useSesion } from "../lib/sesion";
import { MODULOS, moduloDe } from "../modulos";
import { Evidencia } from "./ui";

const SELECTOR = "w-full rounded-md border border-white/25 bg-profundo px-2 py-1 text-[13px] text-white sm:w-auto";

export const nombreCategoria = (c: string) => c.replace("_", " ").replace(/^./, (l) => l.toUpperCase());

export default function Layout() {
  const { pathname } = useLocation();
  const modulo = moduloDe(pathname);
  const { filtros, cambiar } = useFiltros();
  const [menu, setMenu] = useState(false);
  const sesion = useSesion();
  useEffect(() => setMenu(false), [pathname]);

  return (
    <div className="flex min-h-full">
      <aside className={`${menu ? "fixed inset-y-0 left-0 z-30 flex" : "hidden"} w-60 shrink-0 flex-col bg-noche lg:sticky lg:top-0 lg:flex lg:h-screen`}>
        {/* El logo se usa tal cual viene en el kit: sin recortes, filtros ni fondo transparente. */}
        <img src="/brand/trusclick-web-384x256.webp" width={384} height={256} alt="Trusclick" className="mx-auto mt-2 h-auto w-40" />
        <nav aria-label="Módulos" className="mt-1 flex-1 overflow-y-auto px-3 pb-4">
          <ul className="space-y-0.5">
            {MODULOS.map((m) => (
              <li key={m.ruta}>
                <NavLink to={m.ruta} end={m.ruta === "/"}
                  className={({ isActive }) => `block rounded-md px-3 py-2 text-sm ${isActive ? "bg-profundo font-medium text-white shadow-[inset_3px_0_0_var(--color-brillante)]" : "text-[#b9c7e6] hover:bg-white/5 hover:text-white"}`}>
                  {m.nombre}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="border-t border-white/10 px-5 py-3 text-xs text-[#8ea0c8]">
          {sesion.estado === "abierta" && (
            <div className="mb-1">
              <p className="truncate text-[#c9d6f0]" title={sesion.correo}>Sesión: {sesion.correo}</p>
              {sesion.salir && (
                <a href={sesion.salir} className="mt-1 inline-block rounded-md border border-white/25 px-2 py-1 text-[#c9d6f0] hover:bg-profundo hover:text-white">Cerrar sesión</a>
              )}
            </div>
          )}
          {sesion.estado === "local" && <p className="text-[#c9d6f0]">Copia local, sin sesión</p>}
          <p>Versión de prueba. Uso privado de los socios.</p>
        </div>
      </aside>
      {menu && <button type="button" aria-label="Cerrar el menú" className="fixed inset-0 z-20 bg-noche/60 lg:hidden" onClick={() => setMenu(false)} />}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="bg-profundo px-4 py-3 text-white sm:px-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <button type="button" className="rounded-md border border-white/25 px-2.5 py-1 text-sm lg:hidden" aria-expanded={menu} onClick={() => setMenu(true)}>
              Menú
            </button>
            <div className="mr-auto min-w-0">
              <h1 className="font-display text-lg leading-tight font-semibold">{modulo.nombre}</h1>
              <p className="text-[13px] text-[#c9d6f0]">{modulo.pregunta}</p>
            </div>
            {ES_SINTETICO && !modulo.propio && <Evidencia tipo="sintetico" />}
          </div>
          {!modulo.propio && <form className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap" aria-label="Filtros" onSubmit={(e) => e.preventDefault()}>
            <label className="flex flex-col gap-0.5 text-[13px] text-[#c9d6f0] sm:flex-row sm:items-center sm:gap-1.5">País
              <select id="filtro-pais" className={SELECTOR} value={filtros.pais} onChange={(e) => cambiar({ pais: e.target.value })}>
                <option value="CO">Colombia</option>
                <option value="US">Estados Unidos (radar)</option>
              </select>
            </label>
            <label className="flex flex-col gap-0.5 text-[13px] text-[#c9d6f0] sm:flex-row sm:items-center sm:gap-1.5">Categoría
              <select id="filtro-categoria" className={SELECTOR} value={filtros.categoria} onChange={(e) => cambiar({ categoria: e.target.value })}>
                <option value="todas">Todas</option>
                {CATEGORIAS.map((c) => <option key={c} value={c}>{nombreCategoria(c)}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-0.5 text-[13px] text-[#c9d6f0] sm:flex-row sm:items-center sm:gap-1.5">Proveedor
              <select id="filtro-proveedor" className={SELECTOR} value={filtros.proveedor} onChange={(e) => cambiar({ proveedor: e.target.value })}>
                <option value="todos">Todos</option>
                {PROVEEDORES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-0.5 text-[13px] text-[#c9d6f0] sm:flex-row sm:items-center sm:gap-1.5">Período
              <select id="filtro-periodo" className={SELECTOR} value={filtros.periodo} onChange={(e) => cambiar({ periodo: e.target.value })}>
                <option value="7d">Últimos 7 días</option>
                <option value="30d">Últimos 30 días</option>
                <option value="90d">Últimos 90 días</option>
              </select>
            </label>
          </form>}
        </header>
        <main className="mx-auto w-full max-w-[1200px] flex-1 space-y-4 px-4 py-5 sm:px-6">
          <Outlet />
          <p className="pt-2 text-xs text-tenue">Datos reales en este módulo: {modulo.datosReales}.</p>
        </main>
      </div>
    </div>
  );
}
