import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fusionarLoadouts,
  LoadoutValidationError,
  calcularClaveItem,
  extraerClassnameItem,
  normalizarCadenaLoadout,
  normalizarClassnameRadio,
  desenvolverLoadout,
  generarSalidaFormateada,
} from './fusionarLoadouts';

function crearLoadoutBasePrueba(): unknown[] {
  return [
    ['arifle_MX_F', '', 'acc_pointer_IR', 'optic_Aco', ['30Rnd_65x39_caseless_mag', 30], [], ''],
    [],
    ['hgun_P07_F', '', '', '', ['16Rnd_9x21_Mag', 16], [], ''],
    [
      'U_B_CombatUniform_mcam',
      [
        ['FirstAidKit', 2],
        ['Chemlight_green', 1, 1],
      ],
    ],
    [
      'V_PlateCarrier1_rgr',
      [
        ['30Rnd_65x39_caseless_mag', 1, 30],
        ['HandGrenade', 1, 1],
        ['SmokeShell', 1, 1],
      ],
    ],
    [
      'B_AssaultPack_mcamo',
      [
        [['hgun_P07_F', '', '', '', ['16Rnd_9x21_Mag', 16], [], ''], 1],
        ['30Rnd_65x39_caseless_mag', 2, 20], // cargador parcial (20 balas)
      ],
    ],
    'H_HelmetB',
    'G_Combat',
    ['Binocular', '', '', '', [], [], ''],
    ['ItemMap', 'ItemGPS', 'ItemRadio', 'ItemCompass', 'ItemWatch', 'NVGoggles'],
  ];
}

function crearLoadoutObjetivoPrueba(): unknown[] {
  return [
    ['arifle_SPAR_01_blk_F', '', '', '', ['30Rnd_556x45_Stanag', 30], [], ''],
    [],
    [],
    [
      'U_B_CTRG_1',
      [
        ['FirstAidKit', 1],
      ],
    ],
    [
      'V_PlateCarrier2_rgr',
      [
        ['30Rnd_65x39_caseless_mag', 2, 30],
      ],
    ],
    [
      'B_Kitbag_rgr',
      [
        ['30Rnd_65x39_caseless_mag', 1, 30],
      ],
    ],
    'H_HelmetSpecB',
    'G_Tactical_Clear',
    [],
    ['ItemMap', '', 'ItemRadio', 'ItemCompass', 'ItemWatch', ''],
  ];
}

test('modo AÑADIR conserva classname del objetivo, suma claves iguales y añade nuevas al final', () => {
  const base = crearLoadoutBasePrueba();
  const objetivo = crearLoadoutObjetivoPrueba();

  const { resultado, resumen, avisos, cambios } = fusionarLoadouts(base, objetivo);

  assert.equal(avisos.length, 0);

  // Uniforme (3): conserva 'U_B_CTRG_1', FirstAidKit pasa de 1 a 3, Chemlight_green se añade al final
  assert.deepEqual(resultado[3], [
    'U_B_CTRG_1',
    [
      ['FirstAidKit', 3],
      ['Chemlight_green', 1, 1],
    ],
  ]);

  // Chaleco (4): conserva 'V_PlateCarrier2_rgr', suma 30Rnd_65x39_caseless_mag (2+1=3), añade HandGrenade y SmokeShell
  assert.deepEqual(resultado[4], [
    'V_PlateCarrier2_rgr',
    [
      ['30Rnd_65x39_caseless_mag', 3, 30],
      ['HandGrenade', 1, 1],
      ['SmokeShell', 1, 1],
    ],
  ]);

  assert.ok(
    resumen.includes('Chaleco: 3 unidades añadidas (1 entrada sumada, 2 nuevas)')
  );

  // Mochila (5): el cargador de 20 balas NO se suma al de 30 balas porque difiere munición en la clave
  assert.deepEqual(resultado[5], [
    'B_Kitbag_rgr',
    [
      ['30Rnd_65x39_caseless_mag', 1, 30],
      [['hgun_P07_F', '', '', '', ['16Rnd_9x21_Mag', 16], [], ''], 1],
      ['30Rnd_65x39_caseless_mag', 2, 20],
    ],
  ]);

  // Verificar que el array de cambios diff se pobló detalladamente
  assert.ok(cambios.length > 0);

  const cambioFak = cambios.find(
    (c) => c.contenedor === 'Uniforme' && c.classname === 'FirstAidKit'
  );
  assert.ok(cambioFak);
  assert.equal(cambioFak.tipo, 'sumado');
  assert.equal(cambioFak.cantidadAnterior, 1);
  assert.equal(cambioFak.cantidadNueva, 3);

  const cambioChemlight = cambios.find(
    (c) => c.contenedor === 'Uniforme' && c.classname === 'Chemlight_green'
  );
  assert.ok(cambioChemlight);
  assert.equal(cambioChemlight.tipo, 'añadido');
  assert.equal(cambioChemlight.cantidadAnterior, 0);
  assert.equal(cambioChemlight.cantidadNueva, 1);

  // No muta las entradas originales
  const chalecoObj = objetivo[4] as [string, [string, number, number][]];
  assert.equal(chalecoObj[1].length, 1);
  assert.equal(chalecoObj[1][0]?.[1], 2);
});

