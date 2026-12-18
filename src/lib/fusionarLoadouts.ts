export type ModoFusion = 'añadir' | 'reemplazar';
export type CampoLoadout = 'base' | 'objetivo';

export interface OpcionesFusion {
  modo?: ModoFusion;
  uniforme?: boolean;
  chaleco?: boolean;
  mochila?: boolean;
  copiarCasco?: boolean;
  copiarOtros?: boolean;
}

export interface CambioItemDiff {
  contenedor: 'Uniforme' | 'Chaleco' | 'Mochila' | 'Casco' | 'Armamento/Asignados';
  tipo: 'añadido' | 'sumado' | 'reemplazado' | 'eliminado';
  clave: string;
  classname: string;
  cantidadAnterior?: number;
  cantidadNueva: number;
  detalles?: string;
}

export interface ResultadoFusion {
  resultado: unknown[];
  resumen: string[];
  avisos: string[];
  informativos: string[];
  cambios: CambioItemDiff[];
}

export class LoadoutValidationError extends Error {
  public readonly campo: CampoLoadout;

  constructor(campo: CampoLoadout, detalle: string) {
    const etiqueta = campo === 'base' ? 'Loadout Base' : 'Loadout Objetivo';
    super(`Error en ${etiqueta}: ${detalle}`);
    this.name = 'LoadoutValidationError';
    this.campo = campo;
  }
}

export type Arma3ArmaItem =
  | [
      classname?: string,
      muzzle?: string,
      pointer?: string,
      optic?: string,
      primaryMag?: [string, number] | [],
      secondaryMag?: [string, number] | [],
      bipod?: string,
    ]
  | [];

export type Arma3ItemSimple = [string, number];
export type Arma3ItemMunicion = [string, number, number];
export type Arma3ArmaAlmacenada = [Arma3ArmaItem, number];

export type Arma3ContenedorItem =
  | [classname: string, count: number, ...extra: unknown[]]
  | [weaponTuple: unknown[], count: number, ...extra: unknown[]]
  | unknown[];

export type Arma3Contenedor = [string, Arma3ContenedorItem[]] | [];

export type Arma3Asignados =
  | [string, string, string, string, string, string]
  | string[];

export type Arma3Loadout = [
  Arma3ArmaItem | unknown[], // 0: Primaria
  Arma3ArmaItem | unknown[], // 1: Lanzador / secundaria
  Arma3ArmaItem | unknown[], // 2: Pistola
  Arma3Contenedor,          // 3: Uniforme
  Arma3Contenedor,          // 4: Chaleco
  Arma3Contenedor,          // 5: Mochila
  string,                   // 6: Casco
  string,                   // 7: Gafas / Facewear
  Arma3ArmaItem | unknown[], // 8: Prismáticos
  Arma3Asignados | unknown[], // 9: Ítems asignados
];

export type Arma3LoadoutEnvuelto = [Arma3Loadout, unknown];

export interface LoadoutDesenvuelto {
  loadoutInterno: unknown[];
  envuelto: boolean;
  identidad: unknown;
}

/**
 * Elimina comentarios SQF (de línea `//` y de bloque `/* ... *\/`)
 * garantizando que los textos entre comillas dobles o simples no sean alterados.
 */
function eliminarComentariosSQF(codigo: string): string {
  let res = '';
  let i = 0;
  const n = codigo.length;
  let estado: 'fuera' | 'doble' | 'simple' = 'fuera';

  while (i < n) {
    const ch = codigo[i] ?? '';
    const next = i + 1 < n ? (codigo[i + 1] ?? '') : '';

    if (estado === 'fuera') {
      if (ch === '/' && next === '/') {
        i += 2;
        while (i < n && codigo[i] !== '\n' && codigo[i] !== '\r') {
          i++;
        }
        res += ' ';
      } else if (ch === '/' && next === '*') {
        i += 2;
        while (i < n && !(codigo[i] === '*' && i + 1 < n && codigo[i + 1] === '/')) {
          i++;
        }
        if (i < n) {
          i += 2;
        }
        res += ' ';
      } else if (ch === '"') {
        estado = 'doble';
        res += ch;
        i++;
      } else if (ch === "'") {
        estado = 'simple';
        res += ch;
        i++;
      } else {
        res += ch;
        i++;
      }
    } else if (estado === 'doble') {
      if (ch === '\\' && next) {
        res += ch + next;
        i += 2;
      } else if (ch === '"' && next === '"') {
        res += '""';
        i += 2;
      } else if (ch === '"') {
        estado = 'fuera';
        res += ch;
        i++;
      } else {
        res += ch;
        i++;
      }
    } else {
      // simple
      if (ch === '\\' && next) {
        res += ch + next;
        i += 2;
      } else if (ch === "'" && next === "'") {
        res += "''";
        i += 2;
      } else if (ch === "'") {
        estado = 'fuera';
        res += ch;
        i++;
      } else {
        res += ch;
        i++;
      }
    }
  }

  return res;
}

/**
 * Normaliza una cadena SQF / JSON de Arma 3:
 * - Elimina comentarios SQF (// y /* ... *\/) fuera de cadenas.
 * - Desempaqueta llamadas de función SQF ([player, ...] call BIS_fnc_setUnitLoadout / CBA_fnc_setLoadout).
 * - Desempaqueta comandos SQF directos (player setUnitLoadout [...]).
 * - Quita prefijos tipo `private _x =`, `params [...];`, o `_loadout =`.
 * - Desempaqueta comillas externas dobles de portapapeles (`"[ ... ]"`).
 * - Quita punto y coma final y espacios sobrantes.
 * - Sanea escapes de barras invertidas en rutas internas de Arma 3 (\a3\..., \z\...).
 * - Convierte constantes SQF (nil, objNull, grpNull, controlNull, configNull, etc.) a null.
 * - Convierte booleanos SQF (TRUE, FALSE) a true/false.
 * - Convierte comillas simples a comillas dobles válidas en JSON respetando secuencias de escape SQF.
 * - Corrige números decimales SQF sin cero inicial (.5 -> 0.5) y comas finales redundantes.
 */
