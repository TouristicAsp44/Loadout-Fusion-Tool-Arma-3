import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  ConfiguracionGuardada,
  HistorialEnvelope,
  MAX_HISTORIAL,
  MAX_JSON_IMPORT_BYTES,
  STORAGE_KEY,
  guardarEnHistorial,
  fusionarHistorialImportado,
  leerHistorialLocal,
  escribirHistorialLocal,
  exportarHistorialJson,
  filtrarHistorial,
} from './historialStorage';
import { OpcionesFusion } from './fusionarLoadouts';

const OPCIONES_PRUEBA: Required<OpcionesFusion> = {
  modo: 'añadir',
  uniforme: true,
  chaleco: true,
  mochila: true,
  copiarCasco: false,
  copiarOtros: false,
};

// Mock configurable de window.localStorage para entorno Node
const store = new Map<string, string>();
let simularErrorCuota = false;
let maxLongitudPermitida = Infinity;
let simularSecurityError = false;

const mockLocalStorage = {
  getItem: (key: string): string | null => {
    if (simularSecurityError) {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    }
    return store.get(key) ?? null;
  },
  setItem: (key: string, value: string): void => {
    if (simularSecurityError) {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    }
    if (simularErrorCuota || value.length > maxLongitudPermitida) {
      const err = new DOMException(
        'The quota has been exceeded.',
        'QuotaExceededError'
      );
      Object.defineProperty(err, 'code', { value: 22 });
      throw err;
    }
    store.set(key, value);
  },
  removeItem: (key: string): void => {
    if (simularSecurityError) {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    }
    store.delete(key);
  },
  clear: (): void => {
    store.clear();
  },
};

Object.defineProperty(globalThis, 'window', {
  value: { localStorage: mockLocalStorage },
  writable: true,
  configurable: true,
});

beforeEach(() => {
  store.clear();
  simularErrorCuota = false;
  maxLongitudPermitida = Infinity;
  simularSecurityError = false;
});

test('respeta el límite máximo de 30 entradas en el historial', () => {
  let lista: ConfiguracionGuardada[] = [];

  for (let i = 1; i <= 35; i++) {
    const res = guardarEnHistorial(lista, {
      nombre: `Configuración ${i}`,
      base: `base_${i}`,
      objetivo: `obj_${i}`,
      opciones: OPCIONES_PRUEBA,
    });
    lista = res.lista;
  }

  assert.equal(lista.length, MAX_HISTORIAL);
  assert.equal(MAX_HISTORIAL, 30);
  // La más reciente (35) debe estar al principio y las 5 primeras (1..5) descartadas
  assert.equal(lista[0]?.nombre, 'Configuración 35');
  assert.equal(lista[29]?.nombre, 'Configuración 6');

  const desdeStorage = leerHistorialLocal();
  assert.equal(desdeStorage.length, 30);
  assert.equal(desdeStorage[0]?.nombre, 'Configuración 35');
});

test('sobrescribe configuración existente por nombre sin distinguir mayúsculas/minúsculas', () => {
  const inicial = guardarEnHistorial([], {
    nombre: 'Escuadra Alfa',
    base: 'base_original',
    objetivo: 'objetivo_original',
    opciones: OPCIONES_PRUEBA,
  });

  assert.equal(inicial.estado, 'creada');
  assert.equal(inicial.lista.length, 1);
  const idOriginal = inicial.lista[0]?.id;
  assert.ok(idOriginal);

  const sobrescrita = guardarEnHistorial(inicial.lista, {
    nombre: 'escuadra ALFA',
    base: 'base_nueva',
    objetivo: 'objetivo_nuevo',
    opciones: { ...OPCIONES_PRUEBA, modo: 'reemplazar' },
  });

  assert.equal(sobrescrita.estado, 'actualizada');
  assert.equal(sobrescrita.lista.length, 1);
  assert.equal(sobrescrita.lista[0]?.id, idOriginal);
  assert.equal(sobrescrita.lista[0]?.nombre, 'escuadra ALFA');
  assert.equal(sobrescrita.lista[0]?.base, 'base_nueva');
  assert.equal(sobrescrita.lista[0]?.modo, 'reemplazar');
});

test('migra automáticamente esquema legacy v0 (array plano) hacia HistorialEnvelope v1', () => {
  const legacyData = [
    {
      id: 'legacy-1',
      nombre: 'Configuración Antigua',
      fechaIso: '2025-01-01T00:00:00.000Z',
      base: '[]',
      objetivo: '[]',
      modo: 'añadir',
      opciones: OPCIONES_PRUEBA,
    },
  ];

  // Simular almacenamiento legacy con array plano directo
  store.set(STORAGE_KEY, JSON.stringify(legacyData));

  const leido = leerHistorialLocal();
  assert.equal(leido.length, 1);
  assert.equal(leido[0]?.id, 'legacy-1');
  assert.equal(leido[0]?.nombre, 'Configuración Antigua');

  // Verificar que en disco se haya migrado al formato envelope v1
  const rawActual = store.get(STORAGE_KEY);
  assert.ok(rawActual);
  const parsedEnvelope = JSON.parse(rawActual) as HistorialEnvelope;
  assert.equal(parsedEnvelope.version, 1);
  assert.ok(typeof parsedEnvelope.actualizadoEn === 'string');
  assert.equal(parsedEnvelope.items.length, 1);
  assert.equal(parsedEnvelope.items[0]?.id, 'legacy-1');
});