test('detecta loadouts envueltos [loadout, identidad] y conserva envoltorio e identidad del OBJETIVO', () => {
  const base = [crearLoadoutBasePrueba(), [['FaceBase', 'SpeakerBase']]];
  const identidadObjetivo = ['Barklem', 'Male01ENG', ''];
  const objetivoEnvuelto = [crearLoadoutObjetivoPrueba(), identidadObjetivo];

  const { resultado } = fusionarLoadouts(base, objetivoEnvuelto);

  assert.equal(resultado.length, 2);
  assert.ok(Array.isArray(resultado[0]));
  assert.equal((resultado[0] as unknown[]).length, 10);
  assert.deepEqual(resultado[1], identidadObjetivo);
});

test('parseo tolerante acepta private _x =, punto y coma final y comillas simples', () => {
  const baseStr = `  private _miLoadout = [['arifle_MX_F','','','',[], [], ''],[],[],['U_B_CombatUniform_mcam',[['FirstAidKit',2]]],[],[],'H_HelmetB','',[],['ItemMap','','','','','']];  `;
  const objStr = JSON.stringify(crearLoadoutObjetivoPrueba());

  const { resultado, avisos, informativos } = fusionarLoadouts(baseStr, objStr, {
    uniforme: true,
    chaleco: true,
    mochila: false,
  });

  // Uniforme se fusionó (1 + 2 = 3 FirstAidKit)
  assert.deepEqual(resultado[3], ['U_B_CTRG_1', [['FirstAidKit', 3]]]);
  // Chaleco del base era [] -> debe haber un mensaje en informativos y 0 en avisos
  assert.equal(avisos.length, 0);
  assert.equal(informativos.length, 1);
  assert.match(informativos[0] ?? '', /Chaleco/i);
});

test('modo REEMPLAZAR sustituye lista de ítems conservando classname del contenedor objetivo y registra diff reemplazado', () => {
  const base = crearLoadoutBasePrueba();
  const objetivo = crearLoadoutObjetivoPrueba();

  const { resultado, cambios } = fusionarLoadouts(base, objetivo, {
    modo: 'reemplazar',
    uniforme: false,
    chaleco: true,
    mochila: false,
  });

  assert.deepEqual(resultado[4], [
    'V_PlateCarrier2_rgr',
    [
      ['30Rnd_65x39_caseless_mag', 1, 30],
      ['HandGrenade', 1, 1],
      ['SmokeShell', 1, 1],
    ],
  ]);

  const cambiosChaleco = cambios.filter((c) => c.contenedor === 'Chaleco');
  assert.equal(cambiosChaleco.length, 3);
  assert.ok(cambiosChaleco.every((c) => c.tipo === 'reemplazado'));

  const magCambio = cambiosChaleco.find(
    (c) => c.classname === '30Rnd_65x39_caseless_mag'
  );
  assert.ok(magCambio);
  assert.equal(magCambio.cantidadAnterior, 2);
  assert.equal(magCambio.cantidadNueva, 1);
});

test('P2: en modo REEMPLAZAR sustituye el classname de mochila por el del base, manteniendo Uniforme y Chaleco del objetivo', () => {
  const base = crearLoadoutBasePrueba();
  const objetivo = crearLoadoutObjetivoPrueba();

  const { resultado, cambios, resumen } = fusionarLoadouts(base, objetivo, {
    modo: 'reemplazar',
    uniforme: true,
    chaleco: true,
    mochila: true,
  });

  // Uniforme y Chaleco conservan sus modelos del objetivo
  assert.equal((resultado[3] as [string, unknown[]])[0], 'U_B_CTRG_1');
  assert.equal((resultado[4] as [string, unknown[]])[0], 'V_PlateCarrier2_rgr');

  // Mochila sustituye su classname por el del base ('B_AssaultPack_mcamo') y sus ítems
  assert.deepEqual(resultado[5], base[5]);
  assert.ok(
    cambios.some(
      (c) =>
        c.contenedor === 'Mochila' &&
        c.tipo === 'reemplazado' &&
        c.classname === 'B_AssaultPack_mcamo' &&
        /B_Kitbag_rgr -> B_AssaultPack_mcamo/.test(c.detalles ?? '')
    )
  );
  assert.ok(resumen.some((r) => /Mochila: modelo "B_AssaultPack_mcamo"/i.test(r)));

  // En modo AÑADIR, Mochila conserva el classname del objetivo ('B_Kitbag_rgr')
  const resAdd = fusionarLoadouts(base, objetivo, {
    modo: 'añadir',
    uniforme: false,
    chaleco: false,
    mochila: true,
  });
  assert.equal((resAdd.resultado[5] as [string, unknown[]])[0], 'B_Kitbag_rgr');
});

