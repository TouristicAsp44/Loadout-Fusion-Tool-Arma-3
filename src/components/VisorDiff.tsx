import React, { useState, useMemo } from 'react';
import { Package, Shield, Shirt, ChevronDown, ChevronRight, Layers, Filter, Search, X } from 'lucide-react';
import type { CambioItemDiff } from '../lib/fusionarLoadouts';

export interface VisorDiffProps {
  cambios?: CambioItemDiff[];
  className?: string;
  defaultAbierto?: boolean;
}

type FiltroContenedor = 'todos' | 'Uniforme' | 'Chaleco' | 'Mochila';

export const VisorDiff: React.FC<VisorDiffProps> = ({
  cambios = [],
  className = '',
  defaultAbierto = true,
}) => {
  const [abierto, setAbierto] = useState<boolean>(defaultAbierto);
  const [filtro, setFiltro] = useState<FiltroContenedor>('todos');
  const [busqueda, setBusqueda] = useState<string>('');

  const totalCambios = cambios.length;

  const gruposPorContenedor = useMemo(() => {
    const mapa: Record<'Uniforme' | 'Chaleco' | 'Mochila', CambioItemDiff[]> = {
      Uniforme: [],
      Chaleco: [],
      Mochila: [],
    };
    for (const c of cambios) {
      if (mapa[c.contenedor]) {
        mapa[c.contenedor].push(c);
      }
    }
    return mapa;
  }, [cambios]);

  const contenedoresFiltrados = useMemo(() => {
    const lista: Array<{ nombre: 'Uniforme' | 'Chaleco' | 'Mochila'; items: CambioItemDiff[] }> = [];
    const query = busqueda.trim().toLowerCase();

    const filtrarItems = (items: CambioItemDiff[]) => {
      if (!query) return items;
      return items.filter(
        (it) =>
          it.classname.toLowerCase().includes(query) ||
          (it.detalles && it.detalles.toLowerCase().includes(query))
      );
    };

    if (filtro === 'todos' || filtro === 'Uniforme') {
      const items = filtrarItems(gruposPorContenedor.Uniforme);
      if (items.length > 0) {
        lista.push({ nombre: 'Uniforme', items });
      }
    }
    if (filtro === 'todos' || filtro === 'Chaleco') {
      const items = filtrarItems(gruposPorContenedor.Chaleco);
      if (items.length > 0) {
        lista.push({ nombre: 'Chaleco', items });
      }
    }
    if (filtro === 'todos' || filtro === 'Mochila') {
      const items = filtrarItems(gruposPorContenedor.Mochila);
      if (items.length > 0) {
        lista.push({ nombre: 'Mochila', items });
      }
    }
    return lista;
  }, [filtro, gruposPorContenedor, busqueda]);

  const totalMostrados = useMemo(() => {
    return contenedoresFiltrados.reduce((acc, c) => acc + c.items.length, 0);
  }, [contenedoresFiltrados]);

  const renderIconoContenedor = (nombre: 'Uniforme' | 'Chaleco' | 'Mochila') => {
    switch (nombre) {
      case 'Uniforme':
        return <Shirt className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />;
      case 'Chaleco':
        return <Shield className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />;
      case 'Mochila':
        return <Package className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />;
    }
  };

  const renderBadge = (cambio: CambioItemDiff) => {
    if (cambio.tipo === 'añadido') {
      return (
        <span
          className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-ok/15 text-ok border border-ok/30 whitespace-nowrap"
          title={`Añadido: +${cambio.cantidadNueva} unidad(es)`}
        >
          Añadido (+{cambio.cantidadNueva})
        </span>
      );
    }
    if (cambio.tipo === 'sumado') {
      const de = cambio.cantidadAnterior ?? 0;
      const a = cambio.cantidadNueva;
      return (
        <span
          className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-warn/15 text-warn border border-warn/30 whitespace-nowrap"
          title={`Cantidad sumada de ${de} a ${a}`}
        >
          Sumado (de {de} a {a})
        </span>
      );
    }
    if (cambio.tipo === 'eliminado') {
      const cantidad = cambio.cantidadAnterior ?? 1;
      return (
        <span
          className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-error/15 text-error border border-error/30 whitespace-nowrap"
          title={`Eliminado del objetivo: -${cantidad} unidad(es)`}
        >
          Eliminado (-{cantidad})
        </span>
      );
    }
    return (
      <span
        className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-accent/20 text-text border border-accent/40 whitespace-nowrap"
        title="Contenedor reemplazado"
      >
        Reemplazado
      </span>
    );
  };

  return (
    <div
      className={`border border-border bg-surface rounded-[8px] overflow-hidden ${className}`}
      data-testid="visor-diff"
    >
      {/* Encabezado colapsable */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-3.5 sm:px-4 bg-bg/50 border-b border-border gap-3">
        <button
          type="button"
          onClick={() => setAbierto(!abierto)}
          aria-expanded={abierto}
          aria-controls="diff-content"
          className="inline-flex items-center gap-2 text-sm font-semibold text-text hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-[4px] cursor-pointer self-start sm:self-auto min-h-[44px]"
        >
          {abierto ? (
            <ChevronDown className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
          ) : (
            <ChevronRight className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
          )}
          <Layers className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
          <span>Diferencial de ítems (Diff visual)</span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-bg border border-border text-muted tabular-nums font-mono">
            {totalCambios} {totalCambios === 1 ? 'cambio' : 'cambios'}
          </span>
        </button>

        {abierto && totalCambios > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-muted hidden sm:inline-block" aria-hidden="true" />
            <div
              role="group"
              aria-label="Filtrar por contenedor"
              className="inline-flex bg-bg border border-border rounded-[8px] p-1 gap-1 text-xs flex-wrap"
            >
              <button
                type="button"
                onClick={() => setFiltro('todos')}
                className={`min-h-[36px] px-3 py-1.5 rounded-[6px] font-medium transition-all cursor-pointer active:translate-y-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  filtro === 'todos'
                    ? 'bg-accent text-accent-contrast font-semibold shadow-sm'
                    : 'text-muted hover:text-text'
                }`}
              >
                Todos ({totalCambios})
              </button>
              {gruposPorContenedor.Uniforme.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFiltro('Uniforme')}
                  className={`min-h-[36px] px-3 py-1.5 rounded-[6px] font-medium transition-all cursor-pointer active:translate-y-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    filtro === 'Uniforme'
                      ? 'bg-accent text-accent-contrast font-semibold shadow-sm'
                    : 'text-muted hover:text-text'
                  }`}
                >
                  Uniforme ({gruposPorContenedor.Uniforme.length})
                </button>
              )}
              {gruposPorContenedor.Chaleco.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFiltro('Chaleco')}
                  className={`min-h-[36px] px-3 py-1.5 rounded-[6px] font-medium transition-all cursor-pointer active:translate-y-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    filtro === 'Chaleco'
                      ? 'bg-accent text-accent-contrast font-semibold shadow-sm'
                      : 'text-muted hover:text-text'
                  }`}
                >
                  Chaleco ({gruposPorContenedor.Chaleco.length})
                </button>
              )}
              {gruposPorContenedor.Mochila.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFiltro('Mochila')}
                  className={`min-h-[36px] px-3 py-1.5 rounded-[6px] font-medium transition-all cursor-pointer active:translate-y-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    filtro === 'Mochila'
                      ? 'bg-accent text-accent-contrast font-semibold shadow-sm'
                      : 'text-muted hover:text-text'
                  }`}
                >
                  Mochila ({gruposPorContenedor.Mochila.length})
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Contenido expandible */}
      {abierto && (
        <div id="diff-content" className="p-4 flex flex-col gap-4">
          {/* Buscador reactivo dentro de VisorDiff para filtrar loadouts grandes */}
          {totalCambios > 0 && (
            <div className="relative">
              <Search
                className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar ítem por classname en el diff (ej. Mag, FirstAid, Smoke)..."
                aria-label="Buscar ítem en las diferencias"
                className="min-h-[44px] w-full bg-bg border border-border rounded-[8px] pl-9 pr-9 py-2 text-xs sm:text-sm text-text placeholder:text-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              />
              {busqueda && (
                <button
                  type="button"
                  onClick={() => setBusqueda('')}
                  aria-label="Limpiar búsqueda en el diff"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 p-2 text-muted hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {totalCambios === 0 ? (
            <p className="text-xs text-muted italic py-2">
              No se han detectado modificaciones o diferencias en los contenedores fusionados.
            </p>
          ) : contenedoresFiltrados.length === 0 ? (
            <div className="bg-bg border border-border rounded-[8px] p-6 text-center text-xs sm:text-sm text-muted flex flex-col items-center gap-2">
              <span>No hay cambios que coincidan con &quot;{busqueda}&quot; en el filtro seleccionado.</span>
              {busqueda && (
                <button
                  type="button"
                  onClick={() => setBusqueda('')}
                  className="text-xs text-accent hover:underline cursor-pointer"
                >
                  Limpiar búsqueda
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {busqueda && (
                <div className="text-xs text-muted font-mono">
                  Mostrando <strong className="text-ok font-semibold">{totalMostrados}</strong> de {totalCambios} cambios detectados
                </div>
              )}
              {contenedoresFiltrados.map(({ nombre, items }) => (
                <div
                  key={nombre}
                  className="bg-bg border border-border rounded-[6px] overflow-hidden"
                >
                  {/* Encabezado del contenedor */}
                  <div className="px-3 py-2 bg-surface/80 border-b border-border flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {renderIconoContenedor(nombre)}
                      <span className="text-xs font-semibold text-text tracking-wide uppercase">
                        {nombre}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-muted">
                      {items.length} {items.length === 1 ? 'ítem modificado' : 'ítems modificados'}
                    </span>
                  </div>

                  {/* Lista de cambios */}
                  <ul className="divide-y divide-border/60">
                    {items.map((item, idx) => (
                      <li
                        key={`${item.clave}-${idx}`}
                        className="p-2.5 sm:px-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 hover:bg-surface/50 transition-colors"
                      >
                        <div className="flex flex-col min-w-0">
                          <span className="font-mono text-xs sm:text-sm text-text font-medium break-all select-all">
                            {item.classname}
                          </span>
                          {item.detalles && (
                            <span className="text-[11px] text-muted font-mono mt-0.5">
                              {item.detalles}
                            </span>
                          )}
                        </div>
                        <div className="shrink-0 self-start sm:self-center">
                          {renderBadge(item)}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