test('aplica política de desalojo automático LRU ante QuotaExceededError para preservar ítems recientes', () => {
  const lista: ConfiguracionGuardada[] = [];
  for (let i = 1; i <= 6; i++) {
    lista.push({
      id: `cfg-${i}`,
      nombre: `Loadout Pesado ${i}`,
      fechaIso: new Date(Date.now() + i * 1000).toISOString(),
      base: 'x'.repeat(400),
      objetivo: 'y'.repeat(400),
      modo: 'añadir',
      opciones: OPCIONES_PRUEBA,
    });
  }

  // Establecer límite estricto de tamaño para provocar QuotaExceededError en la lista completa
  // pero permitir que quepa tras podar los elementos más antiguos
  maxLongitudPermitida = 2500;

  const exito = escribirHistorialLocal(lista);
  assert.equal(exito, true);

  // Se debieron desalojar los más antiguos pero conservar los más recientes
  const recuperado = leerHistorialLocal();
  assert.ok(recuperado.length < lista.length);
  assert.ok(recuperado.length >= 1);
  assert.equal(recuperado[0]?.id, 'cfg-1');
});

test('maneja defensivamente modo incógnito estricto y fallos de SecurityError', () => {
  simularSecurityError = true;

  const leido = leerHistorialLocal();
  assert.deepEqual(leido, []);

  const guardado = escribirHistorialLocal([
    {
      id: 'cfg-test',
      nombre: 'Test',
      fechaIso: new Date().toISOString(),
      base: '[]',
      objetivo: '[]',
      modo: 'añadir',
      opciones: OPCIONES_PRUEBA,
    },
  ]);
  assert.equal(guardado, false);
});

test('importación procesa y fusiona correctamente historiales tanto en formato array como en HistorialEnvelope', () => {
  const existente: ConfiguracionGuardada[] = [
    {
      id: 'local-1',
      nombre: 'Local 1',
      fechaIso: '2026-01-01T10:00:00.000Z',
      base: 'base-local',
      objetivo: 'obj-local',
      modo: 'añadir',
      opciones: OPCIONES_PRUEBA,
    },
  ];

  const importEnvelope: HistorialEnvelope = {
    version: 1,
    actualizadoEn: '2026-02-01T10:00:00.000Z',
    items: [
      {
        id: 'remoto-1',
        nombre: 'Remoto 1',
        fechaIso: '2026-02-01T10:00:00.000Z',
        base: 'base-remota',
        objetivo: 'obj-remoto',
        modo: 'reemplazar',
        opciones: { ...OPCIONES_PRUEBA, modo: 'reemplazar' },
      },
    ],
  };

  const resEnvelope = fusionarHistorialImportado(
    existente,
    JSON.stringify(importEnvelope)
  );
  assert.equal(resEnvelope.ok, true);
  if (resEnvelope.ok) {
    assert.equal(resEnvelope.importadas, 1);
    assert.equal(resEnvelope.lista.length, 2);
    // El más reciente (remoto-1) debe quedar al inicio
    assert.equal(resEnvelope.lista[0]?.id, 'remoto-1');
    assert.equal(resEnvelope.lista[1]?.id, 'local-1');
  }

  // Ahora probar importación con array plano
  const importArray = [
    {
      id: 'remoto-2',
      nombre: 'Remoto 2',
      fechaIso: '2026-03-01T10:00:00.000Z',
      base: 'base-remota-2',
      objetivo: 'obj-remoto-2',
      modo: 'añadir',
      opciones: OPCIONES_PRUEBA,
    },
  ];

  const resArray = fusionarHistorialImportado(
    existente,
    JSON.stringify(importArray)
  );
  assert.equal(resArray.ok, true);
  if (resArray.ok) {
    assert.equal(resArray.importadas, 1);
    assert.equal(resArray.lista[0]?.id, 'remoto-2');
  }
});

test('importación rechaza archivos que exceden el límite de seguridad de 2 MB', () => {
  const jsonGigante = ' '.repeat(MAX_JSON_IMPORT_BYTES + 10);
  const res = fusionarHistorialImportado([], jsonGigante);

  assert.equal(res.ok, false);
  if (!res.ok) {
    assert.match(res.error, /excede el tamaño máximo permitido de 2 MB/i);
  }
});

