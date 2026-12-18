import React, { useRef, useState } from 'react';
import { Copy, Check, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import {
  ResultadoFusion,
  type FormatoSalida,
  generarSalidaFormateada,
} from '../lib/fusionarLoadouts';
import { VisorDiff } from './VisorDiff';

interface PanelResultadoProps {
  fusion: ResultadoFusion | null;
}

const OPCIONES_FORMATO: Array<{
  id: FormatoSalida;
  etiqueta: string;
  descripcion: string;
}> = [
  {
    id: 'compacto',
    etiqueta: 'Compacto',
    descripcion: 'JSON en una sola línea (ideal para scripts en línea)',
  },
  {
    id: 'formateado',
    etiqueta: 'Formateado',
    descripcion: 'JSON con sangría de 2 espacios (fácil de inspeccionar)',
  },
  {
    id: 'sqf',
    etiqueta: 'Script SQF',
    descripcion: '[player, loadout] call BIS_fnc_setUnitLoadout;',
  },
  {
    id: 'sqfInit',
    etiqueta: 'Init 3DEN',
    descripcion: 'this setUnitLoadout loadout; (campo Init en Editor Eden)',
  },
  {
    id: 'cfgRespawn',
    etiqueta: 'CfgRespawn',
    descripcion: 'Clase CfgRespawnInventory para description.ext',
  },
];

export const PanelResultado: React.FC<PanelResultadoProps> = ({ fusion }) => {
  const [formato, setFormato] = useState<FormatoSalida>('compacto');
  const [copiado, setCopiado] = useState<boolean>(false);
  const [mensajeAria, setMensajeAria] = useState<string>('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const timeoutRef = useRef<number | null>(null);

  // Generar texto según formato seleccionado
  let textoResultado = '';
  if (fusion) {
    if (typeof generarSalidaFormateada === 'function') {
      textoResultado = generarSalidaFormateada(fusion.resultado, formato);
    } else {
      // Fallback seguro en caso de desacoplamiento de versiones
      if (formato === 'compacto') {
        textoResultado = JSON.stringify(fusion.resultado);
      } else if (formato === 'formateado') {
        textoResultado = JSON.stringify(fusion.resultado, null, 2);
      } else if (formato === 'sqf') {
        textoResultado = `[player, ${JSON.stringify(fusion.resultado)}] call BIS_fnc_setUnitLoadout;`;
      } else if (formato === 'sqfInit') {
        textoResultado = `this setUnitLoadout ${JSON.stringify(fusion.resultado)};`;
      } else if (formato === 'cfgRespawn') {
        textoResultado = `class CfgRespawnInventory\n{\n    // Loadout fusionado\n};`;
      }
    }
  }

  const manejarCopiar = async () => {
    if (!textoResultado) return;

    let exito = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(textoResultado);
        exito = true;
      }
    } catch {
      exito = false;
    }

    if (!exito && textareaRef.current) {
      try {
        textareaRef.current.focus();
        textareaRef.current.select();
        document.execCommand('copy');
        exito = true;
      } catch {
        exito = false;
      }
    }

    if (exito) {
      setCopiado(true);
      setMensajeAria('¡Loadout copiado al portapapeles!');
      if (timeoutRef.current) {
        window.clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = window.setTimeout(() => {
        setCopiado(false);
        setMensajeAria('');
      }, 2500);
    }
  };

  return (
    <section
      aria-labelledby="label-loadout-resultado"
      className="bg-surface border border-border rounded-[8px] p-5 flex flex-col gap-4"
    >
      {/* Región accesible en vivo para lectores de pantalla */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {mensajeAria}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h2
          id="label-loadout-resultado"
          className="text-base font-semibold text-text flex items-center gap-2"
        >
          <label htmlFor="loadout-resultado" className="cursor-pointer">
            Loadout Resultante
          </label>
        </h2>

        <div className="flex flex-wrap items-center gap-3">
          {/* Selector de formatos de exportación con min-h-[44px] */}
          <div
            role="group"
            aria-label="Formato de exportación del resultado"
            className="inline-flex bg-bg border border-border rounded-[8px] p-1 gap-1 flex-wrap"
          >
            {OPCIONES_FORMATO.map((opc) => {
              const activo = formato === opc.id;
              return (
                <button
                  key={opc.id}
                  type="button"
                  aria-pressed={activo}
                  title={opc.descripcion}
                  onClick={() => setFormato(opc.id)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-[6px] text-xs sm:text-sm font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer active:translate-y-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    activo
                      ? 'bg-accent text-accent-contrast font-semibold shadow-sm'
                      : 'text-muted hover:text-text'
                  }`}
                >
                  {opc.etiqueta}
                </button>
              );
            })}
          </div>

          {/* Botón Copiar con feedback táctil */}
          <button
            type="button"
            onClick={manejarCopiar}
            disabled={!textoResultado}
            aria-label={copiado ? 'Loadout copiado al portapapeles' : 'Copiar loadout resultante'}
            className={`min-h-[44px] px-4 py-2 rounded-[8px] text-sm font-semibold inline-flex items-center gap-2 transition-all whitespace-nowrap shrink-0 active:translate-y-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              !textoResultado
                ? 'bg-bg border border-border text-muted opacity-50 cursor-not-allowed'
                : copiado
                  ? 'bg-ok text-accent-contrast'
                  : 'bg-accent text-accent-contrast hover:brightness-110 cursor-pointer shadow-sm active:brightness-95'
            }`}
          >
            {copiado ? (
              <>
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>¡Copiado!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Copiar</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Textarea de solo lectura con el loadout formateado */}
      <div className="relative">
        <textarea
          ref={textareaRef}
          id="loadout-resultado"
          readOnly
          rows={6}
          value={textoResultado}
          placeholder="El resultado aparecerá aquí al completar ambos loadouts válidos"
          className="w-full bg-bg border border-border rounded-[8px] p-3.5 font-mono text-xs sm:text-sm text-text placeholder:text-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-accent resize-y"
        />
      </div>

      {/* Resumen por contenedor, Avisos e Informativos */}
      {fusion &&
        (fusion.resumen.length > 0 ||
          fusion.avisos.length > 0 ||
          fusion.informativos.length > 0) && (
          <div
            aria-live="polite"
            className="flex flex-col gap-3 pt-3 border-t border-border"
          >
            {fusion.resumen.length > 0 && (
              <div className="flex flex-col gap-2">
                <h3 className="text-xs font-semibold text-muted tracking-wide uppercase">
                  Resumen de fusión por contenedor
                </h3>
                <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2">
                  {fusion.resumen.map((linea, idx) => (
                    <li
                      key={idx}
                      className="py-1 text-sm text-text flex items-start gap-2 tabular-nums"
                    >
                      <CheckCircle2
                        className="w-4 h-4 text-ok shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{linea}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {fusion.avisos.length > 0 && (
              <div className="flex flex-col gap-2 pt-2 border-t border-border/60">
                <h3 className="text-xs font-semibold text-warn tracking-wide uppercase">
                  Avisos de omisión
                </h3>
                <ul className="flex flex-col gap-1.5">
                  {fusion.avisos.map((aviso, idx) => (
                    <li
                      key={idx}
                      className="py-1 text-sm text-warn flex items-start gap-2"
                    >
                      <AlertTriangle
                        className="w-4 h-4 text-warn shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{aviso}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {fusion.informativos.length > 0 && (
              <div className="flex flex-col gap-2 pt-2 border-t border-border/60">
                <h3 className="text-xs font-semibold text-muted tracking-wide uppercase">
                  Sin cambios
                </h3>
                <ul className="flex flex-col gap-1.5">
                  {fusion.informativos.map((infoMsg, idx) => (
                    <li
                      key={idx}
                      className="py-1 text-sm text-muted flex items-start gap-2"
                    >
                      <Info
                        className="w-4 h-4 text-muted shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{infoMsg}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

      {/* Visor Diff integrado directamente en la sección de resultados */}
      {fusion && (
        <div className="pt-2">
          <VisorDiff cambios={fusion.cambios} defaultAbierto={true} />
        </div>
      )}
    </section>
  );
};