export function normalizarCadenaLoadout(raw: string): string {
  // 1. Eliminar comentarios SQF preservando el interior de strings
  let texto = eliminarComentariosSQF(raw).trim();

  // 2. Limpieza preliminar de punto y coma final
  texto = texto.replace(/;+\s*$/, '').trim();

  // 3. Desenvolver llamadas de funciones SQF: [unit, loadout] call BIS_fnc_setUnitLoadout o CBA_fnc_setLoadout
  texto = texto.replace(
    /^\[\s*(?:player|this|_unit|[a-zA-Z_][a-zA-Z0-9_]*)\s*,\s*(\[[\s\S]*\])\s*\]\s*call\s+(?:BIS_fnc_setUnitLoadout|CBA_fnc_setLoadout)\s*$/i,
    '$1'
  ).trim();

  // 4. Desenvolver comandos directos: unit setUnitLoadout loadout
  texto = texto.replace(
    /^(?:player|this|_unit|[a-zA-Z_][a-zA-Z0-9_]*)\s+setUnitLoadout\s+(\[[\s\S]*\])\s*$/i,
    '$1'
  ).trim();

  // 5. Quitar prefijos tipo "params [...];", "private _x =", o "_loadout ="
  texto = texto
    .replace(/^(?:params\s*\[.*?\]\s*;\s*)?(?:private\s+)?[a-zA-Z_][a-zA-Z0-9_]*\s*=\s*/is, '')
    .trim();

  // 6. Quitar ";" final residual junto con espacios
  texto = texto.replace(/;+\s*$/, '').trim();

  // 7. Desenvolver comillas externas si el contenido es un string serializado de portapapeles
  if (texto.startsWith('"') && texto.endsWith('"') && texto.length >= 2) {
    try {
      const desescapado = JSON.parse(texto);
      if (typeof desescapado === 'string' && desescapado.trim().startsWith('[')) {
        texto = desescapado.trim();
      }
    } catch {
      const sqfUnquoted = texto.slice(1, -1).replace(/""/g, '"').trim();
      if (sqfUnquoted.startsWith('[')) {
        texto = sqfUnquoted;
      }
    }
  }

  // 8. Tokenizar para convertir comillas simples a dobles, sanear escapes de barras y reemplazar palabras clave
  const SQF_NULL_KEYWORDS = new Set([
    'nil',
    'objnull',
    'grpnull',
    'controlnull',
    'displaynull',
    'locationnull',
    'tasknull',
    'confignull',
    'scriptnull',
    'teammembernull',
  ]);

  let resultado = '';
  let i = 0;
  const n = texto.length;
  let estado: 'fuera' | 'doble' | 'simple' = 'fuera';

  while (i < n) {
    const ch = texto[i] ?? '';
    const next = i + 1 < n ? (texto[i + 1] ?? '') : '';

    if (estado === 'fuera') {
      if (ch === '"') {
        estado = 'doble';
        resultado += '"';
        i++;
      } else if (ch === "'") {
        estado = 'simple';
        resultado += '"';
        i++;
      } else if (ch === ',' && next) {
        // Omitir trailing commas en arrays: ej [1, 2, ]
        let j = i + 1;
        while (j < n && /\s/.test(texto[j] ?? '')) {
          j++;
        }
        const sigNoEspacio = texto[j] ?? '';
        if (sigNoEspacio === ']' || sigNoEspacio === '}') {
          i++; // Se omite la coma redundante
        } else {
          resultado += ',';
          i++;
        }
      } else if (ch === '.' && /[0-9]/.test(next)) {
        // Decimales SQF sin cero inicial (.75 -> 0.75)
        resultado += '0.';
        i++;
        while (i < n) {
          const c = texto[i];
          if (c && /[0-9]/.test(c)) {
            resultado += c;
            i++;
          } else {
            break;
          }
        }
      } else if (ch === '-' && next === '.' && i + 2 < n && /[0-9]/.test(texto[i + 2] ?? '')) {
        // Decimales SQF negativos sin cero inicial (-.75 -> -0.75)
        resultado += '-0.';
        i += 2;
        while (i < n) {
          const c = texto[i];
          if (c && /[0-9]/.test(c)) {
            resultado += c;
            i++;
          } else {
            break;
          }
        }
      } else if (/[a-zA-Z_]/.test(ch)) {
        let palabra = '';
        while (i < n) {
          const c = texto[i];
          if (c && /[a-zA-Z0-9_]/.test(c)) {
            palabra += c;
            i++;
          } else {
            break;
          }
        }
        const palabraLower = palabra.toLowerCase();
        if (SQF_NULL_KEYWORDS.has(palabraLower)) {
          resultado += 'null';
        } else if (palabraLower === 'true') {
          resultado += 'true';
        } else if (palabraLower === 'false') {
          resultado += 'false';
        } else {
          resultado += palabra;
        }
      } else {
        resultado += ch;
        i++;
      }
    } else if (estado === 'doble') {
      if (ch === '\\' && i + 1 < n) {
        const charEscape = texto[i + 1] ?? '';
        if (charEscape === '"') {
          resultado += '\\"';
          i += 2;
        } else if (charEscape === '\\') {
          resultado += '\\\\';
          i += 2;
        } else {
          // Rutas Arma 3 con barra simple (\a3\..., \data\bandage.paa)
          // Se escapa la barra a \\ para que JSON.parse interprete una barra literal sin transformar \b o \t en caracteres de control
          resultado += '\\\\' + charEscape;
          i += 2;
        }
      } else if (ch === '"' && next === '"') {
        // En SQF "" dentro de "..." representa una comilla doble escapada
        resultado += '\\"';
        i += 2;
      } else if (ch === '"') {
        estado = 'fuera';
        resultado += '"';
        i++;
      } else {
        resultado += ch;
        i++;
      }
    } else {
      // estado === 'simple'
      if (ch === '\\' && i + 1 < n) {
        const charEscape = texto[i + 1] ?? '';
        if (charEscape === "'") {
          resultado += "'";
          i += 2;
        } else if (charEscape === '\\') {
          resultado += '\\\\';
          i += 2;
        } else {
          resultado += '\\\\' + charEscape;
          i += 2;
        }
      } else if (ch === "'" && next === "'") {
        // En SQF '' dentro de '...' representa una comilla simple literal
        resultado += "'";
        i += 2;
      } else if (ch === '"') {
        resultado += '\\"';
        i++;
      } else if (ch === "'") {
        estado = 'fuera';
        resultado += '"';
        i++;
      } else {
        resultado += ch;
        i++;
      }
    }
  }

  return resultado.trim();
}

