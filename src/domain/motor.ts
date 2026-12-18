// Motor de comandos. Todo cambio de dominio pasa por despachar(estado, comando, catalogo).
// Orden de validación: id de operación → idempotencia → perfil y permiso → revisión esperada →
// referencias, estado previo y campos obligatorios. Recién entonces produce el estado nuevo.
// Nunca muta el estado recibido y no toca localStorage (eso es persistencia.js).
import { CATALOGO } from '../config'
import { esFecha, hoyEn } from './fechas'
import { buscarTipo, errorHonorario, esEstado, esFinal, puedeTransicionar, TRANSICIONES, validarCliente, validarPedido } from './reglas'
import type { Catalogo, Comando, ComandoAplicado, Entidades, Estado, EstadoApp, Evento, Pedido, PerfilId, Resultado, TipoComando } from './tipos'

export const PERFILES: Record<PerfilId, { id: PerfilId; nombre: string; actor: { id: string; nombre: string } }> = {
  operacion: { id: 'operacion', nombre: 'Operación', actor: { id: 'op-valentina', nombre: 'Valentina Rocha (demo)' } },
  revisor: { id: 'revisor', nombre: 'Revisor', actor: { id: 'rev-martin', nombre: 'Martín Olivera (demo)' } },
  auditor: { id: 'auditor', nombre: 'Auditor', actor: { id: 'aud-lucia', nombre: 'Lucía Bentancor (demo)' } },
}

/** Permisos de demo. Se aplican en el motor además de ocultar botones. No es seguridad real. */
export const PERMISOS: Record<TipoComando, PerfilId[]> = {
  crearCliente: ['operacion'],
  editarCliente: ['operacion'],
  archivarCliente: ['operacion'],
  crearPedido: ['operacion'],
  editarPedido: ['operacion'],
  transicionarPedido: ['operacion', 'revisor'],
  proponerCorreccion: ['operacion', 'revisor'],
  decidirPropuesta: ['revisor'],
}

export const NOMBRE_COMANDO: Record<TipoComando, string> = {
  crearCliente: 'dar de alta clientes',
  editarCliente: 'editar clientes',
  archivarCliente: 'archivar clientes',
  crearPedido: 'dar de alta pedidos',
  editarPedido: 'editar pedidos',
  transicionarPedido: 'cambiar el estado de un pedido',
  proponerCorreccion: 'proponer correcciones',
  decidirPropuesta: 'decidir propuestas',
}

/** Campos que la edición genérica puede tocar. Estado, honorario y vencimiento quedan afuera a propósito. */
export const CAMPOS_EDITABLES_PEDIDO: ('clienteId' | 'areaId' | 'tipoId' | 'descripcion' | 'fechaIngreso')[] = ['clienteId', 'areaId', 'tipoId', 'descripcion', 'fechaIngreso']
export const CAMPOS_CORREGIBLES = ['honorario', 'vencimiento'] as const
const CAMPOS_CLIENTE: ('nombre' | 'tipo' | 'documento' | 'correo' | 'telefono' | 'localidad' | 'observaciones')[] = ['nombre', 'tipo', 'documento', 'correo', 'telefono', 'localidad', 'observaciones']

export class Rechazo extends Error {
  codigo: string
  campos: Record<string, string> | null
  constructor(codigo: string, mensaje: string, campos: Record<string, string> | null = null) {
    super(mensaje)
    this.codigo = codigo
    this.campos = campos
  }
}
const rechazo = (codigo: string, mensaje: string, campos: Record<string, string> | null = null): Resultado => ({ ok: false, error: { codigo, mensaje, campos } })
const conErrores = (errores: Record<string, string>, codigo = 'DATOS_INVALIDOS') => {
  const claves = Object.keys(errores)
  if (claves.length) throw new Rechazo(codigo, Object.values(errores).join(' '), errores)
}

// ---------- utilidades ----------
const orden = (v: any): any =>
  Array.isArray(v) ? v.map(orden) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, orden(v[k])])) : v