test('P3: en modo REEMPLAZAR vacía contenedor objetivo cuando base tiene 0 ítems y registra eliminados', () => {
  const base = crearLoadoutBasePrueba();
  base[3] = ['U_B_CombatUniform_mcam', []];
  base[5] = ['B_FieldPack_cbr', []];
  const objetivo = crearLoadoutObjetivoPrueba();

  const { resultado, cambios, resumen } = fusionarLoadouts(base, objetivo, {
    modo: 'reemplazar',
    uniforme: true,
    chaleco: false,
    mochila: true,
  });

  // Uniforme conserva classname del objetivo y queda vacío
  assert.deepEqual(resultado[3], ['U_B_CTRG_1', []]);
  // Mochila toma el classname del base y queda vacía
  assert.deepEqual(resultado[5], ['B_FieldPack_cbr', []]);

  const elimUniforme = cambios.filter(
    (c) => c.contenedor === 'Uniforme' && c.tipo === 'eliminado'
  );
  assert.equal(elimUniforme.length, 1);
  assert.equal(elimUniforme[0]?.classname, 'FirstAidKit');

  const elimMochila = cambios.filter(
    (c) => c.contenedor === 'Mochila' && c.tipo === 'eliminado'
  );
  assert.equal(elimMochila.length, 1);
  assert.equal(elimMochila[0]?.classname, '30Rnd_65x39_caseless_mag');

  assert.ok(resumen.some((r) => /Uniforme: contenedor vaciado/i.test(r)));
  assert.ok(resumen.some((r) => /Mochila: modelo "B_FieldPack_cbr" y contenedor vaciado/i.test(r)));

  // En modo AÑADIR con base de 0 ítems, sigue sin cambios
  const resAdd = fusionarLoadouts(base, objetivo, {
    modo: 'añadir',
    uniforme: true,
    chaleco: false,
    mochila: false,
  });
  assert.deepEqual(resAdd.resultado[3], objetivo[3]);
  assert.equal(resAdd.informativos.length, 1);
});

test('omite uniforme o chaleco cuando el objetivo es [] y agrega aviso', () => {
  const base = crearLoadoutBasePrueba();
  const objetivo = crearLoadoutObjetivoPrueba();
  objetivo[4] = []; // sin chaleco en objetivo

  const { resultado, avisos } = fusionarLoadouts(base, objetivo, {
    uniforme: false,
    chaleco: true,
    mochila: false,
  });

  assert.deepEqual(resultado[4], []);
  assert.equal(avisos.length, 1);
  assert.match(avisos[0] ?? '', /Chaleco.*objetivo/i);
});

test('P1: traslada mochila completa del base cuando el objetivo no lleva mochila ([])', () => {
  const base = crearLoadoutBasePrueba();
  const objetivo = crearLoadoutObjetivoPrueba();
  objetivo[5] = []; // objetivo sin mochila

  const { resultado, avisos, resumen, cambios } = fusionarLoadouts(base, objetivo, {
    uniforme: false,
    chaleco: false,
    mochila: true,
    modo: 'añadir',
  });

  assert.deepEqual(resultado[5], base[5]);
  assert.equal(avisos.length, 1);
  assert.match(avisos[0] ?? '', /trasladó la mochila completa "B_AssaultPack_mcamo"/i);
  assert.ok(resumen.some((r) => /Mochila: trasladada "B_AssaultPack_mcamo"/i.test(r)));
  assert.ok(
    cambios.some((c) => c.contenedor === 'Mochila' && c.classname === 'B_AssaultPack_mcamo')
  );
  assert.ok(
    cambios.some((c) => c.contenedor === 'Mochila' && c.classname === '30Rnd_65x39_caseless_mag')
  );
});

test('P1: traslada mochila vacía cuando objetivo es [] y base tiene mochila sin ítems, y omite si ambos son []', () => {
  const baseConMochilaVacia = crearLoadoutBasePrueba();
  baseConMochilaVacia[5] = ['B_FieldPack_oli', []];
  const objetivoSinMochila = crearLoadoutObjetivoPrueba();
  objetivoSinMochila[5] = [];

  const resVacia = fusionarLoadouts(baseConMochilaVacia, objetivoSinMochila, {
    uniforme: false,
    chaleco: false,
    mochila: true,
  });
  assert.deepEqual(resVacia.resultado[5], ['B_FieldPack_oli', []]);
  assert.equal(resVacia.avisos.length, 1);
  assert.equal(resVacia.informativos.length, 1);

  const baseSinMochila = crearLoadoutBasePrueba();
  baseSinMochila[5] = [];
  const resAmbasVacias = fusionarLoadouts(baseSinMochila, objetivoSinMochila, {
    uniforme: false,
    chaleco: false,
    mochila: true,
  });
  assert.deepEqual(resAmbasVacias.resultado[5], []);
  assert.equal(resAmbasVacias.avisos.length, 1);
  assert.match(resAmbasVacias.avisos[0] ?? '', /ni el loadout objetivo ni el loadout base/i);
});

test('copiar casco (6) y copiar otros (0,1,2,7,8,9) sustituyen índices completos del objetivo', () => {
  const base = crearLoadoutBasePrueba();
  const objetivo = crearLoadoutObjetivoPrueba();

  const { resultado } = fusionarLoadouts(base, objetivo, {
    uniforme: false,
    chaleco: false,
    mochila: false,
    copiarCasco: true,
    copiarOtros: true,
  });

  assert.equal(resultado[6], 'H_HelmetB');
  assert.deepEqual(resultado[0], base[0]);
  assert.deepEqual(resultado[2], base[2]);
  assert.equal(resultado[7], 'G_Combat');
  assert.deepEqual(resultado[8], base[8]);
  assert.deepEqual(resultado[9], base[9]);
});