/**
 * Extrae y valida los 10 índices de un loadout (envuelto o sin envolver) sin mutar la entrada.
 */
export function desenvolverLoadout(
  entrada: unknown,
  campo: CampoLoadout
): LoadoutDesenvuelto {
  let valor: unknown = entrada;

  if (typeof entrada === 'string') {
    const normalizado = normalizarCadenaLoadout(entrada);
    if (!normalizado) {
      throw new LoadoutValidationError(campo, 'el contenido está vacío.');
    }
    try {
      valor = JSON.parse(normalizado);
    } catch {
      throw new LoadoutValidationError(
        campo,
        'formato inválido. Asegúrate de pegar un array de Arma 3 válido (corchetes y comillas).'
      );
    }
  } else {
    valor = structuredClone(entrada);
  }

  // Si tras parsear resultó ser un string que contiene un array serializado
  if (typeof valor === 'string' && valor.trim().startsWith('[')) {
    try {
      valor = JSON.parse(normalizarCadenaLoadout(valor));
    } catch {
      // Continuar con la validación estándar
    }
  }

  if (!Array.isArray(valor)) {
    throw new LoadoutValidationError(
      campo,
      'el formato debe ser un array de Arma 3.'
    );
  }

  // Detectar si viene envuelto como [loadout, identidad, ...]:
  // si tiene al menos 2 elementos y el primero es un array de 10 elementos.
  if (valor.length >= 2 && Array.isArray(valor[0])) {
    if (valor[0].length === 10) {
      return {
        loadoutInterno: structuredClone(valor[0]),
        envuelto: true,
        identidad: structuredClone(valor[1]),
      };
    }
    if (valor.length === 2) {
      throw new LoadoutValidationError(
        campo,
        `el loadout envuelto tiene ${valor[0].length} índices en lugar de los 10 requeridos.`
      );
    }
  }

  if (valor.length !== 10) {
    throw new LoadoutValidationError(
      campo,
      `se encontraron ${valor.length} índices; un loadout de Arma 3 debe tener exactamente 10 índices.`
    );
  }

  return {
    loadoutInterno: structuredClone(valor),
    envuelto: false,
    identidad: undefined,
  };
}

/**
 * Determina si un contenedor de Arma 3 (índice 3, 4 o 5) existe y tiene classname válido.
 * Un contenedor existente es ["classname", [ítems]]. Un contenedor inexistente es [].
 */
function esContenedorExistente(contenedor: unknown): contenedor is [string, unknown[]] {
  return (
    Array.isArray(contenedor) &&
    contenedor.length >= 1 &&
    typeof contenedor[0] === 'string' &&
    contenedor[0].trim().length > 0
  );
}

const REGEX_RADIO_TFAR_MODERNA = /^(TFAR_[A-Za-z0-9_]+)_\d+$/i;
const REGEX_RADIO_TFAR_LEGACY =
  /^(tf_(?:anprc152|anprc148jem|anprc154|fadak|pnr1000a|rf7800str|rt1523g|mr3000|anprc155|bussole|anarc210|anarc164|mr6000l)(?:_[A-Za-z0-9]+)*)_\d+$/i;
const REGEX_RADIO_ACRE2 = /^(ACRE_[A-Za-z0-9_]+)_ID_\d+$/i;

/**
 * Normaliza heurísticamente classnames instanciadas de radios TFAR y ACRE2
 * a su clase prototipo base, restringiendo el patrón legacy `tf_` exclusivamente
 * a prefijos reales de radios TFAR para evitar falsos positivos con equipamiento.
 */
export function normalizarClassnameRadio(classname: string): string {
  const limpio = classname.trim();
  if (!limpio) return classname;

  const matchTfarModerna = REGEX_RADIO_TFAR_MODERNA.exec(limpio);
  if (matchTfarModerna?.[1]) return matchTfarModerna[1];

  const matchTfarLegacy = REGEX_RADIO_TFAR_LEGACY.exec(limpio);
  if (matchTfarLegacy?.[1]) return matchTfarLegacy[1];

  const matchAcre = REGEX_RADIO_ACRE2.exec(limpio);
  if (matchAcre?.[1]) return matchAcre[1];

  return classname;
}

function normalizarEntradaContenedor(entrada: unknown): unknown {
  if (!Array.isArray(entrada) || entrada.length === 0) return entrada;
  const copia = structuredClone(entrada) as unknown[];
  const primero = copia[0];
  if (typeof primero === 'string' && primero.trim()) {
    copia[0] = normalizarClassnameRadio(primero);
  }
  return copia;
}

/**
 * Calcula la clave única de agrupación de un ítem de contenedor:
 * JSON.stringify([item[0], ...item.slice(2)])
 * Insensible a mayúsculas y minúsculas (Arma 3 case-insensitive classnames).
 */
