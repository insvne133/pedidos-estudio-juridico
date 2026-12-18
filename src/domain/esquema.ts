// Validación de la instantánea persistida y migración v1 → v2.
// Una copia desconocida, truncada, con ids duplicados o referencias inexistentes se rechaza completa:
// nunca se restaura en parte ni se vuelve a sembrar sola.
import { CATALOGO } from '../config'
import { esFecha } from './fechas'
import { ESTADOS, normalizarDocumento } from './reglas'
import type { Catalogo, EstadoApp, ErrorDominio } from './tipos'

export type Lectura = { ok: true; estado: EstadoApp; migrada?: boolean } | { ok: false; error: ErrorDominio }

export const VERSION_ESQUEMA = 2
const COLECCIONES = ['clientes', 'pedidos', 'propuestas', 'ajustes']

const fallo = (codigo: string, mensaje: string): Lectura => ({ ok: false, error: { codigo, mensaje } })
const esObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v)
const enteroONulo = (v: unknown) => v === null || Number.isInteger(v)

function validarEntidades(ent: any, cat: Catalogo): string | null {
  if (!esObj(ent)) return 'Faltan las entidades.'
  for (const c of COLECCIONES) {
    if (!Array.isArray(ent[c])) return `Falta la colección ${c}.`
    const ids = new Set()
    for (const r of ent[c]) {
      if (!esObj(r) || typeof r.id !== 'string' || !r.id) return `Hay un registro sin id en ${c}.`
      if (ids.has(r.id)) return `Id duplicado en ${c}: ${r.id}.`
      ids.add(r.id)
    }
  }
  const clientes = new Set(ent.clientes.map((c: any) => c.id))
  const docs = new Set()
  for (const c of ent.clientes) {
    if (typeof c.nombre !== 'string' || !c.nombre.trim()) return `El cliente ${c.id} no tiene nombre.`
    if (!['Persona', 'Empresa'].includes(c.tipo)) return `Tipo inválido en el cliente ${c.id}.`
    const d = normalizarDocumento(c.documento)
    if (!d) return `El cliente ${c.id} no tiene documento.`
    if (docs.has(d)) return `Documento repetido: ${c.documento}.`
    docs.add(d)
  }
  const pedidos = new Map<string, any>(ent.pedidos.map((p: any) => [p.id, p]))
  for (const p of ent.pedidos) {
    if (!clientes.has(p.clienteId)) return `El pedido ${p.id} apunta a un cliente inexistente (${p.clienteId}).`
    const tipo = cat.tipos.find((t) => t.id === p.tipoId)
    if (!tipo) return `El pedido ${p.id} tiene un tipo de asunto desconocido (${p.tipoId}).`
    if (tipo.areaId !== p.areaId) return `El pedido ${p.id} tiene un tipo que no corresponde a su área.`
    if (!ESTADOS.includes(p.estado)) return `Estado inválido en el pedido ${p.id}.`
    if (!esFecha(p.fechaIngreso)) return `Fecha de ingreso inválida en el pedido ${p.id}.`
    if (p.vencimiento !== null && !esFecha(p.vencimiento)) return `Vencimiento inválido en el pedido ${p.id}.`
    if (!enteroONulo(p.honorario) || !enteroONulo(p.honorarioOrigen)) return `Honorario inválido en el pedido ${p.id}.`
    if (!Array.isArray(p.historial) || !p.historial.length) return `El pedido ${p.id} no tiene historial.`
    if (p.historial.at(-1).estadoNuevo !== p.estado) return `El historial del pedido ${p.id} no termina en su estado actual.`
    if (!Number.isInteger(p.version)) return `Versión inválida en el pedido ${p.id}.`
  }
  const propuestas = new Set(ent.propuestas.map((p: any) => p.id))
  for (const pr of ent.propuestas) {
    if (!pedidos.has(pr.pedidoId)) return `La propuesta ${pr.id} apunta a un pedido inexistente (${pr.pedidoId}).`
    if (!['pendiente', 'aceptada', 'rechazada'].includes(pr.estado)) return `Estado inválido en la propuesta ${pr.id}.`
    if (pr.decisor && pr.decisor === pr.creador) return `La propuesta ${pr.id} tiene el mismo creador y decisor.`
  }
  for (const a of ent.ajustes) {
    if (!pedidos.has(a.pedidoId)) return `El ajuste ${a.id} apunta a un pedido inexistente.`
    if (!propuestas.has(a.propuestaId)) return `El ajuste ${a.id} apunta a una propuesta inexistente.`
    if (!Number.isInteger(a.deltaHonorario)) return `El ajuste ${a.id} no tiene un importe válido.`
  }
  return null
}