test('lanza LoadoutValidationError indicando cuál textarea falló (base u objetivo)', () => {
  const valido = JSON.stringify(crearLoadoutObjetivoPrueba());

  assert.throws(
    () => fusionarLoadouts('[1, 2, 3]', valido),
    (err: unknown) => {
      assert.ok(err instanceof LoadoutValidationError);
      assert.equal(err.campo, 'base');
      assert.match(err.message, /Loadout Base/);
      assert.match(err.message, /10 índices/);
      return true;
    }
  );

  assert.throws(
    () => fusionarLoadouts(valido, 'private _bad = [1, 2;'),
    (err: unknown) => {
      assert.ok(err instanceof LoadoutValidationError);
      assert.equal(err.campo, 'objetivo');
      assert.match(err.message, /Loadout Objetivo/);
      return true;
    }
  );
});

test('calcularClaveItem distingue cargadores con distinta munición y armas almacenadas', () => {
  const magLleno = ['30Rnd_65x39_caseless_mag', 2, 30];
  const magLlenoOtraCant = ['30Rnd_65x39_caseless_mag', 5, 30];
  const magParcial = ['30Rnd_65x39_caseless_mag', 2, 18];

  assert.equal(calcularClaveItem(magLleno), calcularClaveItem(magLlenoOtraCant));
  assert.notEqual(calcularClaveItem(magLleno), calcularClaveItem(magParcial));
});

test('extraerClassnameItem obtiene nombre de clase tanto de ítems planos como de armas anidadas', () => {
  assert.equal(extraerClassnameItem(['FirstAidKit', 2]), 'FirstAidKit');
  assert.equal(
    extraerClassnameItem([['arifle_MX_F', '', '', '', [], [], ''], 1]),
    'arifle_MX_F'
  );
  assert.equal(extraerClassnameItem('H_HelmetB'), 'H_HelmetB');
});

test('normalizarCadenaLoadout soporta comentarios de línea (//) y bloque (/* */)', () => {
  const sqfConComentarios = `
    // Comentario inicial
    /* Bloque
       multilínea de autoría */
    private _loadout = [
      ["arifle_MX_F", "", "", "", ["30Rnd_65x39_caseless_mag", 30], [], ""], // Arma primaria
      [],
      [],
      /* Comentario previo a contenedor */
      ["U_B_CombatUniform_mcam", [["FirstAidKit", 2]]],
      [],
      [],
      "H_HelmetB",
      "",
      [],
      ["ItemMap", "", "", "", "", ""]
    ]; // Fin de array
  `;

  const normalizado = normalizarCadenaLoadout(sqfConComentarios);
  const parsed = JSON.parse(normalizado);
  assert.ok(Array.isArray(parsed));
  assert.equal(parsed.length, 10);
  assert.equal(parsed[6], 'H_HelmetB');
  assert.deepEqual(parsed[3], ['U_B_CombatUniform_mcam', [['FirstAidKit', 2]]]);
});

test('normalizarCadenaLoadout preserva secuencias parecidas a comentarios dentro de strings', () => {
  const sqfConComentarioEnString = `
    [
      ["arifle_MX_F", "//no_comentario", "/*tampoco*/", "", [], [], ""],
      [], [], [], [], [], "", "", [], []
    ]
  `;
  const normalizado = normalizarCadenaLoadout(sqfConComentarioEnString);
  const parsed = JSON.parse(normalizado);
  assert.equal(parsed[0][1], '//no_comentario');
  assert.equal(parsed[0][2], '/*tampoco*/');
});

test('normalizarCadenaLoadout traduce palabras clave SQF (nil, objNull, ...) y booleanos a JSON válido', () => {
  const sqfConKeywords = `
    [
      ["arifle_MX_F", nil, objNull, grpNull, ["30Rnd_65x39_caseless_mag", 30], controlNull, displayNull],
      locationNull,
      taskNull,
      ["U_B_CombatUniform_mcam", [["ItemWatch", 1, TRUE], ["ItemCompass", 1, FALSE]]],
      [], [], "", "", [], []
    ]
  `;

  const normalizado = normalizarCadenaLoadout(sqfConKeywords);
  const parsed = JSON.parse(normalizado);

  assert.equal(parsed[0][1], null);
  assert.equal(parsed[0][2], null);
  assert.equal(parsed[0][3], null);
  assert.equal(parsed[0][5], null);
  assert.equal(parsed[0][6], null);
  assert.equal(parsed[1], null);
  assert.equal(parsed[2], null);
  assert.equal(parsed[3][1][0][2], true);
  assert.equal(parsed[3][1][1][2], false);
});