export function calcularClaveItem(item: unknown[]): string {
  const normalizar = (val: unknown, esRaizItem: boolean): unknown => {
    if (typeof val === 'string') {
      const base = esRaizItem ? normalizarClassnameRadio(val) : val;
      return base.toLowerCase();
    }
    if (Array.isArray(val)) return val.map((v) => normalizar(v, false));
    return val;
  };
  return JSON.stringify([normalizar(item[0], true), ...item.slice(2)]);
}

/**
 * Extrae el nombre de clase legible de un ítem o arma almacenada dentro de un contenedor.
 */
export function extraerClassnameItem(item: unknown): string {
  if (Array.isArray(item) && item.length > 0) {
    const primer: unknown = item[0];
    if (typeof primer === 'string') return normalizarClassnameRadio(primer);
    if (Array.isArray(primer) && primer.length > 0 && typeof primer[0] === 'string') {
      return primer[0];
    }
    return JSON.stringify(primer);
  }
  if (typeof item === 'string') return normalizarClassnameRadio(item);
  return '';
}

const DEFINICION_CONTENEDORES: ReadonlyArray<{
  indice: 3 | 4 | 5;
  nombre: 'Uniforme' | 'Chaleco' | 'Mochila';
  prop: 'uniforme' | 'chaleco' | 'mochila';
}> = [
  { indice: 3, nombre: 'Uniforme', prop: 'uniforme' },
  { indice: 4, nombre: 'Chaleco', prop: 'chaleco' },
  { indice: 5, nombre: 'Mochila', prop: 'mochila' },
];

/**
 * Función pura que fusiona los ítems de los contenedores de un loadout base
 * en los contenedores de un loadout objetivo según las opciones indicadas.
 */