/** Valida una instantánea v2 completa. No escribe nada. */
export function validarV2(s: any, cat: Catalogo = CATALOGO): Lectura {
  if (!esObj(s)) return fallo('FORMATO_INVALIDO', 'La copia no es un objeto JSON.')
  if (s.schemaVersion !== VERSION_ESQUEMA) return fallo('VERSION_DESCONOCIDA', `schemaVersion ${s.schemaVersion} no es compatible.`)
  if (!Number.isInteger(s.revision) || s.revision < 0) return fallo('FORMATO_INVALIDO', 'Falta la revisión.')
  if (!Array.isArray(s.eventos) || !Array.isArray(s.comandos)) return fallo('FORMATO_INVALIDO', 'Faltan eventos o comandos aplicados.')
  const err = validarEntidades(s.entidades, cat)
  if (err) return fallo('COPIA_INCONSISTENTE', err)
  const cmdIds = new Set()
  for (const c of s.comandos) {
    if (!esObj(c) || typeof c.id !== 'string') return fallo('FORMATO_INVALIDO', 'Hay un comando sin id.')
    if (cmdIds.has(c.id)) return fallo('COPIA_INCONSISTENTE', `Id de comando duplicado: ${c.id}.`)
    if (!Number.isInteger(c.revisionResultante) || c.revisionResultante > s.revision) return fallo('COPIA_INCONSISTENTE', `El comando ${c.id} tiene una revisión posterior a la copia.`)
    cmdIds.add(c.id)
  }
  const evIds = new Set()
  for (const e of s.eventos) {
    if (!esObj(e) || typeof e.id !== 'string') return fallo('FORMATO_INVALIDO', 'Hay un evento sin id.')
    if (evIds.has(e.id)) return fallo('COPIA_INCONSISTENTE', `Id de evento duplicado: ${e.id}.`)
    if (!cmdIds.has(e.comandoId)) return fallo('COPIA_INCONSISTENTE', `El evento ${e.id} apunta a un comando inexistente.`)
    if (!Number.isInteger(e.importe)) return fallo('COPIA_INCONSISTENTE', `El evento ${e.id} no tiene un importe válido.`)
    evIds.add(e.id)
  }
  return { ok: true, estado: s as EstadoApp }
}

/**
 * v1: { schemaVersion: 1, entidades: { clientes, pedidos } }, sin eventos, comandos, propuestas ni ajustes,
 * y pedidos sin `honorarioOrigen`. v2 agrega revision: 1, eventos y comandos vacíos, propuestas y ajustes
 * vacíos, y honorarioOrigen = honorario. Preserva ids y valores. Se valida completa antes de devolverla.
 */
export function migrarV1aV2(v1: any, cat: Catalogo = CATALOGO): Lectura {
  if (!esObj(v1) || v1.schemaVersion !== 1) return fallo('VERSION_DESCONOCIDA', 'No es una copia v1.')
  if (!esObj(v1.entidades) || !Array.isArray(v1.entidades.clientes) || !Array.isArray(v1.entidades.pedidos)) return fallo('FORMATO_INVALIDO', 'La copia v1 no tiene clientes y pedidos.')
  const ent = structuredClone(v1.entidades)
  const v2 = {
    schemaVersion: 2,
    revision: 1,
    entidades: {
      clientes: ent.clientes.map((c: any) => ({ version: 1, archivado: false, ...c })),
      pedidos: ent.pedidos.map((p: any) => ({ version: 1, motivoDesistimiento: null, vencimiento: null, ...p, honorarioOrigen: p.honorarioOrigen ?? p.honorario ?? null })),
      propuestas: ent.propuestas ?? [],
      ajustes: ent.ajustes ?? [],
    },
    eventos: [],
    comandos: [],
  }
  return validarV2(v2, cat)
}

/** Interpreta texto guardado o importado. No escribe nada. */
export function leerCopia(texto: string, cat: Catalogo = CATALOGO): Lectura {
  let datos
  try {
    datos = JSON.parse(texto)
  } catch {
    return fallo('COPIA_TRUNCADA', 'La copia está truncada o no es JSON válido.')
  }
  if (!esObj(datos)) return fallo('FORMATO_INVALIDO', 'La copia no es un objeto JSON.')
  if (datos.schemaVersion === 1) {
    const r = migrarV1aV2(datos, cat)
    return r.ok ? { ...r, migrada: true } : r
  }
  if (datos.schemaVersion === 2) return validarV2(datos, cat)
  return fallo('VERSION_DESCONOCIDA', `Formato desconocido (schemaVersion: ${JSON.stringify(datos.schemaVersion ?? null)}).`)
}

/** Resumen para mostrar antes de confirmar una restauración. */
export const resumenCopia = (s: EstadoApp) => ({
  clientes: s.entidades.clientes.length,
  pedidos: s.entidades.pedidos.length,
  propuestas: s.entidades.propuestas.length,
  ajustes: s.entidades.ajustes.length,
  eventos: s.eventos.length,
  revision: s.revision,
})