test('normalizarCadenaLoadout maneja mayúsculas/minúsculas en palabras clave y no altera substrings', () => {
  const sqfKeywordsMixtas = `
    [
      ["arifle_nil_test", NIL, ObjNull, True, False],
      [], [], [], [], [], "", "", [], []
    ]
  `;
  const normalizado = normalizarCadenaLoadout(sqfKeywordsMixtas);
  const parsed = JSON.parse(normalizado);
  assert.equal(parsed[0][0], 'arifle_nil_test');
  assert.equal(parsed[0][1], null);
  assert.equal(parsed[0][2], null);
  assert.equal(parsed[0][3], true);
  assert.equal(parsed[0][4], false);
});

test('generarSalidaFormateada produce formato compacto, formateado y SQF', () => {
  const loadout = crearLoadoutObjetivoPrueba();

  const compacto = generarSalidaFormateada(loadout, 'compacto');
  assert.equal(compacto, JSON.stringify(loadout));

  const formateado = generarSalidaFormateada(loadout, 'formateado');
  assert.equal(formateado, JSON.stringify(loadout, null, 2));

  const sqf = generarSalidaFormateada(loadout, 'sqf');
  assert.equal(sqf, `[player, ${JSON.stringify(loadout)}] call BIS_fnc_setUnitLoadout;`);

  const sqfInit = generarSalidaFormateada(loadout, 'sqfInit');
  assert.equal(sqfInit, `this setUnitLoadout ${JSON.stringify(loadout)};`);
});

test('P5: formato sqfInit desenvuelve loadouts [loadout, identidad] y soporta round-trip', () => {
  const base = crearLoadoutBasePrueba();
  const envuelto = [base, ['Face1', 'Speaker1']];

  const sqfInit = generarSalidaFormateada(envuelto, 'sqfInit');
  assert.equal(sqfInit, `this setUnitLoadout ${JSON.stringify(base)};`);

  const desenvuelto = desenvolverLoadout(sqfInit, 'base');
  assert.equal(desenvuelto.loadoutInterno.length, 10);
  assert.deepEqual(desenvuelto.loadoutInterno[3], base[3]);
});