/** Huella de un comando: lo que tiene que coincidir para considerar que es "el mismo" (sin instante ni revisión). */
export const huella = (c: Pick<Comando, 'tipo' | 'entidadId' | 'actor' | 'datos'>): string => JSON.stringify(orden({ tipo: c.tipo, entidadId: c.entidadId ?? null, actor: c.actor?.id ?? null, datos: c.datos ?? {} }))

/** Siguiente id correlativo derivado de los registros existentes (no hay contador aparte que pueda divergir). */
export function siguienteId(registros: { id: string }[], prefijo: string): string {
  const max = registros.reduce((m, r) => {
    const n = Number(String(r.id).split('-').pop())
    return Number.isFinite(n) && n > m ? n : m
  }, 0)
  return `${prefijo}-${String(max + 1).padStart(4, '0')}`
}

const exigir = <T extends { id: string }>(lista: T[], id: unknown, nombre: string): T => {
  const r = lista.find((x) => x.id === id)
  if (!r) throw new Rechazo('REFERENCIA_INEXISTENTE', `No existe ${nombre} ${id ?? '(sin id)'}.`)
  return r
}
const textoLibre = (v: unknown, max: number): string => String(v ?? '').trim().slice(0, max)
const limpiarCliente = (d: Record<string, any>) => ({
  nombre: String(d.nombre ?? '').trim(),
  tipo: d.tipo,
  documento: String(d.documento ?? '').trim(),
  correo: String(d.correo ?? '').trim(),
  telefono: String(d.telefono ?? '').trim(),
  localidad: d.localidad,
  observaciones: String(d.observaciones ?? '').trim(),
})
const exigirAbierto = (p: Pedido) => {
  if (esFinal(p.estado)) throw new Rechazo('ESTADO_FINAL', `El pedido ${p.id} está ${p.estado}: es un caso final y no se modifica ni se reabre.`)
}
const esCorregible = (k: string) => (CAMPOS_CORREGIBLES as readonly string[]).includes(k)
const campo = (p: Pedido, k: string): any => (p as unknown as Record<string, unknown>)[k]
const valorHonorario = (v: unknown): number | null => (v === '' || v === null || v === undefined ? null : (v as number))

// ---------- manejadores ----------
type Emision = Omit<Evento, 'id' | 'comandoId' | 'revision' | 'instante' | 'actor' | 'estadoAnterior' | 'estadoNuevo' | 'motivo' | 'importe'> & Partial<Pick<Evento, 'estadoAnterior' | 'estadoNuevo' | 'motivo' | 'importe'>>
interface Contexto { ent: Entidades; cmd: Comando; cat: Catalogo; hoy: string; emitir: (e: Emision) => void }

