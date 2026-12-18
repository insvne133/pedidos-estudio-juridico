import type { Area, Catalogo, TipoAsunto } from './domain/tipos'
// Configuración editable de la demo. Todo lo que el estudio querría ajustar está acá.
// Cambiar este archivo y recargar alcanza: los pedidos ya guardados conservan su honorario
// (es un valor aplicado, no se recalcula con la lista nueva).

/**
 * Clave del tablero. NO es autenticación real: está escrita en el código que se descarga al
 * navegador y cualquiera puede leerla. Solo evita que alguien abra el panel por accidente.
 */
export const CLAVE_TABLERO = 'paysandu2026'

/** Prefijo propio de almacenamiento. La app solo lee y escribe claves que empiezan así. */
export const PREFIJO = 'estudio-paysandu'
export const CLAVE_ESTADO = `${PREFIJO}:estado`
export const CLAVE_ACCESO = `${PREFIJO}:acceso`
export const CLAVE_PERFIL = `${PREFIJO}:perfil`

/** Zona horaria con la que se calcula "hoy" (fecha de ingreso y marca de vencimiento). */
export const ZONA = 'America/Montevideo'

/** Días hacia adelante que cuentan como "vencimiento cercano" (hoy incluido, límite inclusivo). */
export const DIAS_AVISO = 3

export const MONEDA = 'UYU'

/** Las 5 áreas del estudio. */
export const AREAS: Area[] = [
  { id: 'familia', nombre: 'Familia' },
  { id: 'inmobiliario', nombre: 'Inmobiliario y notarial' },
  { id: 'sucesiones', nombre: 'Sucesiones' },
  { id: 'laboral', nombre: 'Laboral' },
  { id: 'comercial', nombre: 'Comercial y empresas' },
]

/**
 * Los 10 tipos de asunto, dos por área. Honorarios de lista de ejemplo, en pesos uruguayos enteros.
 * El honorario editable va de `honorarioMinimo` al doble de `honorarioLista`.
 */
export const TIPOS: TipoAsunto[] = [
  { id: 'divorcio', areaId: 'familia', nombre: 'Divorcio de común acuerdo', honorarioLista: 38000, honorarioMinimo: 28000 },
  { id: 'pension', areaId: 'familia', nombre: 'Pensión alimenticia', honorarioLista: 25000, honorarioMinimo: 18000 },
  { id: 'compraventa', areaId: 'inmobiliario', nombre: 'Compraventa de inmueble', honorarioLista: 45000, honorarioMinimo: 32000 },
  { id: 'arrendamiento', areaId: 'inmobiliario', nombre: 'Contrato de arrendamiento', honorarioLista: 12000, honorarioMinimo: 8000 },
  { id: 'sucesion', areaId: 'sucesiones', nombre: 'Sucesión intestada', honorarioLista: 52000, honorarioMinimo: 38000 },
  { id: 'testamento', areaId: 'sucesiones', nombre: 'Testamento', honorarioLista: 15000, honorarioMinimo: 10000 },
  { id: 'despido', areaId: 'laboral', nombre: 'Reclamo por despido', honorarioLista: 30000, honorarioMinimo: 20000 },
  { id: 'conciliacion', areaId: 'laboral', nombre: 'Audiencia de conciliación', honorarioLista: 14000, honorarioMinimo: 9000 },
  { id: 'sociedad', areaId: 'comercial', nombre: 'Constitución de sociedad', honorarioLista: 28000, honorarioMinimo: 20000 },
  { id: 'cobro', areaId: 'comercial', nombre: 'Cobro de deuda', honorarioLista: 18000, honorarioMinimo: 12000 },
]

export const LOCALIDADES: string[] = ['Paysandú', 'Guichón', 'Quebracho', 'Chapicuy', 'Lorenzo Geyres', 'Tambores', 'Porvenir', 'Nuevo Paysandú', 'Salto', 'Young']

/** Catálogo que usa el motor. Las pruebas pueden pasar otro catálogo aislado. */
export const CATALOGO: Catalogo = { areas: AREAS, tipos: TIPOS, localidades: LOCALIDADES, diasAviso: DIAS_AVISO, zona: ZONA }
