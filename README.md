# Loadout Fusion Tool — Arma 3

[![Live Demo](https://img.shields.io/badge/demo-GitHub%20Pages-success.svg)](https://touristicasp44.github.io/Loadout-Fusion-Tool-Arma-3/)
[![Release](https://img.shields.io/badge/version-1.2.0-blue.svg)](CHANGELOG.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![CI Build & Test](https://github.com/TouristicAsp44/Loadout-Fusion-Tool-Arma-3/actions/workflows/ci.yml/badge.svg)](https://github.com/TouristicAsp44/Loadout-Fusion-Tool-Arma-3/actions/workflows/ci.yml)
[![Arma 3 SQF Compatible](https://img.shields.io/badge/Arma%203-v2.16%2B%20Compatible-007acc.svg)](https://community.bistudio.com/wiki/Arma_3:_Loadout_Format)
[![React](https://img.shields.io/badge/React-19.0-61dafb.svg)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4.0-38bdf8.svg)](https://tailwindcss.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6.svg)](https://www.typescriptlang.org/)
[![Offline First](https://img.shields.io/badge/Network-100%25%20Offline%20%2F%20Standalone-brightgreen.svg)](#-arquitectura-100-plug--play-y-offline)

> 🚀 **Acceso Inmediato en la Web (Cero Instalación):** Puedes utilizar la herramienta directamente en tu navegador sin instalar nada en [https://touristicasp44.github.io/Loadout-Fusion-Tool-Arma-3/](https://touristicasp44.github.io/Loadout-Fusion-Tool-Arma-3/).

Herramienta web táctica diseñada para **transferir, sumar o reemplazar el inventario interno de uniformes, chalecos y mochilas entre dos loadouts de Arma 3**, preservando el modelo de uniforme y chaleco del objetivo (y conservando el modelo de mochila en modo Añadir, sustituyéndolo en Reemplazar o trasladando la mochila completa si el objetivo no lleva).

Calcula la fusión **en tiempo real**, proporciona un **Visor de Diferencias (Diff)** ítem por ítem con buscador instantáneo, admite arrastrar archivos `.sqf` o `.txt` o cargarlos mediante diálogo accesible, y exporta en 5 formatos estándar: JSON compacto, legible con sangría, scripts `BIS_fnc_setUnitLoadout`, comandos `this setUnitLoadout` para Init 3DEN y clases de reaparición `CfgRespawnInventory` para misiones.

---

## 🎯 ¿Por qué usar Loadout Fusion Tool?

Al editar misiones cooperativas o TvT en Arma 3, es común diseñar una distribución médica o logística estándar (Loadout Base) y necesitar aplicarla sobre soldados con diferentes camuflajes de facción o especialidades (Loadout Objetivo). 

Hacerlo manualmente en el editor o en el Arsenal Virtual de Bohemia Interactive toma horas y es propenso a errores de tipeo. **Loadout Fusion Tool resuelve este problema en segundos**, garantizando que las identidades, accesorios de armas, municiones cargadas y conteos sean exactamente los deseados.

---

## 🔒 Arquitectura 100% Plug & Play y Offline

Esta versión ha sido rediseñada para ser **completamente autónoma y standalone**:
- **Cero llamadas de red:** No realiza peticiones a APIs externas, CDNs ni servicios de telemetría.
- **Tipografía táctica de sistema:** Tipografías de alto rendimiento integradas localmente, eliminando solicitudes remotas a Google Fonts.
- **Sin necesidad de API Keys:** No requiere claves de Gemini, OpenAI ni configuración de servidores externos.
- **Persistencia local resiliente:** El historial se almacena en el `localStorage` del navegador mediante un sobre versionado (`version: 1`), con desalojo LRU automático ante límites de cuota y sincronización multi-pestaña en tiempo real.

---

## 🔄 Flujo de Fusión y Arquitectura

```mermaid
flowchart TD
    subgraph Inputs["1. Entradas del Usuario"]
        A["Loadout Base (Origen)<br/>Texto, .sqf o .txt"]
        B["Loadout Objetivo (Destino)<br/>Texto, .sqf o .txt"]
    end

    subgraph Parser["2. Normalizador Tolerante SQF"]
        C["Limpieza de comentarios (// y /* */)"]
        D["Desempaque de [unit] call BIS_fnc_setUnitLoadout"]
        E["Conversión de nil / objNull / booleans"]
        F["Saneamiento de rutas con barra invertida (\\a3\\)"]
        G["Desenvolvimiento [loadout, identidad]"]
        A --> C
        B --> C
        C --> D --> E --> F --> G
    end

    subgraph Core["3. Motor de Fusión Pura (fusionarLoadouts)"]
        H{"Opciones de Fusión"}
        I["Modo Añadir: Sumar cantidades y anexar"]
        J["Modo Reemplazar: Sustituir inventario"]
        K["Sustitución Directa: Casco (6) y Otros (0,1,2,7,8,9)"]
        G --> H
        H -->|Modo Añadir| I
        H -->|Modo Reemplazar| J
        H -->|Flags activos| K
    end

    subgraph Output["4. Presentación e Interacción"]
        L["VisorDiff con Búsqueda (Inspección de Cambios)"]
        M["5 Formatos de Exportación:<br/>Compacto / Formateado / SQF / Init 3DEN / CfgRespawn"]
        N["Historial Local Autónomo (Wrapper versionado + Sync)"]
        I --> L
        J --> L
        K --> L
        L --> M
        L --> N
    end
```

---

## 🧩 Tabla de Compatibilidad SQF

| Ecosistema / Mod | Nivel de Soporte | Notas y Particularidades |
| :--- | :---: | :--- |
| **Arma 3 Vanilla** | **100% Nativo** | Matriz canónica de 10 índices (`getUnitLoadout` / `setUnitLoadout`). |
| **ACE3 Medical / Logística** | **Compatible** | Gestiona torniquetes, vendajes, plasma, Kestrel, MicroDAGR y tapones auditivos sin perder conteos ni metadatos. |
| **RHS (AFRF, USAF, GREF, SAF)** | **Compatible** | Preserva cargadores con capacidades desiguales (ej. 20 vs 30 balas) como entradas separadas. Mantiene accesorios de armas y rieles. |
| **CUP Weapons / Units** | **Compatible** | Soporta mochilas complejas, radios de facción y classnames con prefijos comunitarios. |
| **TFAR / ACRE2 (Radios)** | **Compatible** | Normaliza classnames instanciadas (`TFAR_*_N`, prefijos reales de radio `tf_*_N` y `ACRE_*_ID_N`) a su clase prototipo al fusionar y exportar, sin alterar equipamiento de facción como `TF_Uniform_1` o `TF_Vest_2`. |
| **Loadouts Envueltos** | **100% Nativo** | Formatos `[loadout, identidad]`. Conserva la identidad visual, rostro y voz del loadout objetivo. |
| **Scripts SQF / Init** | **100% Tolerante** | Acepta declaraciones con `private _loadout = ...;`, `params ["_unit"];`, `[player, ...] call BIS_fnc_setUnitLoadout;` y comillas simples. |

---

## ⚡ Inicio Rápido

### Requisitos del Sistema
* [Node.js](https://nodejs.org/) v20.11.0 o superior.
* Gestor de paquetes: `npm`, `pnpm` o `yarn`.

### Instalación y Ejecución en 3 Pasos

```bash
# 1. Clonar el repositorio
git clone https://github.com/TouristicAsp44/Loadout-Fusion-Tool-Arma-3.git
cd Loadout-Fusion-Tool-Arma-3

# 2. Instalar dependencias
npm ci

# 3. Iniciar el servidor de desarrollo local
npm run dev
```

La aplicación estará lista en `http://localhost:3000`.

### Scripts Disponibles en `package.json`

| Comando | Descripción |
| :--- | :--- |
| `npm run dev` | Inicia el servidor de desarrollo Vite con hot reload en `http://localhost:3000`. |
| `npm run build` | Compila la aplicación estática optimizada en la carpeta `dist/` con chunks segregados. |
| `npm run preview` | Previsualiza localmente el build de producción. |
| `npm run typecheck` | Ejecuta la verificación estricta de tipos de TypeScript (`tsc --noEmit`). |
| `npm test` | Ejecuta los 46 tests unitarios con el test runner nativo de Node.js y tsx. |
| `npm run test:watch` | Ejecuta la suite de pruebas en modo observación continua. |
| `npm run clean` | Elimina la carpeta `dist/` de compilaciones anteriores. |

---

## 💻 Integración con IDEs (VS Code y Antigravity IDE)

El repositorio incluye configuración predeterminada en `.vscode/`:
- **Tareas Automatizadas (<kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>B</kbd>):** Tarea de build y verificación por defecto (`npm run build`).
- **Depuración Integrada (<kbd>F5</kbd>):**
  - **Launch Dev (Chrome / Edge):** Lanza el navegador y lo enlaza al servidor local en el puerto 3000.
  - **Run Unit Tests (Node.js):** Ejecuta la suite de tests unitarios permitiendo fijar breakpoints directamente en TypeScript.

---

## 📖 Guía de Uso Paso a Paso

1. **Ingresar Loadouts:**
   * Pega la matriz SQF en los paneles **Loadout Base** (origen de provisiones) y **Loadout Objetivo** (unidad receptora).
   * También puedes **arrastrar y soltar** archivos `.sqf` o `.txt` sobre cada panel, o presionar **Cargar .sqf** para seleccionarlos mediante diálogo accesible.
   * Haz clic en **Cargar ejemplo** para familiarizarte con datos de prueba preconfigurados.
2. **Configurar el Modo de Operación:**
   * **Modo Añadir (Por Defecto):** Suma los ítems del base al objetivo. Si un ítem coincide en classname y munición restante, incrementa su cantidad. Si no existía, lo agrega al final respetando el orden.
   * **Modo Reemplazar:** Vierte el contenido del contenedor base en el objetivo, descartando lo que el objetivo tenía previamente en ese compartimento (si el contenedor base tiene 0 ítems, vacía el del objetivo). Uniforme y Chaleco conservan su modelo exterior; la Mochila toma el modelo del base.
3. **Seleccionar Contenedores:**
   * Marca o desmarca individualmente: **Uniforme [UNI] (3)**, **Chaleco [VST] (4)** y **Mochila [BPK] (5)** (si el objetivo no lleva mochila `[]`, la del base se traslada completa con aviso).
4. **Opciones Adicionales de Sustitución:**
   * **Copiar casco [HEL] (6):** Reemplaza el casco del objetivo por el del base.
   * **Copiar otros [WPN/ASN] (0, 1, 2, 7, 8, 9):** Transfiere armamento principal, lanzador, arma corta, gafas, prismáticos y herramientas asignadas.
5. **Inspeccionar con el Visor de Diferencias:**
   * Examina los cambios visuales con insignias tácticas de estado:
     * 🟢 **Añadido (+X):** Ítems nuevos incorporados al contenedor.
     * 🟡 **Sumado (de X a Y):** Ítems existentes cuya cantidad aumentó.
     * 🔴 **Eliminado (-X):** Ítems retirados al reemplazar o vaciar el contenedor.
     * 🔵 **Reemplazado:** Contenedores, modelos de mochila, casco o slots de armamento/asignados sustituidos.
   * Utiliza el buscador integrado en `VisorDiff` para filtrar ítems por nombre y las pestañas por categoría (`Uniforme`, `Chaleco`, `Mochila`, `Casco` y `Otros`).
6. **Seleccionar Formato y Copiar:**
   * Escoge entre **Compacto**, **Formateado**, **Script SQF**, **Init 3DEN** o **CfgRespawn**.
   * Pulsa **Copiar** para transferirlo directamente al portapapeles con confirmación accesible.

---

## ⌨️ Atajos de Teclado y Accesibilidad (a11y)

* **Navegación accesible (WCAG 2.1 AA):** Todos los botones, selectores y casillas cuentan con indicadores nítidos de `focus-visible`.
* <kbd>Tab</kbd> / <kbd>Shift</kbd> + <kbd>Tab</kbd>: Desplazamiento secuencial entre paneles y controles.
* <kbd>Espacio</kbd> / <kbd>Enter</kbd>: Conmutar opciones de fusión y activar botones de copiado y guardado.
* **Alertas por voz para lectores de pantalla:** Regiones dinámicas `aria-live="polite"` que notifican instantáneamente cuando el resultado ha sido copiado o si un contenedor fue omitido por no existir en el objetivo.
* **Soporte de movimiento reducido:** Respeta la directiva del sistema operativo `@media (prefers-reduced-motion: reduce)` deshabilitando transiciones agresivas.

---

## 📦 Formatos de Exportación Disponibles

### 1. Compacto (Línea Única)
Ideal para pegar en la consola de depuración del editor o en scripts de inicialización reducidos:
```sqf
[[["arifle_MX_F","","","",["30Rnd_65x39_caseless_mag",30],[],""],[],[],["U_B_CombatUniform_mcam",[["FirstAidKit",3],["30Rnd_65x39_caseless_mag",2,30]]],[],[],"H_HelmetB","",["Binocular","","","",[],[],""],["ItemMap","","ItemRadio","ItemCompass","ItemWatch",""]]]
```

### 2. Script SQF
Snippet listo para ejecutar en el evento `init.sqf` o en un trigger de misión:
```sqf
[player, [[...]]] call BIS_fnc_setUnitLoadout;
```

### 3. Init 3DEN
Sentencia directa para pegar en el campo **Init** de una unidad en el Editor Eden (3DEN):
```sqf
this setUnitLoadout [[...]];
```

### 4. CfgRespawnInventory
Estructura lista para insertar dentro del archivo `description.ext` de tu misión multijugador:
```cpp
class CfgRespawnInventory
{
    class CustomLoadout
    {
        displayName = "Custom Loadout";
        role = "Default";
        weapons[] = {
            "arifle_MX_F"
        };
        magazines[] = {
            "30Rnd_65x39_caseless_mag"
        };
        items[] = {
            "FirstAidKit"
        };
        linkedItems[] = {
            "H_HelmetB",
            "ItemMap",
            "ItemCompass",
            "ItemWatch"
        };
        uniformClass = "U_B_CombatUniform_mcam";
        backpack = "";
    };
};
```

---

## 🛠️ Solución de Problemas Frecuentes

> [!WARNING]
> **Capacidad Máxima del Contenedor:**  
> Esta herramienta es agnóstica a las capacidades máximas de masa en litros de Arma 3. Si agregas más cargadores o suministros de los que físicamente tolera un chaleco o uniforme, el motor de Arma 3 descartará silenciosamente el exceso al momento de importar el loadout en el juego. Verifica siempre la capacidad restante en el Arsenal.

> [!NOTE]
> **Avisos de Omisión y Traslado de Mochila (Amarillo):**  
> Si el loadout objetivo no lleva **Uniforme** o **Chaleco** (`[]`), la herramienta omite ese contenedor con un aviso preventivo sin crearlo. En **Mochila (5)**, si el objetivo no lleva mochila (`[]`) y el base sí, traslada la mochila completa del base (modelo e ítems) y muestra un aviso en el resumen; si ninguno de los dos lleva mochila, la omite con aviso.

> [!TIP]
> **Cargadores y Munición Variable:**  
> Dos cargadores con el mismo classname pero con diferente conteo de proyectiles (por ejemplo, `["30Rnd_65x39_caseless_mag", 1, 20]` y `["30Rnd_65x39_caseless_mag", 1, 30]`) no se acumulan en una sola entrada, garantizando que no se pierdan cargadores a medio usar.

---

## 🤝 Cómo Contribuir

1. Realiza un fork del repositorio.
2. Crea una rama para tu característica o corrección:
   ```bash
   git checkout -b feature/nueva-funcionalidad
   ```
3. Verifica el tipado estricto y la suite completa de pruebas:
   ```bash
   npm run typecheck
   npm test
   ```
4. Envía un Pull Request describiendo detalladamente tus cambios.

---

## 📄 Licencia

Este proyecto se distribuye bajo la Licencia **MIT**. Consulta el archivo [LICENSE](LICENSE) para obtener los términos oficiales.