const MANEJADORES: Record<TipoComando, (ctx: Contexto) => Record<string, unknown>> = {
  crearCliente({ ent, cmd, cat, emitir }) {
    const d = limpiarCliente(cmd.datos ?? {})
    conErrores(validarCliente(d, { clientes: ent.clientes, catalogo: cat }))
    const id = siguienteId(ent.clientes, 'CLI')
    ent.clientes.push({ id, ...d, archivado: false, version: 1, creadoEn: cmd.instante })
    emitir({ tipo: 'cliente_creado', entidad: 'cliente', entidadId: id, efecto: `Cliente ${d.nombre} dado de alta.` })
    return { clienteId: id }
  },

  editarCliente({ ent, cmd, cat, emitir }) {
    const c = exigir(ent.clientes, cmd.entidadId, 'el cliente')
    if (c.archivado) throw new Rechazo('CLIENTE_ARCHIVADO', 'El cliente está archivado y no se edita.')
    const d = limpiarCliente({ ...c, ...cmd.datos })
    conErrores(validarCliente(d, { clientes: ent.clientes, catalogo: cat, idPropio: c.id }))
    const antes = Object.fromEntries(CAMPOS_CLIENTE.map((k) => [k, c[k]]))
    Object.assign(c, d)
    c.version += 1
    const cambiados = CAMPOS_CLIENTE.filter((k) => antes[k] !== c[k])
    emitir({ tipo: 'cliente_editado', entidad: 'cliente', entidadId: c.id, efecto: cambiados.length ? `Cambió: ${cambiados.join(', ')}.` : 'Sin cambios de contenido.' })
    return { clienteId: c.id }
  },

  archivarCliente({ ent, cmd, emitir }) {
    const c = exigir(ent.clientes, cmd.entidadId, 'el cliente')
    if (c.archivado) throw new Rechazo('CLIENTE_ARCHIVADO', 'El cliente ya está archivado.')
    const abiertos = ent.pedidos.filter((p) => p.clienteId === c.id && !esFinal(p.estado))
    if (abiertos.length) {
      throw new Rechazo('CLIENTE_CON_PEDIDOS_ABIERTOS', `No se puede archivar a ${c.nombre}: tiene ${abiertos.length} pedido${abiertos.length > 1 ? 's' : ''} que no está${abiertos.length > 1 ? 'n' : ''} Cerrado${abiertos.length > 1 ? 's' : ''} ni Desistido${abiertos.length > 1 ? 's' : ''} (${abiertos.map((p) => p.id).join(', ')}).`)
    }
    c.archivado = true
    c.version += 1
    emitir({ tipo: 'cliente_archivado', entidad: 'cliente', entidadId: c.id, efecto: 'Cliente archivado: sale de las listas activas y conserva sus pedidos e historial.' })
    return { clienteId: c.id }
  },

  crearPedido({ ent, cmd, cat, hoy, emitir }) {
    const r = cmd.datos ?? {}
    if (r.estado !== undefined && r.estado !== 'Consulta') throw new Rechazo('ESTADO_INICIAL', 'Todo pedido nuevo entra como Consulta.')
    const d = {
      clienteId: r.clienteId, areaId: r.areaId, tipoId: r.tipoId, descripcion: String(r.descripcion ?? '').trim(),
      fechaIngreso: r.fechaIngreso, vencimiento: r.vencimiento || null, honorario: valorHonorario(r.honorario),
    }
    conErrores(validarPedido(d, { clientes: ent.clientes, catalogo: cat, hoy }))
    const id = siguienteId(ent.pedidos, 'PED')
    ent.pedidos.push({
      id, ...d, honorarioOrigen: d.honorario, estado: 'Consulta', motivoDesistimiento: null, version: 1, creadoEn: cmd.instante,
      historial: [{ estadoAnterior: null, estadoNuevo: 'Consulta', instante: cmd.instante, nota: textoLibre(r.nota, 300) || 'Primera consulta registrada.', actor: cmd.actor.id, comandoId: cmd.id }],
    })
    emitir({ tipo: 'pedido_creado', entidad: 'pedido', entidadId: id, estadoAnterior: null, estadoNuevo: 'Consulta', efecto: `Alta del pedido. Honorario inicial: ${d.honorario ?? 'sin definir'}.`, saldoInicial: d.honorario })
    return { pedidoId: id }
  },

  editarPedido({ ent, cmd, cat, hoy, emitir }) {
    const p = exigir(ent.pedidos, cmd.entidadId, 'el pedido')
    const datos = cmd.datos ?? {}
    if ('estado' in datos) throw new Rechazo('CAMPO_NO_EDITABLE', 'El estado no se cambia editando el pedido: solo con los botones de transición de la tabla.', { estado: 'No editable.' })
    const corregibles = CAMPOS_CORREGIBLES.filter((k) => k in datos && datos[k] !== p[k])
    if (corregibles.length) throw new Rechazo('REQUIERE_REVISION', `Corregir ${corregibles.join(' y ')} de un pedido confirmado requiere una propuesta y la revisión de otra persona.`, Object.fromEntries(corregibles.map((k) => [k, 'Requiere revisión.'])))
    const otros = Object.keys(datos).filter((k) => !(CAMPOS_EDITABLES_PEDIDO as string[]).includes(k) && !esCorregible(k))
    if (otros.length) throw new Rechazo('CAMPO_NO_EDITABLE', `No se pueden editar: ${otros.join(', ')}.`)
    exigirAbierto(p)
    const nuevo = { ...p }
    for (const k of CAMPOS_EDITABLES_PEDIDO) if (k in datos) nuevo[k] = k === 'descripcion' ? String(datos[k] ?? '').trim() : datos[k]
    // Si el pedido conserva el cliente, puede estar archivado sin bloquear la edición de otros campos.
    const clientes = nuevo.clienteId === p.clienteId ? ent.clientes.map((c) => (c.id === p.clienteId ? { ...c, archivado: false } : c)) : ent.clientes
    conErrores(validarPedido(nuevo, { clientes, catalogo: cat, hoy, conHonorario: false }))
    if (nuevo.vencimiento && nuevo.fechaIngreso > nuevo.vencimiento) throw new Rechazo('DATOS_INVALIDOS', 'La fecha de ingreso no puede quedar después del vencimiento vigente.', { fechaIngreso: 'Posterior al vencimiento.' })
    if (nuevo.honorario !== null && nuevo.tipoId !== p.tipoId) {
      const err = errorHonorario(nuevo.honorario, buscarTipo(cat, nuevo.tipoId))
      if (err) throw new Rechazo('REQUIERE_REVISION', `El honorario vigente queda fuera del rango del nuevo tipo. ${err} Primero proponé la corrección del honorario.`, { tipoId: err })
    }
    const cambiados = CAMPOS_EDITABLES_PEDIDO.filter((k) => nuevo[k] !== p[k])
    if (!cambiados.length) throw new Rechazo('SIN_CAMBIOS', 'No hay cambios para guardar.')
    Object.assign(p, nuevo)
    p.version += 1
    emitir({ tipo: 'pedido_editado', entidad: 'pedido', entidadId: p.id, estadoAnterior: p.estado, estadoNuevo: p.estado, efecto: `Cambió: ${cambiados.join(', ')}.` })
    return { pedidoId: p.id }
  },

  transicionarPedido({ ent, cmd, cat, emitir }) {
    const p = exigir(ent.pedidos, cmd.entidadId, 'el pedido')
    const d = cmd.datos ?? {}
    const hacia = d.estadoNuevo
    if (!puedeTransicionar(p.estado, hacia)) {
      const permitidas = TRANSICIONES[p.estado] ?? []
      throw new Rechazo('TRANSICION_INVALIDA', `Un pedido ${p.estado} no puede pasar a ${hacia ?? '(sin estado)'}.${permitidas.length ? ` Puede pasar a: ${permitidas.join(' o ')}.` : ' Es un caso final: no tiene transiciones.'}`)
    }
    let importe = 0
    let motivo = null
    if (hacia === 'Presupuestado') {
      const tipo = buscarTipo(cat, p.tipoId)
      const enviado = valorHonorario(d.honorario)
      if (p.honorario === null) {
        if (enviado === null) throw new Rechazo('HONORARIO_REQUERIDO', 'Para pasar a Presupuestado hace falta un honorario.', { honorario: 'Obligatorio para presupuestar.' })
        const err = errorHonorario(enviado, tipo)
        if (err) throw new Rechazo('HONORARIO_INVALIDO', err, { honorario: err })
        p.honorario = enviado
        importe = enviado
      } else if (enviado !== null && enviado !== p.honorario) {
        throw new Rechazo('REQUIERE_REVISION', 'El pedido ya tiene honorario. Cambiarlo es una corrección y requiere revisión.', { honorario: 'Requiere revisión.' })
      }
    }
    if (hacia === 'Desistido') {
      motivo = String(d.motivo ?? '').trim()
      if (motivo.length < 5) throw new Rechazo('MOTIVO_REQUERIDO', 'Para pasar a Desistido hace falta un motivo (mínimo 5 caracteres).', { motivo: 'Obligatorio.' })
      p.motivoDesistimiento = motivo.slice(0, 300)
    }
    const anterior = p.estado
    p.estado = hacia
    p.version += 1
    const nota = textoLibre(d.nota, 300) || (motivo ? `Motivo: ${motivo}` : `Pasa a ${hacia}.`)
    p.historial.push({ estadoAnterior: anterior, estadoNuevo: hacia, instante: cmd.instante, nota, actor: cmd.actor.id, comandoId: cmd.id })
    emitir({ tipo: 'pedido_transicion', entidad: 'pedido', entidadId: p.id, estadoAnterior: anterior, estadoNuevo: hacia, efecto: importe ? `Honorario fijado al presupuestar: ${importe}.` : `Pasa de ${anterior} a ${hacia}.`, motivo, importe })
    return { pedidoId: p.id, estado: hacia }
  },

  proponerCorreccion({ ent, cmd, cat, emitir }) {
    const d = cmd.datos ?? {}
    const p = exigir(ent.pedidos, d.pedidoId, 'el pedido')
    exigirAbierto(p)
    const cambios = d.cambios ?? {}
    const claves = Object.keys(cambios)
    if (!claves.length) throw new Rechazo('SIN_CAMBIOS', 'La propuesta no tiene cambios.')
    const malas = claves.filter((k) => !esCorregible(k))
    if (malas.length) throw new Rechazo('CAMPO_NO_CORREGIBLE', `Solo se proponen correcciones de honorario o vencimiento (no: ${malas.join(', ')}).`)
    if (claves.every((k) => (cambios[k] ?? null) === campo(p, k))) throw new Rechazo('SIN_CAMBIOS', 'Los valores propuestos son iguales a los vigentes.')
    validarCambios(p, cambios, cat)
    const motivo = String(d.motivo ?? '').trim()
    if (motivo.length < 5) throw new Rechazo('MOTIVO_REQUERIDO', 'La propuesta necesita un motivo (mínimo 5 caracteres).', { motivo: 'Obligatorio.' })
    const id = siguienteId(ent.propuestas, 'PROP')
    ent.propuestas.push({
      id, pedidoId: p.id, versionPartida: p.version, anterior: Object.fromEntries(claves.map((k) => [k, campo(p, k)])), cambios, motivo: motivo.slice(0, 300),
      creador: cmd.actor.id, creadaEn: cmd.instante, estado: 'pendiente', decisor: null, decididaEn: null, justificacion: null, ajusteId: null,
    })
    emitir({ tipo: 'propuesta_creada', entidad: 'propuesta', entidadId: id, estadoAnterior: null, estadoNuevo: 'pendiente', efecto: `Propuesta sobre ${p.id}. No mueve nada hasta que se acepte.`, motivo })
    return { propuestaId: id }
  },

  decidirPropuesta({ ent, cmd, cat, emitir }) {
    const prop = exigir(ent.propuestas, cmd.entidadId, 'la propuesta')
    if (prop.estado !== 'pendiente') throw new Rechazo('PROPUESTA_DECIDIDA', `La propuesta ya está ${prop.estado}.`)
    if (prop.creador === cmd.actor.id) throw new Rechazo('CREADOR_NO_DECIDE', 'Quien creó la propuesta no puede decidirla. Tiene que revisarla otra persona.')
    const decision = cmd.datos?.decision
    if (!['aceptar', 'rechazar'].includes(decision)) throw new Rechazo('DATOS_INVALIDOS', 'La decisión tiene que ser aceptar o rechazar.')
    const justificacion = String(cmd.datos?.justificacion ?? '').trim()
    if (justificacion.length < 5) throw new Rechazo('JUSTIFICACION_REQUERIDA', 'Aceptar o rechazar requiere una justificación (mínimo 5 caracteres).', { justificacion: 'Obligatoria.' })
    const cerrar = (estado: 'aceptada' | 'rechazada') => Object.assign(prop, { estado, decisor: cmd.actor.id, decididaEn: cmd.instante, justificacion: justificacion.slice(0, 300) })

    if (decision === 'rechazar') {
      cerrar('rechazada')
      emitir({ tipo: 'propuesta_rechazada', entidad: 'propuesta', entidadId: prop.id, estadoAnterior: 'pendiente', estadoNuevo: 'rechazada', efecto: 'Rechazada. El pedido no cambió.', motivo: justificacion })
      return { propuestaId: prop.id, estado: 'rechazada' }
    }

    // Aceptar revalida todo con el estado vigente: versión, caso abierto y rangos.
    const p = exigir(ent.pedidos, prop.pedidoId, 'el pedido')
    exigirAbierto(p)
    if (p.version !== prop.versionPartida) {
      throw new Rechazo('REVISION_DESACTUALIZADA', `El pedido ${p.id} cambió desde que se hizo la propuesta (versión ${prop.versionPartida}, ahora ${p.version}). No se aplicó nada: rechazala y proponé de nuevo con los datos actuales.`)
    }
    validarCambios(p, prop.cambios, cat)
    const antes = Object.fromEntries(Object.keys(prop.cambios).map((k) => [k, campo(p, k)])) as Record<string, any>
    if ('honorario' in prop.cambios) p.honorario = prop.cambios.honorario as number
    if ('vencimiento' in prop.cambios) p.vencimiento = prop.cambios.vencimiento || null
    p.version += 1
    const despues = Object.fromEntries(Object.keys(prop.cambios).map((k) => [k, campo(p, k)]))
    const delta = 'honorario' in prop.cambios ? (p.honorario ?? 0) - (antes.honorario ?? 0) : 0
    const ajusteId = siguienteId(ent.ajustes, 'AJU')
    ent.ajustes.push({ id: ajusteId, pedidoId: p.id, propuestaId: prop.id, antes, despues, deltaHonorario: delta, motivo: prop.motivo, instante: cmd.instante })
    cerrar('aceptada')
    prop.ajusteId = ajusteId
    emitir({ tipo: 'propuesta_aceptada', entidad: 'propuesta', entidadId: prop.id, estadoAnterior: 'pendiente', estadoNuevo: 'aceptada', efecto: `Aceptada: crea el ajuste ${ajusteId}.`, motivo: justificacion })
    emitir({ tipo: 'ajuste_aplicado', entidad: 'pedido', entidadId: p.id, estadoAnterior: JSON.stringify(antes), estadoNuevo: JSON.stringify(despues), efecto: `Corrección vinculada a ${prop.id}.`, motivo: prop.motivo, importe: delta, ajusteId })
    return { propuestaId: prop.id, estado: 'aceptada', ajusteId }
  },
}

