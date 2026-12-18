# Especificación de dominio

Demo con datos de ejemplo. La app registra clientes, pedidos y vencimientos; **no da asesoramiento jurídico** ni genera recomendaciones automáticas.

## Entidades y relaciones

| Entidad | Id | Campos clave | Relación |
|---|---|---|---|
| Área | `familia`, `laboral`… | nombre | Configuración (`src/config.ts`). 1 área → 2 tipos. |
| Tipo de asunto | `divorcio`, `despido`… | honorarioLista, honorarioMinimo | Pertenece a un área. |
| Cliente | `CLI-0001` | nombre, tipo (Persona/Empresa), documento (único), correo, teléfono, localidad, observaciones, archivado, version | 1 cliente → N pedidos. |
| Pedido | `PED-0001` | clienteId, areaId, tipoId, descripción, fechaIngreso, vencimiento, honorario, honorarioOrigen, estado, motivoDesistimiento, version, historial[] | Pertenece a un cliente; el tipo debe pertenecer al área. |
| Paso de historial | (dentro del pedido) | estadoAnterior, estadoNuevo, instante, nota, actor, comandoId | Uno por cambio de estado. |
| Propuesta | `PROP-0001` | pedidoId, versionPartida, anterior, cambios, motivo, creador, estado, decisor, justificación, ajusteId | Corrige honorario o vencimiento de un pedido confirmado. |
| Ajuste | `AJU-0001` | pedidoId, propuestaId, antes, después, deltaHonorario | Se crea solo al aceptar una propuesta. |
| Comando aplicado | uuid de la operación | tipo, actor, instante, revisionEsperada, datos, revisionResultante, resultado | Una operación confirmada = un comando. |
| Evento | `EVT-0001` | comandoId, revisión, tipo, entidad, estado anterior/nuevo, efecto, motivo, importe | Uno o más por comando. |

Separación de datos:
- **Editables:** datos del cliente; cliente, área, tipo, descripción y fecha de ingreso de un pedido abierto.
- **Corregibles solo con revisión:** honorario y vencimiento de un pedido ya confirmado.
- **Derivados (nunca se guardan):** marca de vencimiento, contadores, indicadores, conciliación, CSV.
- **Históricos (no se reescriben):** historial de estados, `honorarioOrigen`, comandos, eventos, ajustes.

Los ids son correlativos y se derivan de los registros existentes (no hay contadores aparte que puedan divergir).

## Tabla de estados

```
Consulta → Abierto → Presupuestado → En curso → Cerrado
    └──────────┴───────────┴────────────┴──→ Desistido
```

| Desde | Puede pasar a |
|---|---|
| Consulta | Abierto, Desistido |
| Abierto | Presupuestado, Desistido |
| Presupuestado | En curso, Desistido |
| En curso | Cerrado, Desistido |
| Cerrado | — (final) |
| Desistido | — (final) |

Reglas de transición (en el motor, `src/domain/motor.ts`):
- Solo valen las transiciones de la tabla (`src/domain/reglas.ts`). Cerrado y Desistido no tienen salidas ni botones.
- **Presupuestado exige honorario.** Si el pedido no tiene, la transición debe traerlo y estar en rango; si ya tiene, se usa ese y un valor distinto se rechaza (es una corrección).
- **Desistido exige motivo** (mínimo 5 caracteres).
- Cada transición agrega un paso al historial con instante (fecha y hora), nota y actor.
- El estado no se cambia con la edición genérica: `editarPedido` con `estado` se rechaza con `CAMPO_NO_EDITABLE`.

## Unidades y reglas de cálculo

- **Dinero:** pesos uruguayos enteros (UYU), sin centésimos. Un decimal se rechaza, no se redondea.
- **Rango de honorario:** de `honorarioMinimo` a `2 × honorarioLista` del tipo, límites inclusivos. Al elegir el tipo se sugiere `honorarioLista`.
- **Fechas:** de calendario, `AAAA-MM-DD`. "Hoy" se calcula con la zona `America/Montevideo` a partir del instante del comando (las pruebas fijan el reloj).
- **Fecha de ingreso:** obligatoria y no posterior a hoy. **Vencimiento:** opcional y no anterior a la fecha de ingreso.
- **Descripción:** obligatoria, 20 a 500 caracteres (sin espacios de los extremos).
- **Marca de vencimiento:** `d = días(hoy → vencimiento)`. Solo pedidos abiertos con vencimiento: `d < 0` → *Vencido*; `0 ≤ d ≤ 3` → *Vence pronto* (hoy incluido, el día 3 incluido). Cerrados y Desistidos nunca se marcan.
- **Indicadores:** promedio de honorario sobre pedidos con honorario; % con aviso sobre pedidos abiertos. Si no hay denominador se muestra «Sin datos», nunca 0 % ni promedio 0.
- **Conciliación por pedido:** `saldo inicial (honorarioOrigen, o 0) + Σ importes de eventos del pedido = calculado`, que debe ser igual al `honorario` registrado. Mueven importe: fijar el honorario al presupuestar (`+honorario`) y un ajuste aceptado (`nuevo − anterior`).

