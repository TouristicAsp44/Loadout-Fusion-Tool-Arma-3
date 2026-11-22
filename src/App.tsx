/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { FileText, RotateCcw, AlertCircle, UploadCloud, Upload } from 'lucide-react';
import {
  fusionarLoadouts,
  desenvolverLoadout,
  LoadoutValidationError,
  OpcionesFusion,
  ResultadoFusion,
} from './lib/fusionarLoadouts';
import {
  EJEMPLO_LOADOUT_BASE,
  EJEMPLO_LOADOUT_OBJETIVO,
} from './lib/ejemploLoadouts';
import {
  ConfiguracionGuardada,
  leerHistorialLocal,
} from './lib/historialStorage';
import { PanelOpciones } from './components/PanelOpciones';
import { PanelResultado } from './components/PanelResultado';
import { PanelHistorial } from './components/PanelHistorial';

const OPCIONES_INICIALES: Required<OpcionesFusion> = {
  modo: 'añadir',
  uniforme: true,
  chaleco: true,
  mochila: true,
  copiarCasco: false,
  copiarOtros: false,
};

export default function App() {
  const [baseInput, setBaseInput] = useState<string>('');
  const [objetivoInput, setObjetivoInput] = useState<string>('');
  const [opciones, setOpciones] =
    useState<Required<OpcionesFusion>>(OPCIONES_INICIALES);

  const [arrastrandoBase, setArrastrandoBase] = useState<boolean>(false);
  const [arrastrandoObjetivo, setArrastrandoObjetivo] = useState<boolean>(false);

  const [errorBase, setErrorBase] = useState<string | null>(null);
  const [errorObjetivo, setErrorObjetivo] = useState<string | null>(null);
  const [resultadoFusion, setResultadoFusion] =
    useState<ResultadoFusion | null>(null);

  const [historial, setHistorial] = useState<ConfiguracionGuardada[]>(() =>
    leerHistorialLocal()
  );

  const fileInputBaseRef = useRef<HTMLInputElement | null>(null);
  const fileInputObjetivoRef = useRef<HTMLInputElement | null>(null);

  // Sincronización multi-pestaña para eventos de almacenamiento
  useEffect(() => {
    const manejarStorage = (e: StorageEvent) => {
      if (e.key === 'arma3_loadout_fusion_history') {
        setHistorial(leerHistorialLocal());
      }
    };
    window.addEventListener('storage', manejarStorage);
    return () => window.removeEventListener('storage', manejarStorage);
  }, []);

  // Recalcular automáticamente con debounce de 300 ms al escribir o cambiar opciones
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const baseTrim = baseInput.trim();
      const objTrim = objetivoInput.trim();

      // Estado vacío: sin entradas no se muestra error
      if (!baseTrim && !objTrim) {
        setErrorBase(null);
        setErrorObjetivo(null);
        setResultadoFusion(null);
        return;
      }

      let baseValido = false;
      let objValido = false;

      if (baseTrim) {
        try {
          desenvolverLoadout(baseTrim, 'base');
          setErrorBase(null);
          baseValido = true;
        } catch (err) {
          if (err instanceof LoadoutValidationError) {
            setErrorBase(err.message);
          } else {
            setErrorBase('Error en Loadout Base: formato inválido.');
          }
        }
      } else {
        setErrorBase(null);
      }

      if (objTrim) {
        try {
          desenvolverLoadout(objTrim, 'objetivo');
          setErrorObjetivo(null);
          objValido = true;
        } catch (err) {
          if (err instanceof LoadoutValidationError) {
            setErrorObjetivo(err.message);
          } else {
            setErrorObjetivo('Error en Loadout Objetivo: formato inválido.');
          }
        }
      } else {
        setErrorObjetivo(null);
      }

      if (baseValido && objValido) {
        try {
          const res = fusionarLoadouts(baseTrim, objTrim, opciones);
          setResultadoFusion(res);
        } catch (err) {
          if (err instanceof LoadoutValidationError) {
            if (err.campo === 'base') setErrorBase(err.message);
            if (err.campo === 'objetivo') setErrorObjetivo(err.message);
          }
          setResultadoFusion(null);
        }
      } else {
        setResultadoFusion(null);
      }
    }, 300);

    return () => window.clearTimeout(timer);
  }, [baseInput, objetivoInput, opciones]);

  const manejarCargarEjemplo = () => {
    setBaseInput(EJEMPLO_LOADOUT_BASE);
    setObjetivoInput(EJEMPLO_LOADOUT_OBJETIVO);
  };

  const manejarLimpiarCampos = () => {
    setBaseInput('');
    setObjetivoInput('');
    setOpciones(OPCIONES_INICIALES);
  };

  const manejarCargarDesdeHistorial = (cfg: ConfiguracionGuardada) => {
    setBaseInput(cfg.base);
    setObjetivoInput(cfg.objetivo);
    setOpciones({
      ...cfg.opciones,
      modo: cfg.modo,
    });
  };

  // Manejo de Drag & Drop para archivos .sqf y .txt
  const crearManejadorDragOver = useCallback(
    (setter: (val: boolean) => void) => (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setter(true);
    },
    []
  );

  const crearManejadorDragLeave = useCallback(
    (setter: (val: boolean) => void) => (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setter(false);
    },
    []
  );

  const crearManejadorDrop = useCallback(
    (
      setContenido: (val: string) => void,
      setArrastrando: (val: boolean) => void
    ) =>
      (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setArrastrando(false);

        const files = e.dataTransfer.files;
        if (!files || files.length === 0) return;

        const archivo = files[0];
        if (!archivo) return;

        const reader = new FileReader();
        reader.onload = (evento) => {
          const resultadoTexto = evento.target?.result;
          if (typeof resultadoTexto === 'string') {
            setContenido(resultadoTexto);
          }
        };
        reader.readAsText(archivo);
      },
    []
  );

  // Manejador accesible para carga tradicional de archivos mediante <input type="file">
  const crearManejadorFileInput = useCallback(
    (setContenido: (val: string) => void) =>
      (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (evento) => {
          const res = evento.target?.result;
          if (typeof res === 'string') {
            setContenido(res);
          }
        };
        reader.readAsText(file);
        e.target.value = '';
      },
    []
  );

  return (
    <div className="min-h-screen bg-bg text-text flex flex-col font-sans">
      {/* Encabezado */}
      <header className="border-b border-border bg-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-text flex items-center gap-2">
              <span>Loadout Fusion Tool</span>
              <span className="text-xs px-2 py-0.5 rounded bg-bg border border-border text-accent font-mono">
                Arma 3 SQF
              </span>
            </h1>
            <p className="text-sm text-muted mt-1">
              Añade o fusiona los ítems de un loadout base con los contenedores de un loadout objetivo
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={manejarCargarEjemplo}
              className="min-h-[44px] px-4 py-2 rounded-[8px] bg-bg border border-border text-sm font-medium text-text hover:border-accent inline-flex items-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer active:translate-y-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <FileText className="w-4 h-4 text-accent" aria-hidden="true" />
              <span>Cargar ejemplo</span>
            </button>

            {(baseInput || objetivoInput) && (
              <button
                type="button"
                onClick={manejarLimpiarCampos}
                className="min-h-[44px] px-4 py-2 rounded-[8px] bg-bg border border-border text-sm font-medium text-muted hover:text-text hover:border-border inline-flex items-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer active:translate-y-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Limpiar</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Contenido principal */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
        {/* Dos textareas con Drag & Drop y alternativa accesible de archivo */}
        <section
          aria-label="Entradas de Loadouts"
          className="grid grid-cols-1 md:grid-cols-2 gap-6"
        >
          {/* Loadout Base */}
          <div
            className={`bg-surface border rounded-[8px] p-5 flex flex-col gap-2 transition-colors ${
              arrastrandoBase
                ? 'border-accent bg-accent/5 ring-2 ring-accent/30'
                : 'border-border'
            }`}
            onDragOver={crearManejadorDragOver(setArrastrandoBase)}
            onDragLeave={crearManejadorDragLeave(setArrastrandoBase)}
            onDrop={crearManejadorDrop(setBaseInput, setArrastrandoBase)}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label
                htmlFor="loadout-base"
                className="text-sm font-semibold text-text flex items-center gap-2"
              >
                <span>Loadout Base (origen de ítems)</span>
              </label>

              <div className="flex items-center gap-2">
                {arrastrandoBase && (
                  <span className="text-xs font-medium text-ok flex items-center gap-1 animate-pulse motion-reduce:animate-none">
                    <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Suelta el archivo aquí (.sqf o .txt)</span>
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => fileInputBaseRef.current?.click()}
                  title="Cargar archivo .sqf o .txt de Loadout Base"
                  aria-label="Cargar archivo de Loadout Base"
                  className="min-h-[36px] px-2.5 py-1 text-xs font-medium bg-bg border border-border text-muted hover:text-text hover:border-accent rounded-[6px] inline-flex items-center gap-1.5 transition-all cursor-pointer active:translate-y-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <Upload className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                  <span>Cargar .sqf</span>
                </button>
                <input
                  ref={fileInputBaseRef}
                  id="file-input-base"
                  type="file"
                  accept=".sqf,.txt,text/plain"
                  onChange={crearManejadorFileInput(setBaseInput)}
                  className="hidden"
                />
              </div>
            </div>

            <textarea
              id="loadout-base"
              rows={6}
              value={baseInput}
              onChange={(e) => setBaseInput(e.target.value)}
              placeholder='Pega aquí el array de 10 índices o arrastra un archivo .sqf / .txt (acepta comentarios, "private _x = ...;", [player, loadout] call BIS_fnc_setUnitLoadout)'
              aria-invalid={Boolean(errorBase)}
              aria-describedby={errorBase ? 'error-loadout-base' : undefined}
              className={`w-full bg-bg rounded-[8px] p-3.5 font-mono text-xs sm:text-sm text-text placeholder:text-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-accent resize-y border transition-colors ${
                arrastrandoBase
                  ? 'border-dashed border-accent bg-bg/80'
                  : errorBase
                    ? 'border-error'
                    : 'border-border'
              }`}
            />
            <div aria-live="polite" className="min-h-[20px]">
              {errorBase && (
                <p
                  id="error-loadout-base"
                  className="text-xs font-medium text-error flex items-center gap-1.5 mt-1"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{errorBase}</span>
                </p>
              )}
            </div>
          </div>

          {/* Loadout Objetivo */}
          <div
            className={`bg-surface border rounded-[8px] p-5 flex flex-col gap-2 transition-colors ${
              arrastrandoObjetivo
                ? 'border-accent bg-accent/5 ring-2 ring-accent/30'
                : 'border-border'
            }`}
            onDragOver={crearManejadorDragOver(setArrastrandoObjetivo)}
            onDragLeave={crearManejadorDragLeave(setArrastrandoObjetivo)}
            onDrop={crearManejadorDrop(setObjetivoInput, setArrastrandoObjetivo)}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label
                htmlFor="loadout-objetivo"
                className="text-sm font-semibold text-text flex items-center gap-2"
              >
                <span>Loadout Objetivo (destino)</span>
              </label>

              <div className="flex items-center gap-2">
                {arrastrandoObjetivo && (
                  <span className="text-xs font-medium text-ok flex items-center gap-1 animate-pulse motion-reduce:animate-none">
                    <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Suelta el archivo aquí (.sqf o .txt)</span>
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => fileInputObjetivoRef.current?.click()}
                  title="Cargar archivo .sqf o .txt de Loadout Objetivo"
                  aria-label="Cargar archivo de Loadout Objetivo"
                  className="min-h-[36px] px-2.5 py-1 text-xs font-medium bg-bg border border-border text-muted hover:text-text hover:border-accent rounded-[6px] inline-flex items-center gap-1.5 transition-all cursor-pointer active:translate-y-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <Upload className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                  <span>Cargar .sqf</span>
                </button>
                <input
                  ref={fileInputObjetivoRef}
                  id="file-input-objetivo"
                  type="file"
                  accept=".sqf,.txt,text/plain"
                  onChange={crearManejadorFileInput(setObjetivoInput)}
                  className="hidden"
                />
              </div>
            </div>

            <textarea
              id="loadout-objetivo"
              rows={6}
              value={objetivoInput}
              onChange={(e) => setObjetivoInput(e.target.value)}
              placeholder='Pega aquí el loadout de destino o arrastra un archivo .sqf / .txt'
              aria-invalid={Boolean(errorObjetivo)}
              aria-describedby={
                errorObjetivo ? 'error-loadout-objetivo' : undefined
              }
              className={`w-full bg-bg rounded-[8px] p-3.5 font-mono text-xs sm:text-sm text-text placeholder:text-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-accent resize-y border transition-colors ${
                arrastrandoObjetivo
                  ? 'border-dashed border-accent bg-bg/80'
                  : errorObjetivo
                    ? 'border-error'
                    : 'border-border'
              }`}
            />
            <div aria-live="polite" className="min-h-[20px]">
              {errorObjetivo && (
                <p
                  id="error-loadout-objetivo"
                  className="text-xs font-medium text-error flex items-center gap-1.5 mt-1"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{errorObjetivo}</span>
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Panel de Opciones */}
        <PanelOpciones opciones={opciones} onChange={setOpciones} />

        {/* Panel de Resultado, Resumen y VisorDiff */}
        <PanelResultado fusion={resultadoFusion} />

        {/* Panel de Historial */}
        <PanelHistorial
          historial={historial}
          onActualizarHistorial={setHistorial}
          onCargarConfiguracion={manejarCargarDesdeHistorial}
          baseActual={baseInput}
          objetivoActual={objetivoInput}
          opcionesActuales={opciones}
        />
      </main>
    </div>
  );
}