export function fusionarLoadouts(
  base: string | unknown[],
  objetivo: string | unknown[],
  opciones: OpcionesFusion = {}
): ResultadoFusion {
  const modo: ModoFusion = opciones.modo === 'reemplazar' ? 'reemplazar' : 'añadir';
  const usarUniforme = opciones.uniforme ?? true;
  const usarChaleco = opciones.chaleco ?? true;
  const usarMochila = opciones.mochila ?? true;
  const copiarCasco = opciones.copiarCasco ?? false;
  const copiarOtros = opciones.copiarOtros ?? false;

  const baseInfo = desenvolverLoadout(base, 'base');
  const objetivoInfo = desenvolverLoadout(objetivo, 'objetivo');

  const baseArr = baseInfo.loadoutInterno;
  const resultadoInterno = structuredClone(objetivoInfo.loadoutInterno);

  const resumen: string[] = [];
  const avisos: string[] = [];
  const informativos: string[] = [];
  const cambios: CambioItemDiff[] = [];

  const flagsContenedor: Record<'uniforme' | 'chaleco' | 'mochila', boolean> = {
    uniforme: usarUniforme,
    chaleco: usarChaleco,
    mochila: usarMochila,
  };

  for (const { indice, nombre, prop } of DEFINICION_CONTENEDORES) {
    if (!flagsContenedor[prop]) {
      continue;
    }

    const contBase = baseArr[indice];
    const contObjetivo = resultadoInterno[indice];

    // Regla: Si el contenedor objetivo es [] (no existe):
    // - En Mochila (5), si el base sí tiene mochila, se traslada la mochila completa (classname + ítems).
    // - En Uniforme (3) y Chaleco (4), o si el base tampoco tiene mochila, se omite con aviso.
    if (!esContenedorExistente(contObjetivo)) {
      if (indice === 5 && esContenedorExistente(contBase)) {
        const classnameBase = contBase[0].trim();
        const itemsBaseRaw = Array.isArray(contBase[1]) ? contBase[1] : [];
        const itemsFiltrados = structuredClone(itemsBaseRaw)
          .filter(
            (it: unknown): it is unknown[] =>
              Array.isArray(it) &&
              it.length >= 2 &&
              (typeof it[1] === 'number' ? it[1] : Number(it[1]) || 0) > 0
          )
          .map((it) => normalizarEntradaContenedor(it) as unknown[]);
        const tipoCambio = modo === 'reemplazar' ? 'reemplazado' : 'añadido';

        avisos.push(
          `Mochila (5): el loadout objetivo no llevaba mochila ([]); se trasladó la mochila completa "${classnameBase}" desde el loadout base.`
        );

        cambios.push({
          contenedor: 'Mochila',
          tipo: tipoCambio,
          clave: `__mochila_modelo__:${classnameBase.toLowerCase()}`,
          classname: classnameBase,
          cantidadAnterior: 0,
          cantidadNueva: 1,
          detalles: 'Mochila completa trasladada desde base',
        });

        let totalUnidades = 0;
        for (const item of itemsFiltrados) {
          const cantidadNueva =
            typeof item[1] === 'number' ? item[1] : Number(item[1]) || 0;
          totalUnidades += cantidadNueva;
          cambios.push({
            contenedor: 'Mochila',
            tipo: tipoCambio,
            clave: calcularClaveItem(item),
            classname: extraerClassnameItem(item),
            cantidadAnterior: 0,
            cantidadNueva,
            detalles:
              tipoCambio === 'reemplazado'
                ? `Trasladado (${cantidadNueva} ${cantidadNueva === 1 ? 'unidad' : 'unidades'})`
                : `Nuevo ítem (+${cantidadNueva})`,
          });
        }

        resultadoInterno[5] = [classnameBase, itemsFiltrados];

        if (itemsFiltrados.length === 0) {
          informativos.push(
            `Mochila (5): se trasladó "${classnameBase}" sin ítems (contenedor base vacío).`
          );
          resumen.push(`Mochila: trasladada "${classnameBase}" (vacía)`);
        } else {
          const txtUnidades =
            totalUnidades === 1 ? '1 unidad' : `${totalUnidades} unidades`;
          const txtEntradas =
            itemsFiltrados.length === 1
              ? '1 entrada'
              : `${itemsFiltrados.length} entradas`;
          resumen.push(
            `Mochila: trasladada "${classnameBase}" (${txtUnidades}, ${txtEntradas})`
          );
        }
        continue;
      }

      if (indice === 5) {
        avisos.push(
          'Mochila (5): omitida porque ni el loadout objetivo ni el loadout base tienen mochila ([]).'
        );
        resumen.push('Mochila: omitida (sin mochila en base ni objetivo)');
        continue;
      }

      avisos.push(
        `${nombre} (${indice}): omitido porque el loadout objetivo no tiene este contenedor ([]).`
      );
      resumen.push(`${nombre}: omitido (sin contenedor en objetivo)`);
      continue;
    }

    // Regla: Si el contenedor base es [] o no tiene ítems: no cambia nada y agrega un aviso informativo.
    if (!esContenedorExistente(contBase)) {
      informativos.push(
        `${nombre} (${indice}): sin cambios porque el loadout base no tiene este contenedor ([]).`
      );
      resumen.push(`${nombre}: sin cambios (contenedor base vacío)`);
      continue;
    }

    const itemsBaseRaw = Array.isArray(contBase[1]) ? contBase[1] : [];
    if (itemsBaseRaw.length === 0 && modo === 'añadir') {
      informativos.push(
        `${nombre} (${indice}): sin cambios porque el contenedor base no tiene ítems.`
      );
      resumen.push(`${nombre}: sin cambios (0 ítems en base)`);
      continue;
    }

    const classnameObjetivo = contObjetivo[0];
    const classnameBase = contBase[0].trim();
    const itemsObjetivoActuales = Array.isArray(contObjetivo[1])
      ? (structuredClone(contObjetivo[1]) as unknown[])
      : [];
    const itemsBaseClonados = structuredClone(itemsBaseRaw) as unknown[];

    if (modo === 'reemplazar') {
      const classnameEfectivo = indice === 5 ? classnameBase : classnameObjetivo;
      const cambioModeloMochila =
        indice === 5 &&
        classnameBase.toLowerCase() !== classnameObjetivo.trim().toLowerCase();

      if (cambioModeloMochila) {
        cambios.push({
          contenedor: 'Mochila',
          tipo: 'reemplazado',
          clave: `__mochila_modelo__:${classnameBase.toLowerCase()}`,
          classname: classnameBase,
          cantidadAnterior: 1,
          cantidadNueva: 1,
          detalles: `Modelo sustituido (${classnameObjetivo.trim()} -> ${classnameBase})`,
        });
      }

      let totalUnidades = 0;
      const clavesBase = new Set<string>();

      for (const item of itemsBaseClonados) {
        if (!Array.isArray(item) || item.length < 2) continue;
        const clave = calcularClaveItem(item);
        clavesBase.add(clave);
        const classname = extraerClassnameItem(item);
        const cantidadNueva = typeof item[1] === 'number' ? item[1] : Number(item[1]) || 0;
        if (cantidadNueva <= 0) continue;
        totalUnidades += cantidadNueva;

        // Comprobar si existía antes para reflejar cantidad anterior en el diff
        const itemPrevio = itemsObjetivoActuales.find(
          (it) => Array.isArray(it) && it.length >= 2 && calcularClaveItem(it) === clave
        );
        const cantidadAnterior = itemPrevio && Array.isArray(itemPrevio)
          ? (typeof itemPrevio[1] === 'number' ? itemPrevio[1] : Number(itemPrevio[1]) || 0)
          : undefined;

        cambios.push({
          contenedor: nombre,
          tipo: 'reemplazado',
          clave,
          classname,
          cantidadAnterior,
          cantidadNueva,
          detalles:
            cantidadAnterior !== undefined
              ? `Reemplazado (${cantidadAnterior} -> ${cantidadNueva})`
              : `Reemplazado (${cantidadNueva} ${cantidadNueva === 1 ? 'unidad' : 'unidades'})`,
        });
      }

      // Registrar ítems eliminados: estaban en el objetivo pero no en el base que los reemplaza
      for (const itemObj of itemsObjetivoActuales) {
        if (!Array.isArray(itemObj) || itemObj.length < 2) continue;
        const clave = calcularClaveItem(itemObj);
        if (!clavesBase.has(clave)) {
          const classname = extraerClassnameItem(itemObj);
          const cantidadAnterior =
            typeof itemObj[1] === 'number' ? itemObj[1] : Number(itemObj[1]) || 0;
          cambios.push({
            contenedor: nombre,
            tipo: 'eliminado',
            clave,
            classname,
            cantidadAnterior,
            cantidadNueva: 0,
            detalles: `Eliminado (-${cantidadAnterior} ${cantidadAnterior === 1 ? 'unidad' : 'unidades'})`,
          });
        }
      }

      const itemsFiltrados = itemsBaseClonados
        .filter(
          (it) =>
            Array.isArray(it) &&
            it.length >= 2 &&
            (typeof it[1] === 'number' ? it[1] : Number(it[1]) || 0) > 0
        )
        .map((it) => normalizarEntradaContenedor(it));

      resultadoInterno[indice] = [classnameEfectivo, itemsFiltrados];

      if (itemsFiltrados.length === 0) {
        if (cambioModeloMochila) {
          resumen.push(
            `Mochila: modelo "${classnameBase}" y contenedor vaciado (base sin ítems)`
          );
        } else if (itemsObjetivoActuales.length > 0) {
          resumen.push(`${nombre}: contenedor vaciado (base sin ítems)`);
        } else {
          informativos.push(
            `${nombre} (${indice}): sin cambios porque ambos contenedores ya estaban vacíos.`
          );
          resumen.push(`${nombre}: sin cambios (ya vacío)`);
        }
      } else {
        const txtUnidades =
          totalUnidades === 1
            ? '1 unidad establecida'
            : `${totalUnidades} unidades establecidas`;
        const txtEntradas =
          itemsFiltrados.length === 1
            ? '1 entrada reemplazada'
            : `${itemsFiltrados.length} entradas reemplazadas`;
        if (cambioModeloMochila) {
          resumen.push(
            `Mochila: modelo "${classnameBase}" (${txtUnidades}, ${txtEntradas})`
          );
        } else {
          resumen.push(`${nombre}: ${txtUnidades} (${txtEntradas})`);
        }
      }
    } else {
      // Modo AÑADIR
      let unidadesAnadidas = 0;
      let entradasSumadas = 0;
      let entradasNuevas = 0;

      for (const itemBase of itemsBaseClonados) {
        if (!Array.isArray(itemBase) || itemBase.length < 2) {
          continue;
        }

        const cantidadBase =
          typeof itemBase[1] === 'number' ? itemBase[1] : Number(itemBase[1]) || 0;
        if (cantidadBase <= 0) {
          continue;
        }

        const clave = calcularClaveItem(itemBase);
        const classname = extraerClassnameItem(itemBase);

        const indiceExistente = itemsObjetivoActuales.findIndex(
          (itemObj) =>
            Array.isArray(itemObj) &&
            itemObj.length >= 2 &&
            calcularClaveItem(itemObj) === clave
        );

        if (indiceExistente !== -1) {
          const entradaExistente = itemsObjetivoActuales[indiceExistente] as unknown[];
          if (typeof entradaExistente[0] === 'string' && entradaExistente[0].trim()) {
            entradaExistente[0] = normalizarClassnameRadio(entradaExistente[0]);
          }
          const cantidadActual =
            typeof entradaExistente[1] === 'number'
              ? entradaExistente[1]
              : Number(entradaExistente[1]) || 0;
          const cantidadNueva = cantidadActual + cantidadBase;
          entradaExistente[1] = cantidadNueva;
          entradasSumadas += 1;
          unidadesAnadidas += cantidadBase;

          const cambioExistente = cambios.find(
            (c) => c.contenedor === nombre && c.clave === clave
          );
          if (cambioExistente) {
            cambioExistente.cantidadNueva = cantidadNueva;
            cambioExistente.detalles = `+${cantidadNueva - (cambioExistente.cantidadAnterior ?? 0)} (anterior: ${cambioExistente.cantidadAnterior ?? 0})`;
          } else {
            cambios.push({
              contenedor: nombre,
              tipo: 'sumado',
              clave,
              classname,
              cantidadAnterior: cantidadActual,
              cantidadNueva,
              detalles: `+${cantidadBase} (anterior: ${cantidadActual})`,
            });
          }
        } else {
          itemsObjetivoActuales.push(normalizarEntradaContenedor(structuredClone(itemBase)));
          entradasNuevas += 1;
          unidadesAnadidas += cantidadBase;

          cambios.push({
            contenedor: nombre,
            tipo: 'añadido',
            clave,
            classname,
            cantidadAnterior: 0,
            cantidadNueva: cantidadBase,
            detalles: `Nuevo ítem (+${cantidadBase})`,
          });
        }
      }

      resultadoInterno[indice] = [classnameObjetivo, itemsObjetivoActuales];

      const txtUnidades =
        unidadesAnadidas === 1
          ? '1 unidad añadida'
          : `${unidadesAnadidas} unidades añadidas`;
      const txtSumadas =
        entradasSumadas === 1
          ? '1 entrada sumada'
          : `${entradasSumadas} entradas sumadas`;
      const txtNuevas =
        entradasNuevas === 1 ? '1 nueva' : `${entradasNuevas} nuevas`;

      resumen.push(`${nombre}: ${txtUnidades} (${txtSumadas}, ${txtNuevas})`);
    }
  }

  // Opciones extra: "Copiar casco (6)" y "Copiar otros (0,1,2,7,8,9)"
  if (copiarCasco) {
    const cascoAnterior =
      typeof resultadoInterno[6] === 'string' ? resultadoInterno[6].trim() : '';
    const cascoNuevo =
      typeof baseArr[6] === 'string' ? baseArr[6].trim() : '';
    resultadoInterno[6] = structuredClone(baseArr[6]);
    if (cascoAnterior.toLowerCase() !== cascoNuevo.toLowerCase()) {
      cambios.push({
        contenedor: 'Casco',
        tipo: cascoNuevo ? 'reemplazado' : 'eliminado',
        clave: `casco:${cascoNuevo.toLowerCase()}`,
        classname: cascoNuevo || cascoAnterior || '(Sin casco)',
        cantidadAnterior: cascoAnterior ? 1 : 0,
        cantidadNueva: cascoNuevo ? 1 : 0,
        detalles: `Slot 6: ${cascoAnterior || '(vacío)'} -> ${cascoNuevo || '(vacío)'}`,
      });
    }
    resumen.push('Casco (6): sustituido por el del loadout base');
  }

  if (copiarOtros) {
    const etiquetasSlotsOtros: Record<0 | 1 | 2 | 7 | 8 | 9, string> = {
      0: 'Arma primaria (Slot 0)',
      1: 'Lanzador / Secundaria (Slot 1)',
      2: 'Pistola (Slot 2)',
      7: 'Gafas / Facewear (Slot 7)',
      8: 'Prismáticos (Slot 8)',
      9: 'Ítems asignados (Slot 9)',
    };

    const describirSlotOtro = (idx: 0 | 1 | 2 | 7 | 8 | 9, valor: unknown): string => {
      if (idx === 7) {
        return typeof valor === 'string' && valor.trim() ? valor.trim() : '(vacío)';
      }
      if (idx === 9) {
        if (!Array.isArray(valor)) return '(vacío)';
        const lista = valor
          .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
          .map((v) => v.trim());
        return lista.length > 0 ? lista.join(', ') : '(vacío)';
      }
      if (Array.isArray(valor) && valor.length > 0 && typeof valor[0] === 'string' && valor[0].trim()) {
        return valor[0].trim();
      }
      return '(vacío)';
    };

    const otrosIndices = [0, 1, 2, 7, 8, 9] as const;
    for (const idx of otrosIndices) {
      const previo = resultadoInterno[idx];
      const copiado = structuredClone(baseArr[idx]);
      if (idx === 9 && Array.isArray(copiado)) {
        for (let j = 0; j < copiado.length; j++) {
          const elem = copiado[j];
          if (typeof elem === 'string' && elem.trim()) {
            copiado[j] = normalizarClassnameRadio(elem);
          }
        }
      } else if (
        (idx === 0 || idx === 1 || idx === 2 || idx === 8) &&
        Array.isArray(copiado) &&
        copiado.length > 0 &&
        typeof copiado[0] === 'string' &&
        copiado[0].trim()
      ) {
        copiado[0] = normalizarClassnameRadio(copiado[0]);
      }

      if (JSON.stringify(previo) !== JSON.stringify(copiado)) {
        const descPrev = describirSlotOtro(idx, previo);
        const descNuevo = describirSlotOtro(idx, copiado);
        const tieneNuevo = descNuevo !== '(vacío)';
        const tienePrevio = descPrev !== '(vacío)';
        cambios.push({
          contenedor: 'Armamento/Asignados',
          tipo: tieneNuevo ? 'reemplazado' : 'eliminado',
          clave: `slot_${idx}:${descNuevo.toLowerCase()}`,
          classname: tieneNuevo ? descNuevo : descPrev,
          cantidadAnterior: tienePrevio ? 1 : 0,
          cantidadNueva: tieneNuevo ? 1 : 0,
          detalles: `${etiquetasSlotsOtros[idx]}: ${descPrev} -> ${descNuevo}`,
        });
      }

      resultadoInterno[idx] = copiado;
    }
    resumen.push('Otros (0, 1, 2, 7, 8, 9): sustituidos por los del loadout base');
  }

  const resultadoFinal = objetivoInfo.envuelto
    ? [resultadoInterno, structuredClone(objetivoInfo.identidad)]
    : resultadoInterno;

  return {
    resultado: resultadoFinal,
    resumen,
    avisos,
    informativos,
    cambios,
  };
}

