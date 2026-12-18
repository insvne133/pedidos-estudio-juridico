# Pedidos del estudio jurídico · Paysandú (demo)

Sistema con el que un estudio jurídico e inmobiliario de Paysandú registra a sus clientes y cada pedido que le hacen, desde la primera consulta hasta el cierre. Muestra en qué estado está cada pedido, cuáles vencen pronto o ya vencieron, y permite filtrar por área, estado y cliente.

> **Todos los datos son de ejemplo** (nombres, documentos, correos y honorarios inventados). La app registra pedidos y vencimientos: **no da asesoramiento jurídico** ni genera recomendaciones automáticas. La clave del tablero **no es autenticación real**.

- **Vista previa:** https://insvne133.github.io/pedidos-estudio-juridico/
- **Clave del tablero (demo):** `paysandu2026`
- **Stack:** React 19, Tailwind CSS 4, Vite, motor de dominio en TypeScript, Vitest y localStorage. Se publica con GitHub Pages en lugar de Lovable.
- **Especificación de dominio:** [docs/dominio.md](docs/dominio.md)

## Cómo correrlo

Requiere Node 20 o superior.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # pruebas de dominio (Vitest)
npm run typecheck  # tipos del motor (TypeScript estricto)
npm run build      # versión estática en dist/
```

## Dónde está cada cosa

```
src/config.ts                  clave del tablero, áreas, tipos, honorarios, localidades, zona y días de aviso
src/domain/                    motor de reglas en TypeScript, sin React
  tipos.ts                     entidades, comandos y eventos
  reglas.ts                    tabla de transiciones, marca de vencimiento, validaciones
  motor.ts                     despachar(estado, comando): permisos, idempotencia, revisión y reglas
  persistencia.ts              adaptador de localStorage (con fallo simulable), carga, guardado y restauración
  esquema.ts                   validación de copias y migración v1 → v2
  semilla.ts                   datos sintéticos con fechas relativas a hoy
  consultas.ts                 filtros, indicadores, bitácora, conciliación y CSV
  *.test.ts                    pruebas de dominio