function validarCambios(p: Pedido, cambios: Record<string, any>, cat: Catalogo) {
  if ('honorario' in cambios) {
    const err = errorHonorario(cambios.honorario, buscarTipo(cat, p.tipoId))
    if (err) throw new Rechazo('HONORARIO_INVALIDO', err, { honorario: err })
  }
  if ('vencimiento' in cambios) {
    const v = cambios.vencimiento || null
    if (v !== null && !esFecha(v)) throw new Rechazo('DATOS_INVALIDOS', 'La fecha de vencimiento no es válida.', { vencimiento: 'Fecha inválida.' })
    if (v !== null && v < p.fechaIngreso) throw new Rechazo('DATOS_INVALIDOS', 'El vencimiento no puede ser anterior a la fecha de ingreso.', { vencimiento: 'Anterior al ingreso.' })
  }
}

/**
 * Aplica un comando. Devuelve { ok:true, estado, resultado, eventos, repetido? } o { ok:false, error }.
 * Un rechazo deja el estado recibido intacto: la operación se confirma o se rechaza completa.
 */
export function despachar(estado: EstadoApp, cmd: Comando, catalogo: Catalogo = CATALOGO): Resultado {
  if (!cmd || typeof cmd.id !== 'string' || !cmd.id.trim()) return rechazo('COMANDO_INVALIDO', 'El comando no tiene id de operación.')
  if (!MANEJADORES[cmd.tipo]) return rechazo('TIPO_DESCONOCIDO', `Comando desconocido: ${cmd.tipo}.`)

  const previo = estado.comandos.find((c) => c.id === cmd.id)
  if (previo) {
    if (huella(previo) === huella(cmd)) return { ok: true, estado, resultado: previo.resultado, eventos: [], repetido: true }
    return rechazo('ID_REUTILIZADO', `El id ${cmd.id} ya se usó con otros datos. No se escribió nada.`)
  }

  const perfil = cmd.actor?.perfil
  if (!PERFILES[perfil] || PERFILES[perfil].actor.id !== cmd.actor?.id) return rechazo('ACTOR_INVALIDO', 'El actor no corresponde a ningún perfil de demo.')
  if (!PERMISOS[cmd.tipo].includes(perfil)) {
    return rechazo('SIN_PERMISO', `El perfil ${PERFILES[perfil].nombre} no puede ${NOMBRE_COMANDO[cmd.tipo]}. (Permiso de demo, no es seguridad real.)`)
  }
  if (cmd.revisionEsperada !== estado.revision) {
    return rechazo('CONFLICTO_REVISION', `Los datos cambiaron mientras editabas (esperabas la revisión ${cmd.revisionEsperada} y la vigente es ${estado.revision}). No se guardó nada: actualizá y volvé a revisar.`)
  }
  if (typeof cmd.instante !== 'string' || Number.isNaN(Date.parse(cmd.instante))) return rechazo('COMANDO_INVALIDO', 'El comando no tiene un instante válido.')

  const ent = structuredClone(estado.entidades)
  const nuevos: Emision[] = []
  let resultado: Record<string, unknown>
  try {
    resultado = MANEJADORES[cmd.tipo]({ ent, cmd, cat: catalogo, hoy: hoyEn(cmd.instante, catalogo.zona), emitir: (e) => nuevos.push(e) })
  } catch (e) {
    if (e instanceof Rechazo) return rechazo(e.codigo, e.message, e.campos)
    throw e
  }
  const revision = estado.revision + 1
  const eventos: Evento[] = []
  for (const e of nuevos) {
    eventos.push({ id: siguienteId([...estado.eventos, ...eventos], 'EVT'), comandoId: cmd.id, revision, instante: cmd.instante, actor: cmd.actor.id, estadoAnterior: null, estadoNuevo: null, motivo: null, importe: 0, ...e })
  }
  const registro: ComandoAplicado = {
    id: cmd.id, tipo: cmd.tipo, entidadId: cmd.entidadId ?? null, actor: { ...cmd.actor }, instante: cmd.instante,
    revisionEsperada: cmd.revisionEsperada, datos: cmd.datos ?? {}, revisionResultante: revision, resultado,
  }
  return {
    ok: true, resultado, eventos,
    estado: { ...estado, revision, entidades: ent, eventos: [...estado.eventos, ...eventos], comandos: [...estado.comandos, registro] },
  }
}

export function armarComando({ id, tipo, entidadId = null, perfil, revisionEsperada, datos = {}, instante }: { id: string; tipo: TipoComando; entidadId?: string | null; perfil: PerfilId; revisionEsperada: number; datos?: Record<string, any>; instante: string }): Comando {
  return { id, tipo, entidadId, actor: { id: PERFILES[perfil].actor.id, perfil }, instante, revisionEsperada, datos }
}

export const puede = (perfil: PerfilId, tipo: TipoComando): boolean => PERMISOS[tipo]?.includes(perfil) ?? false
export const nombreActor = (id: string): string => Object.values(PERFILES).find((p) => p.actor.id === id)?.actor.nombre ?? id