export type FormatoSalida = 'compacto' | 'formateado' | 'sqf' | 'sqfInit' | 'cfgRespawn';

/**
 * Genera la representación en texto de un loadout según el formato solicitado:
 * - 'compacto': JSON en una sola línea.
 * - 'formateado': JSON indentado a 2 espacios.
 * - 'sqf': Comando `[player, ...] call BIS_fnc_setUnitLoadout;`.
 * - 'sqfInit': Comando `this setUnitLoadout ...;` para campo Init en Eden 3DEN.
 * - 'cfgRespawn': Definición de clase para `CfgRespawnInventory` en description.ext.
 */
export function generarSalidaFormateada(
  resultado: unknown[],
  formato: FormatoSalida,
  nombreLoadout?: string
): string {
  if (formato === 'compacto') {
    return JSON.stringify(resultado);
  }

  if (formato === 'formateado') {
    return JSON.stringify(resultado, null, 2);
  }

  if (formato === 'sqf') {
    return `[player, ${JSON.stringify(resultado)}] call BIS_fnc_setUnitLoadout;`;
  }

  if (formato === 'sqfInit') {
    const loadout =
      Array.isArray(resultado) &&
      resultado.length >= 2 &&
      Array.isArray(resultado[0]) &&
      resultado[0].length === 10
        ? resultado[0]
        : resultado;
    return `this setUnitLoadout ${JSON.stringify(loadout)};`;
  }

  if (formato === 'cfgRespawn') {
    return generarCfgRespawn(resultado, nombreLoadout);
  }

  return JSON.stringify(resultado);
}

