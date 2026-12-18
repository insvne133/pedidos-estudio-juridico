// Reglas puras del dominio: estados, transiciones, marca de vencimiento y validaciones de campos.
// Las usan tanto los formularios (para avisar mientras se escribe) como el motor (que decide).
import { diasEntre, esFecha } from './fechas'
import type { Catalogo, Cliente, Estado, Fecha, Pedido, TipoAsunto } from './tipos'

export const ESTADOS: Estado[] = ['Consulta', 'Abierto', 'Presupuestado', 'En curso', 'Cerrado', 'Desistido']

/**
 * Tabla de transiciones (la propuesta en la postulación). Un solo lugar para cambiarla.
 * Consulta → Abierto → Presupuestado → En curso → Cerrado; Desistido desde cualquier estado abierto.
 * Cerrado y Desistido son finales: sin salidas y sin botones.
 */
export const TRANSICIONES: Record<Estado, Estado[]> = {
  Consulta: ['Abierto', 'Desistido'],
  Abierto: ['Presupuestado', 'Desistido'],
  Presupuestado: ['En curso', 'Desistido'],
  'En curso': ['Cerrado', 'Desistido'],
  Cerrado: [],
  Desistido: [],
}
export const esEstado = (v: unknown): v is Estado => typeof v === 'string' && (ESTADOS as string[]).includes(v)
export const esFinal = (estado: string): boolean => esEstado(estado) && TRANSICIONES[estado].length === 0
export const esAbierto = (estado: string): boolean => esEstado(estado) && !esFinal(estado)
export const puedeTransicionar = (desde: string, hacia: unknown): boolean => esEstado(desde) && esEstado(hacia) && TRANSICIONES[desde].includes(hacia)

/**
 * Marca de vencimiento. Solo pedidos abiertos con vencimiento cargado.
 * d = días de hoy al vencimiento. d < 0 → vencido; 0 ≤ d ≤ diasAviso → próximo (límite inclusivo).
 */
export interface Marca { tipo: 'vencido' | 'proximo'; dias: number; texto: string }
export function marcaVencimiento(pedido: Pick<Pedido, 'estado' | 'vencimiento'> | null | undefined, hoy: Fecha, diasAviso = 3): Marca | null {
  if (!pedido || esFinal(pedido.estado) || !pedido.vencimiento) return null
  const d = diasEntre(hoy, pedido.vencimiento)
  if (d < 0) return { tipo: 'vencido', dias: d, texto: `Vencido hace ${-d} día${d === -1 ? '' : 's'}` }
  if (d <= diasAviso) return { tipo: 'proximo', dias: d, texto: d === 0 ? 'Vence hoy' : `Vence en ${d} día${d === 1 ? '' : 's'}` }
  return null
}

export const buscarTipo = (catalogo: Catalogo, tipoId: unknown): TipoAsunto | undefined => catalogo.tipos.find((t) => t.id === tipoId)
export const tiposDeArea = (catalogo: Catalogo, areaId: string): TipoAsunto[] => catalogo.tipos.filter((t) => t.areaId === areaId)
export const rangoHonorario = (tipo: TipoAsunto) => ({ min: tipo.honorarioMinimo, max: tipo.honorarioLista * 2, sugerido: tipo.honorarioLista })

export function errorHonorario(valor: unknown, tipo: TipoAsunto | undefined): string | null {
  if (!tipo) return 'Elegí primero el tipo de asunto.'
  const { min, max } = rangoHonorario(tipo)
  if (!Number.isInteger(valor)) return 'El honorario tiene que ser un número entero de pesos.'
  if ((valor as number) < min || (valor as number) > max) return `El honorario de ${tipo.nombre} va de $ ${min.toLocaleString('es-UY')} a $ ${max.toLocaleString('es-UY')}.`
  return null
}