## Permisos de demo

| Comando | Operación | Revisor | Auditor |
|---|---|---|---|
| Alta, edición y archivo de clientes | ✔ | | |
| Alta y edición de pedidos | ✔ | | |
| Cambiar estado | ✔ | ✔ | |
| Proponer corrección | ✔ | ✔ | |
| Decidir propuesta | | ✔ (nunca la propia) | |
| Ver bitácora, conciliación, exportar | ✔ | ✔ | ✔ |

Se aplican en `despachar()` además de ocultar botones. No es seguridad real: son perfiles locales.

## Caso «Pedido jurídico con transición y honorario»

Es el núcleo del encargo: un pedido avanza por la tabla de estados y el honorario es el recurso que se mueve. El motor garantiza que:

1. Un pedido **sin honorario no pasa a Presupuestado** (`HONORARIO_REQUERIDO`), y uno fuera de rango tampoco (`HONORARIO_INVALIDO`).
2. **Sin motivo no pasa a Desistido** (`MOTIVO_REQUERIDO`).
3. **Un Cerrado no vuelve a Abierto** ni por edición genérica de estado (`CAMPO_NO_EDITABLE`) ni por transición (`TRANSICION_INVALIDA`), y no acepta correcciones (`ESTADO_FINAL`).
4. **Corregir honorario o vencimiento** de un pedido confirmado requiere una propuesta (`REQUIERE_REVISION` si se intenta editar directo). La propuesta no mueve nada; al aceptarla, el Revisor (distinto del creador) dispara una revalidación completa: versión del pedido igual a la de partida (`REVISION_DESACTUALIZADA` si no), caso abierto y valores en rango. Si todo pasa, se crea un ajuste vinculado y el historial queda intacto.

La prueba vive en `src/domain/caso-pedido-juridico.test.ts`, con una fixture aislada (catálogo y datos propios, sin depender de la semilla ni de `config.ts`).

### Por qué la operación se confirma o se rechaza completa

`despachar(estado, comando)` nunca muta el estado recibido: trabaja sobre una copia (`structuredClone`) y valida id, idempotencia, perfil, revisión esperada, referencias, estado previo y campos **antes** de producir el estado nuevo. Si cualquier regla falla se devuelve el rechazo y el estado original sigue siendo el confirmado (las pruebas comparan el JSON antes y después). Si todo pasa, se devuelve un estado nuevo con la revisión +1, el comando aplicado y sus eventos, y `ejecutarYGuardar` lo persiste con **una sola** escritura; recién si esa escritura sale bien la interfaz muestra éxito. Así no existe un pedido presupuestado sin su evento, ni un ajuste sin su propuesta aceptada, ni una escritura a medias en localStorage.

## Idempotencia y revisiones

- Cada comando lleva un id de operación. El mismo id con los mismos datos (tipo, entidad, actor, datos) devuelve el resultado guardado sin efectos nuevos. El mismo id con otros datos se rechaza (`ID_REUTILIZADO`) sin escrituras.
- Cada comando lleva `revisionEsperada`. Si no coincide con la revisión vigente (por ejemplo, otra pestaña guardó), se rechaza (`CONFLICTO_REVISION`) sin escrituras.
- La interfaz reutiliza el mismo id hasta que el guardado sale bien: un doble clic o un reintento tras un fallo no duplican efectos.

## Persistencia y migración

- Clave propia: `estudio-paysandu:estado`. Instantánea `{ schemaVersion: 2, revision, entidades, eventos, comandos }`.
- Si la clave no existe se siembra la semilla; si existe pero es inválida, **no** se resiembra: se muestra una pantalla de recuperación.
- **v1 → v2:** v1 es `{ schemaVersion: 1, entidades: { clientes, pedidos } }` sin eventos, comandos, propuestas, ajustes ni `honorarioOrigen`. La migración agrega `revision: 1`, eventos y comandos vacíos, propuestas y ajustes vacíos y `honorarioOrigen = honorario`, preserva ids y valores y se valida completa antes de reemplazar la copia.
- Una copia desconocida, truncada, con ids o documentos duplicados o con referencias inexistentes se rechaza entera.