test('exportarHistorialJson genera JSON estructurado bajo esquema HistorialEnvelope v1', () => {
  const lista: ConfiguracionGuardada[] = [
    {
      id: 'cfg-export',
      nombre: 'Export Test',
      fechaIso: '2026-05-01T12:00:00.000Z',
      base: 'base_exp',
      objetivo: 'obj_exp',
      modo: 'añadir',
      opciones: OPCIONES_PRUEBA,
    },
  ];

  const json = exportarHistorialJson(lista);
  const parsed = JSON.parse(json) as HistorialEnvelope;

  assert.equal(parsed.version, 1);
  assert.ok(typeof parsed.actualizadoEn === 'string');
  assert.equal(parsed.items.length, 1);
  assert.equal(parsed.items[0]?.nombre, 'Export Test');
});

test('importación rechaza JSON inválido o estructura incorrecta sin modificar el historial existente', () => {
  const { lista: historialInicial } = guardarEnHistorial([], {
    nombre: 'Kit Médico Base',
    base: '[[],[],[],[],[],[],"","",[],[]]',
    objetivo: '[[],[],[],[],[],[],"","",[],[]]',
    opciones: OPCIONES_PRUEBA,
  });

  const snapshotStorageAntes = store.get(STORAGE_KEY);

  // Caso 1: Sintaxis JSON rota
  const resSintaxisInvalida = fusionarHistorialImportado(
    historialInicial,
    '{ json_invalido: [1, 2'
  );
  assert.equal(resSintaxisInvalida.ok, false);
  assert.equal(store.get(STORAGE_KEY), snapshotStorageAntes);
  assert.deepEqual(leerHistorialLocal(), historialInicial);

  // Caso 2: JSON válido pero no es un array ni un HistorialEnvelope
  const resNoArray = fusionarHistorialImportado(
    historialInicial,
    JSON.stringify({ id: '1', nombre: 'Test' })
  );
  assert.equal(resNoArray.ok, false);
  assert.equal(store.get(STORAGE_KEY), snapshotStorageAntes);

  // Caso 3: Array con objetos que no cumplen el esquema (faltan campos requeridos)
  const resEsquemaInvalido = fusionarHistorialImportado(
    historialInicial,
    JSON.stringify([{ id: '123', nombre: '' }])
  );
  assert.equal(resEsquemaInvalido.ok, false);
  assert.equal(store.get(STORAGE_KEY), snapshotStorageAntes);
  assert.deepEqual(leerHistorialLocal(), historialInicial);
});

test('filtrarHistorial devuelve la lista completa cuando el query está vacío o solo contiene espacios', () => {
  const lista: ConfiguracionGuardada[] = [
    {
      id: '1',
      nombre: 'Alpha',
      fechaIso: new Date().toISOString(),
      base: 'base1',
      objetivo: 'obj1',
      modo: 'añadir',
      opciones: OPCIONES_PRUEBA,
    },
    {
      id: '2',
      nombre: 'Bravo',
      fechaIso: new Date().toISOString(),
      base: 'base2',
      objetivo: 'obj2',
      modo: 'reemplazar',
      opciones: { ...OPCIONES_PRUEBA, modo: 'reemplazar' },
    },
  ];

  assert.equal(filtrarHistorial(lista, '').length, 2);
  assert.equal(filtrarHistorial(lista, '   ').length, 2);
});

test('filtrarHistorial busca por nombre, modo, o contenido de loadout de forma insensible a mayúsculas', () => {
  const lista: ConfiguracionGuardada[] = [
    {
      id: 'cfg-medic',
      nombre: 'Médico de Combate CTRG',
      fechaIso: new Date().toISOString(),
      base: 'arifle_MX_F FirstAidKit',
      objetivo: 'U_B_CTRG_1',
      modo: 'añadir',
      opciones: OPCIONES_PRUEBA,
    },
    {
      id: 'cfg-sniper',
      nombre: 'Francotirador M320',
      fechaIso: new Date().toISOString(),
      base: 'srifle_LRR_F',
      objetivo: 'U_B_GhillieSuit',
      modo: 'reemplazar',
      opciones: { ...OPCIONES_PRUEBA, modo: 'reemplazar' },
    },
  ];

  // Buscar por nombre
  const porNombre = filtrarHistorial(lista, 'médico');
  assert.equal(porNombre.length, 1);
  assert.equal(porNombre[0]?.id, 'cfg-medic');

  // Buscar por contenido en base/objetivo
  const porArma = filtrarHistorial(lista, 'LRR_F');
  assert.equal(porArma.length, 1);
  assert.equal(porArma[0]?.id, 'cfg-sniper');

  // Buscar por modo
  const porModo = filtrarHistorial(lista, 'reemplazar');
  assert.equal(porModo.length, 1);
  assert.equal(porModo[0]?.id, 'cfg-sniper');

  // Buscar por id
  const porId = filtrarHistorial(lista, 'cfg-medic');
  assert.equal(porId.length, 1);

  // Sin coincidencias
  const sinResultados = filtrarHistorial(lista, 'inexistente');
  assert.equal(sinResultados.length, 0);
});