src/pantallas/                 interfaz (tablero, pedidos, clientes, revisión, bitácora, ajustes, pie)
public/fotos/                  fotos de Wikimedia Commons (créditos abajo)
```

## Configuración

Todo lo editable está en `src/config.ts`:

- **Clave del tablero:** `CLAVE_TABLERO`. Cambiala y recargá. Está escrita en el código que descarga el navegador, así que solo evita entrar por accidente.
- **Áreas:** `AREAS` (`id`, `nombre`).
- **Tipos de asunto y honorarios de lista:** `TIPOS` (`id`, `areaId`, `nombre`, `honorarioLista`, `honorarioMinimo`, en pesos uruguayos enteros). El honorario editable va del mínimo al doble del valor de lista.
- **Localidades:** `LOCALIDADES`.
- **Días de aviso y zona horaria:** `DIAS_AVISO` (3) y `ZONA` (`America/Montevideo`).

Los pedidos ya guardados conservan su honorario: es un valor aplicado y no se recalcula con la lista nueva. Si borrás un tipo que usan pedidos guardados, la copia deja de validar y aparece la pantalla de recuperación; restaurá los datos de prueba (o ajustá la semilla) después de cambiar el catálogo.

## Almacenamiento

La app solo usa claves con el prefijo propio **`estudio-paysandu:`**:

| Clave | Qué guarda |
|---|---|
| `estudio-paysandu:estado` | Instantánea del dominio: `schemaVersion: 2`, `revision`, entidades, eventos y comandos aplicados. |
| `estudio-paysandu:acceso` | Que ya se ingresó la clave del tablero. |
| `estudio-paysandu:perfil` | Perfil de demo elegido (Operación, Revisor o Auditor). |

Además, los filtros del tablero se recuerdan en `sessionStorage` con el mismo prefijo. «Restaurar datos de prueba» y «Restaurar desde copia» solo reemplazan `estudio-paysandu:estado`.

## Datos sintéticos

Al abrir por primera vez, si no existe `estudio-paysandu:estado`, se carga la semilla de `src/domain/semilla.ts`:

- Las 5 áreas y los 10 tipos de asunto con sus honorarios de lista (de `config.ts`).
- 10 clientes: 8 personas y 2 empresas, con documentos y correos inventados (`example.com`).
- 18 pedidos en los seis estados (3 Consulta, 3 Abierto, 3 Presupuestado, 5 En curso, 2 Cerrado, 2 Desistido), con fechas calculadas desde hoy: dos vencen en los próximos 3 días (PED-0004 mañana, PED-0001 en 2 días), uno ya venció (PED-0006, hace 2 días) y la clienta María Fernanda Suárez tiene tres pedidos. PED-0003 (Cerrado) y PED-0008 (Desistido) tienen vencimientos pasados y no se marcan por ser finales. PED-0002 y PED-0010 no tienen honorario, para probar la regla de Presupuestado.

**Para reemplazarlos:** editá `CLIENTES` y `PEDIDOS` en `semilla.ts` (las fechas son días relativos a hoy: `ingreso: -10`, `vence: 3`) y usá **Ajustes → Restaurar datos de prueba**, o borrá la clave `estudio-paysandu:estado`. También podés importar una copia JSON propia desde el pie.

Si la copia guardada está dañada, la app no la pisa ni resiembra sola: muestra una pantalla para descargarla, restaurar una copia válida o volver a los datos de prueba.

## Tabla de transiciones

| Desde | Puede pasar a |
|---|---|
| Consulta | Abierto, Desistido |
| Abierto | Presupuestado, Desistido |
| Presupuestado | En curso, Desistido |
| En curso | Cerrado, Desistido |
| Cerrado | — (final, sin botones) |
| Desistido | — (final, sin botones) |

Presupuestado exige honorario; Desistido exige motivo. Cada cambio queda en el historial con fecha, hora, nota y actor. La tabla vive en `src/domain/reglas.ts` (`TRANSICIONES`).

## Marca de vencimiento

Para cada pedido **abierto** con vencimiento cargado: `d = días de hoy al vencimiento`, con "hoy" en `America/Montevideo`.

- `d < 0` → **Vencido hace N días** (rojo, con pulso).
- `0 ≤ d ≤ 3` → **Vence hoy / Vence en N días** (dorado). El día 3 está incluido.
- Cerrados y Desistidos nunca se marcan.

El tablero ordena primero los marcados. El radar de vencimientos muestra los vencidos y los próximos 14 días.

## Recorrido de demostración

1. **Acceso.** Entrá con `paysandu2026`. Probá una clave mala: aparece el error.
2. **Tablero.** Arriba: abiertos, con aviso (y cuántos vencidos), porcentaje y honorario promedio. Mirá PED-0006 (vencido), PED-0004 y PED-0001 (vencen pronto). Buscá «suarez» (3 resultados), sumá Estado = En curso (1) y Área = Familia: el contador se actualiza. Buscá «4» o «PED-0004». Elegí un filtro sin resultados para ver el estado vacío. En escritorio probá **Columnas**: arrastrá PED-0007 de Consulta a Cerrado (el motor lo rechaza) y a Abierto (pide confirmación).
3. **Transiciones.** Abrí PED-0002 (Abierto, sin honorario). «Pasar a Presupuestado» con el honorario vacío: rechazo. Poné 15000 y confirmá: el historial suma el paso. «Pasar a Desistido» sin motivo: rechazo. Abrí PED-0003 (Cerrado): no hay botones.
4. **Alta.** «Nuevo pedido»: elegí área y tipo (la lista de tipos depende del área y el honorario sugerido cambia con el tipo). Probá una descripción de 19 caracteres, una fecha de ingreso de mañana, un vencimiento anterior al ingreso y un honorario fuera de rango.
5. **Clientes.** Buscá un cliente, dá de alta uno con un documento repetido (`45123381` = el de María Fernanda Suárez) o un correo inválido. En la ficha de María Fernanda Suárez, «Archivar» se bloquea porque tiene pedidos abiertos; con un cliente nuevo sin pedidos, se archiva.
6. **Revisión.** En PED-0002, «Proponer corrección»: honorario 18000, motivo. Seguí como Operación e intentá aceptarla desde Revisión: no hay botones y el motor lo rechazaría. Cambiá a **Revisor**, escribí la justificación y aceptá. Para ver una revisión desactualizada: proponé otra corrección en PED-0005, cambiale el estado y después intentá aceptarla.
7. **Bitácora y conciliación.** Cada operación aparece una vez con su revisión y eventos. Filtrá por PED-0002 y exportá el CSV: tiene los mismos ids y la fila TOTAL con los mismos números. En Conciliación, PED-0002 da 0 + 15.000 + 3.000 = 18.000.
8. **Fallo y recuperación.** En Ajustes, «Hacer fallar el próximo guardado». Cargá un pedido nuevo y guardalo: aparece el aviso, no se guarda nada y el formulario queda completo. Guardá de nuevo: se registra una sola vez. Recargá la página: sigue ahí.
9. **Copia JSON.** En el pie, «Exportar copia JSON». Después «Restaurar desde copia…» con ese archivo: la app la valida y muestra un resumen antes de confirmar. Editá el archivo (por ejemplo, cambiá un `clienteId` a `CLI-9999` o cortalo a la mitad) y volvé a intentar: se rechaza sin restaurar nada.
10. **Auditor.** Cambiá a Auditor: ve todo, no hay botones de cambio y el motor rechaza cualquier comando.

### Cómo probar un guardado fallido sin perder el formulario

Ajustes → **Hacer fallar el próximo guardado** (o, en la consola, llenar el `localStorage` para provocar un `QuotaExceededError` real). Completá un alta de pedido o de cliente a medias y guardá: se muestra un aviso visible arriba y en el formulario, el estado confirmado no cambia y los campos quedan como estaban. El formulario conserva el mismo id de operación, así que el reintento aplica la operación una sola vez.

## Conciliación manual de un caso completo

Partiendo de los datos de prueba, con PED-0002 (Testamento, Abierto, sin honorario):

| Paso | Operación | Evento | Importe | Honorario registrado |
|---|---|---|---|---|
| 0 | Semilla (revisión 1) | — | saldo inicial 0 (sin honorario) | — |
| 1 | Operación: pasar a Presupuestado con 15.000 | `pedido_transicion` | +15.000 | 15.000 |
| 2 | Operación: propone 18.000 (PROP-0001) | `propuesta_creada` | 0 (no mueve nada) | 15.000 |
| 3 | Revisor: acepta con justificación | `propuesta_aceptada` + `ajuste_aplicado` (AJU-0001) | +3.000 | 18.000 |

Conciliación: saldo inicial 0 + movimientos (15.000 + 3.000) = 18.000 calculado = 18.000 registrado. El historial de estados de PED-0002 tiene un solo paso nuevo (Abierto → Presupuestado); la corrección queda en el ajuste AJU-0001 vinculado a PROP-0001, con el valor anterior (15.000) y el nuevo (18.000). En el CSV de la bitácora filtrado por PED-0002 aparecen 3 operaciones y la fila TOTAL suma 18.000. Esta misma secuencia está automatizada en `motor.test.ts` («la bitácora y los CSV concilian…»).

## Pruebas

```bash
npm test
```

Reloj fijo (`2026-03-10T15:00:00Z`, 12:00 en Montevideo), comandos con ids deterministas y adaptador de memoria con fallos programables. Cubren:

- `caso-pedido-juridico.test.ts`: el caso «Pedido jurídico con transición y honorario» sobre una fixture aislada (catálogo y datos propios).
- `motor.test.ts`: semilla, tabla de transiciones, marca de vencimiento con límites inclusivos, validaciones del alta, clientes (documento único, archivo bloqueado), comandos repetidos (mismo id y mismos datos → un efecto; otros datos → rechazo sin escrituras), revisiones desactualizadas, propuestas (no mueven recursos, el creador no aprueba, permisos de Revisor y Auditor invocando el motor), ajustes vinculados, indicadores sin datos y conciliación con CSV.
- `persistencia.test.ts`: fallo real de `setItem` (estado y borrador intactos, reintento con una sola operación), siembra solo sin clave, copia dañada que no se resiembra, migración v1 → v2 que preserva ids y valores, y rechazo de restauraciones inválidas (truncada, versión desconocida, ids duplicados, referencia inexistente, documento repetido) sin escrituras.

**Resultado observado** (18/12/2026, Node 22.23, Vitest 5.1):

```
 Test Files  3 passed (3)
      Tests  48 passed (48)