function escaparCadenaCfg(valor: string): string {
  return valor.replace(/[\r\n]+/g, '').replace(/"/g, '""');
}

function pushUnique(lista: string[], valor: string): void {
  const limpio = valor.trim();
  if (!limpio) return;
  const lower = limpio.toLowerCase();
  if (!lista.some((x) => x.toLowerCase() === lower)) {
    lista.push(limpio);
  }
}

function generarCfgRespawn(resultado: unknown[], nombreLoadout?: string): string {
  let loadout: unknown[] = resultado;
  if (
    Array.isArray(resultado) &&
    resultado.length >= 2 &&
    Array.isArray(resultado[0]) &&
    resultado[0].length === 10
  ) {
    loadout = resultado[0] as unknown[];
  }

  const rawNombre = (nombreLoadout || 'CustomLoadout').trim();
  let className = rawNombre.replace(/[^a-zA-Z0-9_]/g, '_') || 'CustomLoadout';
  if (/^\d/.test(className)) {
    className = `Loadout_${className}`;
  }
  const displayName = escaparCadenaCfg(rawNombre || 'Custom Loadout');

  if (!Array.isArray(loadout) || loadout.length < 10) {
    return [
      'class CfgRespawnInventory',
      '{',
      `    class ${className}`,
      '    {',
      `        displayName = "${displayName}";`,
      '        role = "Default";',
      '    };',
      '};',
    ].join('\n');
  }

  const weapons: string[] = [];
  const magazines: string[] = [];
  const items: string[] = [];
  const linkedItems: string[] = [];
  let uniformClass = '';
  let backpackClass = '';

  const procesarArma = (armaData: unknown) => {
    if (!Array.isArray(armaData) || armaData.length === 0) return;
    const [wClass, muzzle, laser, optic, primaryMag, secondaryMag, bipod] = armaData;

    if (typeof wClass === 'string' && wClass.trim()) {
      pushUnique(weapons, wClass);
    }
    if (typeof muzzle === 'string' && muzzle.trim()) {
      pushUnique(linkedItems, muzzle);
    }
    if (typeof laser === 'string' && laser.trim()) {
      pushUnique(linkedItems, laser);
    }
    if (typeof optic === 'string' && optic.trim()) {
      pushUnique(linkedItems, optic);
    }
    if (typeof bipod === 'string' && bipod.trim()) {
      pushUnique(linkedItems, bipod);
    }
    if (
      Array.isArray(primaryMag) &&
      primaryMag.length >= 1 &&
      typeof primaryMag[0] === 'string' &&
      primaryMag[0].trim()
    ) {
      magazines.push(primaryMag[0].trim());
    }
    if (
      Array.isArray(secondaryMag) &&
      secondaryMag.length >= 1 &&
      typeof secondaryMag[0] === 'string' &&
      secondaryMag[0].trim()
    ) {
      magazines.push(secondaryMag[0].trim());
    }
  };

  // 0: Arma primaria
  procesarArma(loadout[0]);
  // 1: Arma secundaria (lanzador)
  procesarArma(loadout[1]);
  // 2: Pistola
  procesarArma(loadout[2]);

  // 8: Prismáticos / Telémetro / Herramienta óptica
  // En CfgRespawnInventory de Bohemia Interactive, los prismáticos pertenecen a linkedItems[]
  const procesarPrismaticos = (binocData: unknown) => {
    if (!Array.isArray(binocData) || binocData.length === 0) return;
    const [bClass, , , , primaryMag] = binocData;
    if (typeof bClass === 'string' && bClass.trim()) {
      pushUnique(linkedItems, bClass);
    }
    if (
      Array.isArray(primaryMag) &&
      primaryMag.length >= 1 &&
      typeof primaryMag[0] === 'string' &&
      primaryMag[0].trim()
    ) {
      magazines.push(primaryMag[0].trim());
    }
  };
  procesarPrismaticos(loadout[8]);

  // 3: Uniforme
  const contUniforme = loadout[3];
  if (
    Array.isArray(contUniforme) &&
    contUniforme.length >= 1 &&
    typeof contUniforme[0] === 'string'
  ) {
    uniformClass = contUniforme[0].trim();
  }

  // 4: Chaleco
  const contChaleco = loadout[4];
  if (
    Array.isArray(contChaleco) &&
    contChaleco.length >= 1 &&
    typeof contChaleco[0] === 'string' &&
    contChaleco[0].trim()
  ) {
    pushUnique(linkedItems, contChaleco[0]);
  }

  // 5: Mochila
  const contMochila = loadout[5];
  if (
    Array.isArray(contMochila) &&
    contMochila.length >= 1 &&
    typeof contMochila[0] === 'string'
  ) {
    backpackClass = contMochila[0].trim();
  }

  // 6: Casco
  if (typeof loadout[6] === 'string' && loadout[6].trim()) {
    pushUnique(linkedItems, loadout[6]);
  }

  // 7: Gafas / Facewear
  if (typeof loadout[7] === 'string' && loadout[7].trim()) {
    pushUnique(linkedItems, loadout[7]);
  }

  // 9: Items asignados
  if (Array.isArray(loadout[9])) {
    for (const item of loadout[9]) {
      if (typeof item === 'string' && item.trim()) {
        pushUnique(linkedItems, normalizarClassnameRadio(item));
      }
    }
  }

  // Contenido de los contenedores (Uniforme 3, Chaleco 4, Mochila 5)
  const procesarContenedorItems = (contData: unknown) => {
    if (!Array.isArray(contData) || contData.length < 2 || !Array.isArray(contData[1])) return;
    for (const entrada of contData[1]) {
      if (!Array.isArray(entrada) || entrada.length === 0) continue;
      const [itemRaw, countRaw, ammo] = entrada;
      const count =
        typeof countRaw === 'number' && countRaw > 0 ? Math.floor(countRaw) : 1;

      if (typeof itemRaw === 'string' && itemRaw.trim()) {
        const itemNombre = normalizarClassnameRadio(itemRaw.trim());
        // Si tiene 3er argumento de munición o coincide con nomenclatura de cargadores -> magazines
        const esMag = ammo !== undefined || /_mag(?:azine)?$/i.test(itemNombre);
        for (let c = 0; c < count; c++) {
          if (esMag) {
            magazines.push(itemNombre);
          } else {
            items.push(itemNombre);
          }
        }
      } else if (Array.isArray(itemRaw)) {
        // Arma almacenada en contenedor: en CfgRespawnInventory se registra el classname como ítem
        if (itemRaw.length > 0 && typeof itemRaw[0] === 'string' && itemRaw[0].trim()) {
          items.push(itemRaw[0].trim());
        }
      }
    }
  };

  procesarContenedorItems(loadout[3]);
  procesarContenedorItems(loadout[4]);
  procesarContenedorItems(loadout[5]);

  const formatearArrayConfig = (nombre: string, lista: string[]): string => {
    if (lista.length === 0) {
      return `        ${nombre}[] = {};`;
    }
    const elementos = lista.map((elem) => `            "${escaparCadenaCfg(elem)}"`).join(',\n');
    return `        ${nombre}[] = {\n${elementos}\n        };`;
  };

  const lineas: string[] = [
    'class CfgRespawnInventory',
    '{',
    `    class ${className}`,
    '    {',
    `        displayName = "${displayName}";`,
    '        role = "Default";',
    formatearArrayConfig('weapons', weapons),
    formatearArrayConfig('magazines', magazines),
    formatearArrayConfig('items', items),
    formatearArrayConfig('linkedItems', linkedItems),
    `        uniformClass = "${escaparCadenaCfg(uniformClass)}";`,
    `        backpack = "${escaparCadenaCfg(backpackClass)}";`,
    '    };',
    '};',
  ];

  return lineas.join('\n');
}
