import React from 'react';
import { ModoFusion, OpcionesFusion } from '../lib/fusionarLoadouts';

interface PanelOpcionesProps {
  opciones: Required<OpcionesFusion>;
  onChange: (nuevasOpciones: Required<OpcionesFusion>) => void;
}

export const PanelOpciones: React.FC<PanelOpcionesProps> = ({
  opciones,
  onChange,
}) => {
  const cambiarModo = (modo: ModoFusion) => {
    onChange({ ...opciones, modo });
  };

  const toggleCampo = (
    campo: keyof Omit<Required<OpcionesFusion>, 'modo'>
  ) => {
    onChange({
      ...opciones,
      [campo]: !opciones[campo],
    });
  };

  return (
    <section
      aria-labelledby="titulo-opciones"
      className="bg-surface border border-border rounded-[8px] p-5 flex flex-col gap-5"
    >
      <h2
        id="titulo-opciones"
        className="text-base font-semibold text-text tracking-tight flex items-center gap-2"
      >
        <span>Parámetros de Fusión y Contenedores</span>
      </h2>

      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
        {/* Selector de Modo: Añadir / Reemplazar */}
        <div className="flex flex-col gap-2">
          <span
            id="etiqueta-modo-operacion"
            className="text-xs font-semibold text-muted uppercase tracking-wider"
          >
            Modo de operación
          </span>
          <div
            role="group"
            aria-labelledby="etiqueta-modo-operacion"
            className="inline-flex bg-bg border border-border rounded-[8px] p-1 gap-1 self-start"
          >
            <button
              id="selector-modo-anadir"
              type="button"
              aria-pressed={opciones.modo === 'añadir'}
              onClick={() => cambiarModo('añadir')}
              className={`min-h-[44px] px-4 py-2 rounded-[6px] text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer active:translate-y-[1px] active:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                opciones.modo === 'añadir'
                  ? 'bg-accent text-accent-contrast shadow-sm'
                  : 'text-muted hover:text-text'
              }`}
            >
              Añadir
            </button>
            <button
              id="selector-modo-reemplazar"
              type="button"
              aria-pressed={opciones.modo === 'reemplazar'}
              onClick={() => cambiarModo('reemplazar')}
              className={`min-h-[44px] px-4 py-2 rounded-[6px] text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer active:translate-y-[1px] active:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                opciones.modo === 'reemplazar'
                  ? 'bg-accent text-accent-contrast shadow-sm'
                  : 'text-muted hover:text-text'
              }`}
            >
              Reemplazar
            </button>
          </div>
        </div>

        {/* Checkboxes de Contenedores (3, 4, 5) */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-muted uppercase tracking-wider">
            Contenedores objetivo
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <label
              htmlFor="chk-uniforme"
              title="Slot 3: Contenedor de uniforme personal"
              className={`min-h-[44px] px-3.5 py-2 rounded-[8px] border text-sm font-medium flex items-center gap-2.5 cursor-pointer select-none transition-all whitespace-nowrap shrink-0 active:translate-y-[1px] focus-within:ring-2 focus-within:ring-accent ${
                opciones.uniforme
                  ? 'bg-bg border-accent text-text'
                  : 'bg-bg/60 border-border text-muted hover:text-text'
              }`}
            >
              <input
                id="chk-uniforme"
                type="checkbox"
                checked={opciones.uniforme}
                onChange={() => toggleCampo('uniforme')}
                className="w-4 h-4 accent-accent rounded cursor-pointer focus:outline-none"
              />
              <span className="font-mono text-xs text-accent font-semibold">[UNI]</span>
              <span>Uniforme (Slot 3)</span>
            </label>

            <label
              htmlFor="chk-chaleco"
              title="Slot 4: Contenedor táctico de chaleco o armadura"
              className={`min-h-[44px] px-3.5 py-2 rounded-[8px] border text-sm font-medium flex items-center gap-2.5 cursor-pointer select-none transition-all whitespace-nowrap shrink-0 active:translate-y-[1px] focus-within:ring-2 focus-within:ring-accent ${
                opciones.chaleco
                  ? 'bg-bg border-accent text-text'
                  : 'bg-bg/60 border-border text-muted hover:text-text'
              }`}
            >
              <input
                id="chk-chaleco"
                type="checkbox"
                checked={opciones.chaleco}
                onChange={() => toggleCampo('chaleco')}
                className="w-4 h-4 accent-accent rounded cursor-pointer focus:outline-none"
              />
              <span className="font-mono text-xs text-accent font-semibold">[VST]</span>
              <span>Chaleco (Slot 4)</span>
            </label>

            <label
              htmlFor="chk-mochila"
              title="Slot 5: En Añadir conserva el modelo del objetivo (o la traslada si no lleva); en Reemplazar sustituye también el modelo por el del base"
              className={`min-h-[44px] px-3.5 py-2 rounded-[8px] border text-sm font-medium flex items-center gap-2.5 cursor-pointer select-none transition-all whitespace-nowrap shrink-0 active:translate-y-[1px] focus-within:ring-2 focus-within:ring-accent ${
                opciones.mochila
                  ? 'bg-bg border-accent text-text'
                  : 'bg-bg/60 border-border text-muted hover:text-text'
              }`}
            >
              <input
                id="chk-mochila"
                type="checkbox"
                checked={opciones.mochila}
                onChange={() => toggleCampo('mochila')}
                className="w-4 h-4 accent-accent rounded cursor-pointer focus:outline-none"
              />
              <span className="font-mono text-xs text-accent font-semibold">[BPK]</span>
              <span>Mochila (Slot 5)</span>
            </label>
          </div>
          <p className="text-xs text-muted">
            Uniforme y Chaleco conservan el modelo del objetivo. Mochila lo conserva en Añadir, pero toma el del base en Reemplazar o si el objetivo no lleva.
          </p>
        </div>

        {/* Opciones extra: Casco y Otros */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-muted uppercase tracking-wider">
            Sustitución directa de equipamiento
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <label
              htmlFor="chk-casco"
              title="Slot 6: Casco táctico o prenda de cabeza"
              className={`min-h-[44px] px-3.5 py-2 rounded-[8px] border text-sm font-medium flex items-center gap-2.5 cursor-pointer select-none transition-all whitespace-nowrap shrink-0 active:translate-y-[1px] focus-within:ring-2 focus-within:ring-accent ${
                opciones.copiarCasco
                  ? 'bg-bg border-accent text-text'
                  : 'bg-bg/60 border-border text-muted hover:text-text'
              }`}
            >
              <input
                id="chk-casco"
                type="checkbox"
                checked={opciones.copiarCasco}
                onChange={() => toggleCampo('copiarCasco')}
                className="w-4 h-4 accent-accent rounded cursor-pointer focus:outline-none"
              />
              <span className="font-mono text-xs text-accent font-semibold">[HEL]</span>
              <span>Copiar casco (Slot 6)</span>
            </label>

            <label
              htmlFor="chk-otros"
              title="Slots 0: Primaria, 1: Secundaria/Lanzador, 2: Pistola, 7: Gafas, 8: Prismáticos, 9: Asignados (Mapa/GPS/Radio)"
              className={`min-h-[44px] px-3.5 py-2 rounded-[8px] border text-sm font-medium flex items-center gap-2.5 cursor-pointer select-none transition-all whitespace-nowrap shrink-0 active:translate-y-[1px] focus-within:ring-2 focus-within:ring-accent ${
                opciones.copiarOtros
                  ? 'bg-bg border-accent text-text'
                  : 'bg-bg/60 border-border text-muted hover:text-text'
              }`}
            >
              <input
                id="chk-otros"
                type="checkbox"
                checked={opciones.copiarOtros}
                onChange={() => toggleCampo('copiarOtros')}
                className="w-4 h-4 accent-accent rounded cursor-pointer focus:outline-none"
              />
              <span className="font-mono text-xs text-accent font-semibold">[WPN/ASN]</span>
              <span>Copiar otros (Slots 0,1,2,7,8,9)</span>
            </label>
          </div>
        </div>
      </div>
    </section>
  );
};