export const normalizar = (s: unknown): string => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
export const normalizarDocumento = (s: unknown): string => String(s ?? '').replace(/[^0-9a-z]/gi, '').toUpperCase()
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Valida un cliente. Devuelve { campo: mensaje } (vacío si está bien). */
export type Errores = Record<string, string>
export function validarCliente(d: Record<string, any>, { clientes, catalogo, idPropio = null }: { clientes: Cliente[]; catalogo: Catalogo; idPropio?: string | null }): Errores {
  const e: Errores = {}
  const nombre = String(d.nombre ?? '').trim()
  if (nombre.length < 2) e.nombre = 'El nombre es obligatorio.'
  else if (nombre.length > 120) e.nombre = 'El nombre supera 120 caracteres.'
  if (!['Persona', 'Empresa'].includes(d.tipo)) e.tipo = 'Elegí Persona o Empresa.'
  const doc = normalizarDocumento(d.documento)
  if (!doc) e.documento = 'El documento es obligatorio.'
  else if (doc.length < 6 || doc.length > 20) e.documento = 'El documento tiene que tener entre 6 y 20 letras o números.'
  else if (clientes.some((c) => c.id !== idPropio && normalizarDocumento(c.documento) === doc)) e.documento = 'Ya hay un cliente con ese documento.'
  const correo = String(d.correo ?? '').trim()
  if (correo && !EMAIL.test(correo)) e.correo = 'El correo no tiene un formato válido.'
  if (!catalogo.localidades.includes(d.localidad)) e.localidad = 'Elegí una localidad de la lista.'
  if (String(d.telefono ?? '').length > 30) e.telefono = 'El teléfono supera 30 caracteres.'
  if (String(d.observaciones ?? '').length > 500) e.observaciones = 'Las observaciones superan 500 caracteres.'
  return e
}

/**
 * Valida los datos base de un pedido (alta o edición).
 * `conHonorario` valida honorario y vencimiento (solo en el alta: después se corrigen con revisión).
 */
export function validarPedido(d: Record<string, any>, { clientes, catalogo, hoy, conHonorario = true }: { clientes: Cliente[]; catalogo: Catalogo; hoy: Fecha; conHonorario?: boolean }): Errores {
  const e: Errores = {}
  const cliente = clientes.find((c) => c.id === d.clienteId)
  if (!d.clienteId) e.clienteId = 'Elegí un cliente.'
  else if (!cliente) e.clienteId = 'El cliente no existe.'
  else if (cliente.archivado) e.clienteId = 'El cliente está archivado.'
  if (!catalogo.areas.some((a) => a.id === d.areaId)) e.areaId = 'Elegí un área.'
  const tipo = buscarTipo(catalogo, d.tipoId)
  if (!tipo) e.tipoId = 'Elegí un tipo de asunto.'
  else if (tipo.areaId !== d.areaId) e.tipoId = 'Ese tipo de asunto no pertenece al área elegida.'
  const desc = String(d.descripcion ?? '').trim()
  if (!desc) e.descripcion = 'La descripción es obligatoria.'
  else if (desc.length < 20) e.descripcion = `La descripción necesita al menos 20 caracteres (tiene ${desc.length}).`
  else if (desc.length > 500) e.descripcion = `La descripción admite hasta 500 caracteres (tiene ${desc.length}).`
  if (!esFecha(d.fechaIngreso)) e.fechaIngreso = 'La fecha de ingreso es obligatoria.'
  else if (d.fechaIngreso > hoy) e.fechaIngreso = 'La fecha de ingreso no puede ser posterior a hoy.'
  if (conHonorario) {
    if (d.vencimiento) {
      if (!esFecha(d.vencimiento)) e.vencimiento = 'La fecha de vencimiento no es válida.'
      else if (esFecha(d.fechaIngreso) && d.vencimiento < d.fechaIngreso) e.vencimiento = 'El vencimiento no puede ser anterior a la fecha de ingreso.'
    }
    if (d.honorario !== null && d.honorario !== undefined && tipo) {
      const err = errorHonorario(d.honorario, tipo)
      if (err) e.honorario = err
    }
  }
  return e
}