test('generarSalidaFormateada produce CfgRespawnInventory válido para description.ext', () => {
  const loadout = crearLoadoutBasePrueba();

  const cfg = generarSalidaFormateada(loadout, 'cfgRespawn', 'Escuadra Alpha');

  assert.match(cfg, /class CfgRespawnInventory/);
  assert.match(cfg, /class Escuadra_Alpha/);
  assert.match(cfg, /displayName = "Escuadra Alpha";/);
  assert.match(cfg, /weapons\[\] = \{[\s\S]*"arifle_MX_F"[\s\S]*"hgun_P07_F"/);
  assert.match(cfg, /linkedItems\[\] = \{[\s\S]*"V_PlateCarrier1_rgr"[\s\S]*"H_HelmetB"[\s\S]*"ItemMap"/);
  assert.match(cfg, /uniformClass = "U_B_CombatUniform_mcam";/);
  assert.match(cfg, /backpack = "B_AssaultPack_mcamo";/);
  assert.match(cfg, /items\[\] = \{[\s\S]*"FirstAidKit"/);
});

test('generarSalidaFormateada soporta loadout envuelto [loadout, identidad] en cfgRespawn', () => {
  const base = crearLoadoutBasePrueba();
  const envuelto = [base, ['Face1', 'Voice1']];

  const cfg = generarSalidaFormateada(envuelto, 'cfgRespawn', 'Tirador');
  assert.match(cfg, /class Tirador/);
  assert.match(cfg, /uniformClass = "U_B_CombatUniform_mcam";/);
  assert.match(cfg, /weapons\[\]/);
});

// ==========================================
// NUEVOS TESTS DE ROBUSTEZ SQF (FASE 2)
// ==========================================

test('soporte de round-trip: reingesta con éxito la salida generada en formato SQF', () => {
  const loadout = crearLoadoutBasePrueba();
  const salidaSqf = generarSalidaFormateada(loadout, 'sqf');

  // Verificar que el SQF generado tiene el formato estándar
  assert.match(salidaSqf, /^\[player, .*\] call BIS_fnc_setUnitLoadout;$/);

  // Reingestar en desenvolverLoadout
  const desenvuelto = desenvolverLoadout(salidaSqf, 'base');
  assert.equal(desenvuelto.loadoutInterno.length, 10);
  assert.deepEqual(desenvuelto.loadoutInterno[0], loadout[0]);
  assert.deepEqual(desenvuelto.loadoutInterno[3], loadout[3]);

  // Reingestar directamente en fusionarLoadouts
  const res = fusionarLoadouts(salidaSqf, salidaSqf);
  assert.equal(res.resultado.length, 10);
  assert.equal(res.avisos.length, 0);
});

test('desempaqueta comandos SQF variados: this, player, _unit y call CBA_fnc_setLoadout', () => {
  const loadoutStr = JSON.stringify(crearLoadoutBasePrueba());

  const casos = [
    `[this, ${loadoutStr}] call BIS_fnc_setUnitLoadout;`,
    `[_unit, ${loadoutStr}] call BIS_fnc_setUnitLoadout`,
    `[player, ${loadoutStr}] call CBA_fnc_setLoadout;`,
    `player setUnitLoadout ${loadoutStr};`,
    `this setUnitLoadout ${loadoutStr}`,
    `_soldado setUnitLoadout ${loadoutStr};`,
  ];

  for (const caso of casos) {
    const desenvuelto = desenvolverLoadout(caso, 'objetivo');
    assert.equal(desenvuelto.loadoutInterno.length, 10);
    assert.equal(
      (desenvuelto.loadoutInterno[6] as string),
      'H_HelmetB'
    );
  }
});

test('sanea rutas internas de Arma 3 con barras invertidas simples sin crashear JSON.parse', () => {
  const loadoutConRutas = `[
    ["arifle_MX_F", "\\a3\\weapons_f\\acc\\acc_pointer_IR.p3d", "", "", [], [], ""],
    [], [],
    ["U_B_CombatUniform_mcam", [["\\a3\\characters_f\\data\\insignia.paa", 1], ["\\z\\ace\\addons\\medical\\data\\bandage.paa", 2]]],
    [], [],
    "H_HelmetB", "", [], ["ItemMap", "", "", "", "", ""]
  ]`;

  const desenvuelto = desenvolverLoadout(loadoutConRutas, 'base');
  assert.equal(desenvuelto.loadoutInterno.length, 10);

  const contUniforme = desenvuelto.loadoutInterno[3] as [string, [string, number][]];
  assert.equal(contUniforme[1][0]?.[0], '\\a3\\characters_f\\data\\insignia.paa');
  assert.equal(contUniforme[1][1]?.[0], '\\z\\ace\\addons\\medical\\data\\bandage.paa');
});

test('agrupación case-insensitive en calcularClaveItem suma ítems con mayúsculas/minúsculas diferentes', () => {
  const base = [
    [], [], [],
    ['U_B_CombatUniform_mcam', [['firstaidkit', 2]]],
    [], [], '', '', [], []
  ];
  const obj = [
    [], [], [],
    ['U_B_CombatUniform_mcam', [['FirstAidKit', 1]]],
    [], [], '', '', [], []
  ];

  const { resultado, cambios } = fusionarLoadouts(base, obj, { uniforme: true });
  const contUniforme = resultado[3] as [string, [string, number][]];

  // Debe sumar 1 + 2 = 3 en vez de crear dos entradas
  assert.equal(contUniforme[1].length, 1);
  assert.equal(contUniforme[1][0]?.[1], 3);

  assert.equal(cambios.length, 1);
  assert.equal(cambios[0]?.tipo, 'sumado');
  assert.equal(cambios[0]?.cantidadNueva, 3);
});

test('modo REEMPLAZAR registra tipo eliminado en CambioItemDiff para ítems que desaparecen del objetivo', () => {
  const base = [
    [], [], [],
    ['U_B_CombatUniform_mcam', [['FirstAidKit', 2]]],
    [], [], '', '', [], []
  ];
  const obj = [
    [], [], [],
    [
      'U_B_CombatUniform_mcam',
      [
        ['FirstAidKit', 1],
        ['ItemRadio', 1],
        ['SmokeShell', 2, 1]
      ]
    ],
    [], [], '', '', [], []
  ];

  const { resultado, cambios } = fusionarLoadouts(base, obj, {
    modo: 'reemplazar',
    uniforme: true,
  });

  const contUniforme = resultado[3] as [string, [string, number][]];
  assert.equal(contUniforme[1].length, 1);
  assert.equal(contUniforme[1][0]?.[0], 'FirstAidKit');
  assert.equal(contUniforme[1][0]?.[1], 2);

  // Debe haber 1 reemplazado (FirstAidKit) y 2 eliminados (ItemRadio, SmokeShell)
  const reemplazados = cambios.filter((c) => c.tipo === 'reemplazado');
  const eliminados = cambios.filter((c) => c.tipo === 'eliminado');

  assert.equal(reemplazados.length, 1);
  assert.equal(eliminados.length, 2);

  const radioEliminado = eliminados.find((c) => c.classname === 'ItemRadio');
  assert.ok(radioEliminado);
  assert.equal(radioEliminado.cantidadAnterior, 1);
  assert.equal(radioEliminado.cantidadNueva, 0);
  assert.match(radioEliminado.detalles ?? '', /Eliminado/);
});

test('desempaqueta cadenas envueltas en comillas dobles procedentes de portapapeles str(getUnitLoadout)', () => {
  const arrayLimpio = JSON.stringify(crearLoadoutBasePrueba());
  const strClipboard = JSON.stringify(arrayLimpio); // string entrecomillado

  const desenvuelto = desenvolverLoadout(strClipboard, 'base');
  assert.equal(desenvuelto.loadoutInterno.length, 10);
  assert.equal(desenvuelto.loadoutInterno[6], 'H_HelmetB');
});

test('CfgRespawnInventory coloca prismáticos (slot 8) en linkedItems[] y no en weapons[]', () => {
  const loadout = [
    ['arifle_MX_F', '', '', '', [], [], ''],
    [], [],
    ['U_B_CombatUniform_mcam', []],
    [], [], '', '',
    ['Rangefinder', '', '', '', ['Laserbatteries', 1], [], ''],
    ['ItemMap', '', '', '', '', '']
  ];

  const cfg = generarSalidaFormateada(loadout, 'cfgRespawn', 'Scout');

  // Rangefinder debe estar en linkedItems
  assert.match(cfg, /linkedItems\[\] = \{[\s\S]*"Rangefinder"/);
  // weapons[] no debe incluir Rangefinder
  assert.match(cfg, /weapons\[\] = \{\s*"arifle_MX_F"\s*\};/);
  // La batería del telémetro debe estar en magazines[]
  assert.match(cfg, /magazines\[\] = \{[\s\S]*"Laserbatteries"/);
});

test('P6: CfgRespawnInventory prefija Loadout_ en nombres numéricos, escapa comillas/CR/LF y deduplica weapons/linkedItems', () => {
  const loadout = [
    ['arifle_MX_F', '', 'acc_pointer_IR', 'optic_Aco', [], [], ''],
    ['arifle_MX_F', '', '', '', [], [], ''],
    ['hgun_P07_F', '', 'acc_pointer_IR', '', [], [], ''],
    ['U_B_CombatUniform_mcam', [['FirstAidKit', 2]]],
    ['V_PlateCarrier1_rgr', []],
    ['B_AssaultPack_mcamo', []],
    'H_HelmetB',
    'G_Combat',
    [],
    ['ItemMap', 'ItemMap', 'H_HelmetB'],
  ];

  const cfg = generarSalidaFormateada(
    loadout,
    'cfgRespawn',
    '1st "Alpha"\r\nSquad'
  );

  assert.match(cfg, /class Loadout_1st__Alpha___Squad/);
  assert.match(cfg, /displayName = "1st ""Alpha""Squad";/);

  // Verificar deduplicación en weapons[] y linkedItems[]
  const weaponsMatches = cfg.match(/"arifle_MX_F"/g) ?? [];
  assert.equal(weaponsMatches.length, 1);
  const pointerMatches = cfg.match(/"acc_pointer_IR"/g) ?? [];
  assert.equal(pointerMatches.length, 1);
  const mapMatches = cfg.match(/"ItemMap"/g) ?? [];
  assert.equal(mapMatches.length, 1);
  // items[] sigue respetando cantidad (2 FirstAidKit)
  const fakMatches = cfg.match(/"FirstAidKit"/g) ?? [];
  assert.equal(fakMatches.length, 2);
});

test('normalizarCadenaLoadout soporta números decimales SQF sin cero inicial y comas finales redundantes', () => {
  const sqfDecimales = `[
    ["arifle_MX_F", "", "", "", [], [], ""],
    [], [],
    ["U_B_CombatUniform_mcam", [["ItemCompass", 1, .75], ["ItemWatch", 1, -.25], ]],
    [], [], "", "", [], []
  ]`;

  const norm = normalizarCadenaLoadout(sqfDecimales);
  const parsed = JSON.parse(norm);

  assert.equal(parsed[3][1][0][2], 0.75);
  assert.equal(parsed[3][1][1][2], -0.25);
});

test('soporta palabras clave SQF nulas adicionales: configNull, scriptNull, teamMemberNull', () => {
  const sqfNullExt = `[
    ["arifle_MX_F", configNull, scriptNull, teamMemberNull, [], [], ""],
    [], [], [], [], [], "", "", [], []
  ]`;

  const norm = normalizarCadenaLoadout(sqfNullExt);
  const parsed = JSON.parse(norm);

  assert.equal(parsed[0][1], null);
  assert.equal(parsed[0][2], null);
  assert.equal(parsed[0][3], null);
});

test('filtra defensivamente ítems con cantidad menor o igual a cero', () => {
  const base = [
    [], [], [],
    ['U_B_CombatUniform_mcam', [['FirstAidKit', 0], ['Medikit', -1], ['Chemlight_blue', 2]]],
    [], [], '', '', [], []
  ];
  const obj = [
    [], [], [],
    ['U_B_CombatUniform_mcam', []],
    [], [], '', '', [], []
  ];

  const { resultado, cambios } = fusionarLoadouts(base, obj, { uniforme: true });
  const contUniforme = resultado[3] as [string, [string, number][]];

  // Solo Chemlight_blue debe añadirse
  assert.equal(contUniforme[1].length, 1);
  assert.equal(contUniforme[1][0]?.[0], 'Chemlight_blue');
  assert.equal(contUniforme[1][0]?.[1], 2);

  assert.equal(cambios.length, 1);
  assert.equal(cambios[0]?.classname, 'Chemlight_blue');
});

test('P4: normalizarClassnameRadio normaliza instancias TFAR/ACRE2 sin alterar equipamiento TF_* no radio', () => {
  assert.equal(normalizarClassnameRadio('TFAR_anprc152_1'), 'TFAR_anprc152');
  assert.equal(normalizarClassnameRadio('TFAR_anprc148jem_24'), 'TFAR_anprc148jem');
  assert.equal(normalizarClassnameRadio('tf_anprc152_3'), 'tf_anprc152');
  assert.equal(normalizarClassnameRadio('tf_fadak_12'), 'tf_fadak');
  assert.equal(normalizarClassnameRadio('tf_rt1523g_big_2'), 'tf_rt1523g_big');
  assert.equal(normalizarClassnameRadio('ACRE_PRC152_ID_7'), 'ACRE_PRC152');
  assert.equal(normalizarClassnameRadio('ACRE_PRC343_ID_102'), 'ACRE_PRC343');

  // Falsos positivos que NO deben alterarse
  assert.equal(normalizarClassnameRadio('TF_Uniform_1'), 'TF_Uniform_1');
  assert.equal(normalizarClassnameRadio('TF_Vest_2'), 'TF_Vest_2');
  assert.equal(normalizarClassnameRadio('TF_Helmet_3'), 'TF_Helmet_3');
  assert.equal(normalizarClassnameRadio('ACE_fieldDressing'), 'ACE_fieldDressing');
  assert.equal(normalizarClassnameRadio('U_B_CombatUniform_mcam'), 'U_B_CombatUniform_mcam');
});

test('P4: fusión y exportación normalizan radios TFAR/ACRE2 y mantienen intactos ítems TF_Uniform_1 / TF_Vest_2', () => {
  const base = [
    [], [], [],
    ['U_B_CombatUniform_mcam', [['TFAR_anprc152_1', 1], ['TF_Uniform_1', 1]]],
    ['V_PlateCarrier1_rgr', [['ACRE_PRC152_ID_4', 1], ['TF_Vest_2', 1]]],
    [], '', '', [],
    ['ItemMap', 'ItemGPS', 'tf_anprc152_9', 'ItemCompass', 'ItemWatch', '']
  ];
  const obj = [
    [], [], [],
    ['U_B_CTRG_1', [['TFAR_anprc152_2', 1]]],
    ['V_PlateCarrier2_rgr', [['ACRE_PRC152_ID_9', 1]]],
    [], '', '', [],
    ['ItemMap', '', 'ItemRadio', 'ItemCompass', 'ItemWatch', '']
  ];

  const { resultado } = fusionarLoadouts(base, obj, {
    uniforme: true,
    chaleco: true,
    mochila: false,
    copiarOtros: true,
  });

  // Se suman ambas instancias como clase prototipo y TF_Uniform_1 no se altera
  assert.deepEqual(resultado[3], [
    'U_B_CTRG_1',
    [
      ['TFAR_anprc152', 2],
      ['TF_Uniform_1', 1],
    ],
  ]);
  assert.deepEqual(resultado[4], [
    'V_PlateCarrier2_rgr',
    [
      ['ACRE_PRC152', 2],
      ['TF_Vest_2', 1],
    ],
  ]);
  assert.deepEqual(resultado[9], [
    'ItemMap',
    'ItemGPS',
    'tf_anprc152',
    'ItemCompass',
    'ItemWatch',
    '',
  ]);

  const cfg = generarSalidaFormateada(resultado, 'cfgRespawn', 'Comms');
  assert.match(cfg, /"tf_anprc152"/);
  assert.match(cfg, /"TFAR_anprc152"/);
  assert.match(cfg, /"TF_Uniform_1"/);
  assert.match(cfg, /"TF_Vest_2"/);
});

test('P7: registra cambios en VisorDiff para Casco (6) y Armamento/Asignados (0,1,2,7,8,9) cuando difieren', () => {
  const base = crearLoadoutBasePrueba();
  const objetivo = crearLoadoutObjetivoPrueba();

  const { cambios } = fusionarLoadouts(base, objetivo, {
    uniforme: false,
    chaleco: false,
    mochila: false,
    copiarCasco: true,
    copiarOtros: true,
  });

  const cambioCasco = cambios.find((c) => c.contenedor === 'Casco');
  assert.ok(cambioCasco);
  assert.equal(cambioCasco.tipo, 'reemplazado');
  assert.equal(cambioCasco.classname, 'H_HelmetB');
  assert.match(cambioCasco.detalles ?? '', /H_HelmetSpecB -> H_HelmetB/);

  const cambiosOtros = cambios.filter((c) => c.contenedor === 'Armamento/Asignados');
  // Difieren 0 (arifle), 2 (pistola), 7 (gafas), 8 (binoculares), 9 (asignados); slot 1 ambos son []
  assert.equal(cambiosOtros.length, 5);
  assert.ok(cambiosOtros.some((c) => /Slot 0/.test(c.detalles ?? '') && c.classname === 'arifle_MX_F'));
  assert.ok(cambiosOtros.some((c) => /Slot 8/.test(c.detalles ?? '') && c.classname === 'Binocular'));

  // Si casco es igual, no genera entrada innecesaria en Casco
  const objetivoMismoCasco = crearLoadoutObjetivoPrueba();
  objetivoMismoCasco[6] = 'H_HelmetB';
  const resIgual = fusionarLoadouts(base, objetivoMismoCasco, {
    uniforme: false,
    chaleco: false,
    mochila: false,
    copiarCasco: true,
    copiarOtros: false,
  });
  assert.equal(resIgual.cambios.filter((c) => c.contenedor === 'Casco').length, 0);
});