```

`npm run typecheck` (TypeScript 7.1, modo estricto) terminó sin errores. Las mismas pruebas corren en GitHub Actions en cada push y pull request.

Además se recorrió la app con Playwright a 360 px de ancho (todas las pantallas sin scroll horizontal y sin errores de consola): clave incorrecta, filtros combinados con el contador, rechazo de Presupuestado sin honorario y de Desistido sin motivo, Cerrado sin botones, propuesta aceptada por el Revisor, fallo de guardado con el formulario conservado, reintento, persistencia al recargar y Auditor sin botones. Ese recorrido no está en el repositorio como prueba automatizada.

## Decisiones de diseño

- **Motor fuera de la interfaz.** Toda regla vive en `src/domain` (TypeScript estricto, sin React). Las pantallas solo arman comandos y muestran el resultado; los formularios usan las mismas validaciones para avisar mientras se escribe, pero quien decide es el motor.
- **Comandos y eventos.** Cada cambio es un comando con id, actor, instante, revisión esperada y datos; produce eventos con estado anterior y nuevo, efecto, motivo e importe. Los indicadores, la conciliación y los CSV se calculan siempre desde esos registros: no hay contadores guardados que puedan divergir.
- **Honorario como recurso.** El honorario al alta se guarda como `honorarioOrigen` (saldo inicial) y nunca cambia; los movimientos son eventos con importe. Así la conciliación es una suma verificable.
- **Correcciones con revisión.** Honorario y vencimiento no se editan directo después del alta: se proponen y otra persona decide. Aceptar revalida todo con el estado vigente.
- **Archivar en lugar de borrar.** Los clientes se archivan (salen de listas y selectores) y conservan pedidos e historial. Nada confirmado se borra físicamente.
- **Tabla de estados.** Se usa la propuesta en la postulación (Consulta → Abierto → Presupuestado → En curso → Cerrado, con Desistido desde cualquier estado abierto). Cambiarla es editar `TRANSICIONES`.
- **Interfaz.** Tema oscuro con vidrio, rejilla animada y acentos neón; radar de vencimientos; vista en columnas con arrastrar y soltar validado por el motor; navegación inferior en el celular. Respeta `prefers-reduced-motion`.

## Limitaciones de la demo

- Datos solo en el navegador (localStorage). No hay backend, cuentas ni sincronización entre dispositivos.
- La clave del tablero y los perfiles son locales: no son autenticación ni permisos reales.
- Entre pestañas del mismo navegador se detectan cambios por revisión, pero localStorage no garantiza exclusión simultánea entre computadoras.
- Arrastrar y soltar en la vista de columnas no funciona con el dedo; en el celular se usan los botones del detalle.
- No hay envío de correos ni recordatorios: la marca de vencimiento es visual.
- Montos y honorarios son de ejemplo; no reflejan aranceles reales.

## Créditos de las fotos

Fotos de Wikimedia Commons, reducidas a WebP. Son ilustrativas y no muestran al estudio real.

- [Vista nocturna desde Plaza Constitución, con el monumento a Leandro Gómez](https://commons.wikimedia.org/wiki/File:Vista_nocturna_desde_plaza_constitucion,_mas_monumento_al_General_Leandro_Gomez.JPG): Mverocai, CC BY-SA 3.0.
- [Basílica de Paysandú](https://commons.wikimedia.org/wiki/File:BasilicaPaysandu.jpg): Fedaro, CC BY-SA 3.0.
- [Plaza Constitución de noche](https://commons.wikimedia.org/wiki/File:Vista_Nocturna_desde_plaza_constituci%C3%B3n..JPG): Mverocai, CC BY-SA 3.0.
- [Estatua de la Justicia con la balanza](https://commons.wikimedia.org/wiki/File:Close-up_of_Lady_Justice_statue_holding_scales,_symbolizing_justice_and_fairness.jpg): DP Singh Bhullar, CC BY-SA 4.0.
