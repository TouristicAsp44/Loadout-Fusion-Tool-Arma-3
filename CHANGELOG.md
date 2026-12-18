# Bitácora de Versiones — Loadout Fusion Tool

Todos los cambios notables en este proyecto serán documentados en este archivo.
El formato se basa en [Keep a Changelog](https://keepachangelog.com/es-ES/1.0.0/) y adhiere a [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.3.0] - 2026-12-17

### Añadido
- Traslado completo de la mochila del loadout base (modelo e ítems) cuando el loadout objetivo no lleva mochila (`[]`), con aviso visible en el resumen. Si ninguno de los dos lleva mochila, el slot 5 se omite con aviso.
- Normalización de classnames instanciadas de radios TFAR (`TFAR_*_N` y prefijos reales de radios legacy `tf_*_N`, como `tf_anprc152_3`) y ACRE2 (`ACRE_*_ID_N`) a su clase prototipo al fusionar y exportar, dejando sin cambios el equipamiento que no es radio (como `TF_Uniform_1` o `TF_Vest_2`).
- Nuevo formato de exportación `Init 3DEN` (`this setUnitLoadout [...];`) para el campo Init del Editor Eden, manteniendo `Script SQF` (`[player, ...] call BIS_fnc_setUnitLoadout;`).
- Soporte en `VisorDiff` para mostrar y filtrar los cambios de Casco (slot 6) y Armamento/Asignados (slots 0, 1, 2, 7, 8 y 9) cuando se activan sus casillas de sustitución directa.

### Cambiado
- Comportamiento de la mochila (slot 5) según el modo: en Añadir conserva el classname del objetivo y suma ítems; en Reemplazar sustituye también el classname por el del base. Uniforme (3) y Chaleco (4) conservan siempre el classname del objetivo.
- En modo Reemplazar, un contenedor base existente con 0 ítems vacía el contenedor correspondiente del objetivo y registra los ítems retirados como eliminados en `VisorDiff`.

### Corregido
- Saneamiento en la exportación `CfgRespawnInventory`: se antepone `Loadout_` si el nombre de clase empieza por dígito, se escapan comillas dobles (`""`) y se eliminan saltos de línea (`CR`/`LF`), y se eliminan duplicados en `weapons[]` y `linkedItems[]`.

---

## [1.2.0] - 2026-11-22

### Añadido
- **Arquitectura 100% Offline Standalone:** Eliminadas todas las peticiones externas a CDN y Google Fonts, integrando pila tipográfica táctica local en `@theme`.
- **Desempaque Bidireccional SQF:** Soporte completo para desempacar scripts ejecutables `[player, ...] call BIS_fnc_setUnitLoadout;` y cadenas SQF entrecomilladas en el normalizador.
- **Saneamiento de Rutas de Arma 3:** Normalización tolerante de rutas con barras invertidas (ej. `\a3\data\...` o `\z\ace\...`) blindando `JSON.parse` contra excepciones de escape.
- **Normalización Case-Insensitive:** Detección y suma insensible a mayúsculas de classnames en inventario (ej. `FirstAidKit` y `firstaidkit`).
- **VisorDiff con Detección de Eliminados y Buscador:** Insignia táctica roja para ítems eliminados al reemplazar contenedores y campo de búsqueda en tiempo real dentro del visor de cambios.
- **Persistencia con Wrapper Versionado:** Implementado sobre `HistorialEnvelope` (`version: 1`) con migración automática de esquemas legacy y desalojo defensivo LRU ante límites de cuota de almacenamiento.
- **Sincronización Multi-Pestaña sin Servidor:** Listener de eventos `storage` para reflejar actualizaciones de historial entre pestañas abiertas sin recargar la página.
- **Entorno de Desarrollo para IDEs:** Perfiles de depuración y tareas automatizadas en `.vscode/` para VS Code y Antigravity IDE.
- **Scripts de Calidad:** Adición de scripts `typecheck` y `clean` en `package.json`, elevando la suite a 37 tests unitarios automatizados.

### Corregido
- **Mapeo en CfgRespawnInventory:** Los prismáticos y telémetros (slot 8) se asignan correctamente a `linkedItems[]` en lugar de `weapons[]`, cumpliendo la especificación de Bohemia Interactive.
- **Erradicación de Token Drift:** Unificados 147 valores hexadecimales arbitrarios en clases y variables semánticas de Tailwind CSS v4.
- **Accesibilidad (WCAG 2.1 AA):** Estructura jerárquica de encabezados (`<h2>`), foco visible explícito (`focus-visible`) en todos los filtros y botones con hit-slop mínimo de 44px.
- **Reporte Honesto de Persistencia:** Advertencia visual amigable cuando `localStorage` esté bloqueado (navegación privada o cuota agotada).
- **Limpieza de Metadatos Residuales:** Erradicadas las referencias ficticias a API keys y capacidades de servidor en `.env.example` y `metadata.json`.

---

## [1.1.0] - 2026-11-19

### Añadido
- **Visor Interactivo de Diferencias (`VisorDiff`):** Desglose visual ítem por ítem con insignias de estado para adiciones (`+X`), sumas (`de A a B`) y reemplazos completos.
- **Carga por Arrastre (Drag & Drop):** Capacidad de soltar ficheros `.sqf` y `.txt` directamente sobre los cuadros de texto.
- **Nuevos Formatos de Exportación:**
  - Formato compacto en una sola línea.
  - Formato legible indentado a 2 espacios.
  - Generación de comandos ejecutables SQF (`[player, loadout] call BIS_fnc_setUnitLoadout;`).
  - Bloque estructurado de clases `CfgRespawnInventory` para el archivo `description.ext`.
- **Búsqueda Reactiva en Historial:** Filtrado en tiempo real por nombre, modo u observaciones de loadouts guardados.
- **Normalizador Tolerante SQF Extendido:** Supresión automática de comentarios de línea (`//`) y bloque (`/* ... */`), constantes nulas (`nil`, `objNull`, etc.) y booleanos.
- **Flujos CI/CD:** Automatizaciones en GitHub Actions para pruebas, verificación y despliegue estático.

### Modificado
- Integración de regiones accesibles `aria-live` para lectores de pantalla.
- Rutas relativas (`base: './'`) en Vite para despliegue universal.

---

## [1.0.0] - 2026-11-15

### Añadido
- Lanzamiento inicial con motor de fusión para Uniforme (3), Chaleco (4) y Mochila (5).
- Modos Añadir y Reemplazar.
- Almacenamiento local de hasta 30 configuraciones.
- Exportación y restauración de datos en JSON.
- Opciones de copia directa para Casco (6) y Otros índices (0, 1, 2, 7, 8, 9).
