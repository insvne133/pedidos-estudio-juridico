// Consultas derivadas: filtros del tablero, indicadores, bitácora, conciliación y CSV.
// Nada de esto se guarda: se recalcula siempre desde los registros de origen.
import { diasEntre } from './fechas'
import { esAbierto, marcaVencimiento, normalizar } from './reglas'
import type { Catalogo, Cliente, ComandoAplicado, EstadoApp, Evento, Pedido } from './tipos'

export interface FiltroPedidos { estado?: string; areaId?: string; clienteId?: string; texto?: string }

/** Filtros combinables. El texto busca por número (PED-0004, 0004 o 4) o por nombre del cliente, sin tildes ni mayúsculas. */
export function filtrarPedidos(pedidos: Pedido[], clientes: Cliente[], f: FiltroPedidos): Pedido[] {
  const porId = new Map(clientes.map((c) => [c.id, c]))
  const t = normalizar(f.texto)
  const num = t.replace(/^ped-?/, '')
  return pedidos.filter((p) => {
    if (f.estado && p.estado !== f.estado) return false
    if (f.areaId && p.areaId !== f.areaId) return false
    if (f.clienteId && p.clienteId !== f.clienteId) return false
    if (!t) return true
    const n = p.id.split('-')[1]
    const coincideNumero = /^\d+$/.test(num) && (n === num.padStart(4, '0') || n.includes(num))
    return coincideNumero || normalizar(p.id).includes(t) || normalizar(porId.get(p.clienteId)?.nombre).includes(t)
  })
}

/** Orden del tablero: primero vencidos y próximos (por días), después el resto por vencimiento y número. */
export function ordenarTablero(pedidos: Pedido[], hoy: string, diasAviso: number): Pedido[] {
  const clave = (p: Pedido) => {
    const m = marcaVencimiento(p, hoy, diasAviso)
    if (m) return [0, m.dias]
    if (esAbierto(p.estado) && p.vencimiento) return [1, diasEntre(hoy, p.vencimiento)]
    return [esAbierto(p.estado) ? 2 : 3, 0]
  }
  return [...pedidos].sort((a, b) => {
    const ka = clave(a), kb = clave(b)
    return ka[0] - kb[0] || ka[1] - kb[1] || a.id.localeCompare(b.id)
  })
}

export interface Indicadores {
  total: number
  abiertos: number
  conMarca: number
  vencidos: number
  /** null = sin datos aplicables (se muestra «Sin datos», nunca 0). */
  honorarioPromedio: number | null
  porcentajeConMarca: number | null
  honorarioTotal: number
}

export function indicadores(pedidos: Pedido[], hoy: string, diasAviso: number): Indicadores {
  const abiertos = pedidos.filter((p) => esAbierto(p.estado))
  const marcas = abiertos.map((p) => marcaVencimiento(p, hoy, diasAviso)).filter(Boolean)
  const conHon = pedidos.filter((p) => Number.isInteger(p.honorario))
  const suma = conHon.reduce((s, p) => s + (p.honorario ?? 0), 0)
  return {
    total: pedidos.length,
    abiertos: abiertos.length,
    conMarca: marcas.length,
    vencidos: marcas.filter((m) => m!.tipo === 'vencido').length,
    honorarioPromedio: conHon.length ? Math.round(suma / conHon.length) : null,
    porcentajeConMarca: abiertos.length ? Math.round((marcas.length / abiertos.length) * 100) : null,
    honorarioTotal: suma,
  }
}

// ---------- bitácora ----------
export interface FiltroBitacora { tipo?: string; pedidoId?: string; actor?: string }
export interface Operacion { comando: ComandoAplicado; eventos: Evento[]; importe: number }

/** Una fila por comando aplicado (una operación aceptada aparece una sola vez), con sus eventos. */
export function operaciones(estado: EstadoApp, f: FiltroBitacora = {}): Operacion[] {
  const porComando = new Map<string, Evento[]>()
  for (const e of estado.eventos) porComando.set(e.comandoId, [...(porComando.get(e.comandoId) ?? []), e])
  const pedidoDe = (e: Evento) => (e.entidad === 'pedido' ? e.entidadId : e.entidad === 'propuesta' ? estado.entidades.propuestas.find((p) => p.id === e.entidadId)?.pedidoId : undefined)
  return estado.comandos
    .map((c) => {
      const eventos = porComando.get(c.id) ?? []
      return { comando: c, eventos, importe: eventos.reduce((s, e) => s + e.importe, 0) }
    })
    .filter((o) => (!f.tipo || o.comando.tipo === f.tipo) && (!f.actor || o.comando.actor.id === f.actor) && (!f.pedidoId || o.eventos.some((e) => pedidoDe(e) === f.pedidoId)))
    .reverse()
}

// ---------- conciliación ----------
export interface FilaConciliacion {
  pedidoId: string
  clienteId: string
  estado: string
  inicial: number
  movimientos: { eventoId: string; comandoId: string; tipo: string; importe: number; ajusteId?: string }[]
  sumaMovimientos: number
  calculado: number
  registrado: number
  coincide: boolean
}
export interface Conciliacion { filas: FilaConciliacion[]; totales: { inicial: number; movimientos: number; calculado: number; registrado: number; diferencias: number; ajustesAceptados: number } }

/**
 * Para cada pedido: saldo inicial (honorario al alta) + movimientos aplicados (eventos con importe)
 * = honorario calculado, que se compara con el honorario registrado en el pedido.
 */
export function conciliar(estado: EstadoApp, f: FiltroPedidos = {}): Conciliacion {
  const pedidos = filtrarPedidos(estado.entidades.pedidos, estado.entidades.clientes, f)
  const filas = pedidos.map((p) => {
    const movimientos = estado.eventos
      .filter((e) => e.entidad === 'pedido' && e.entidadId === p.id && e.importe !== 0)
      .map((e) => ({ eventoId: e.id, comandoId: e.comandoId, tipo: e.tipo, importe: e.importe, ajusteId: e.ajusteId }))
    const inicial = p.honorarioOrigen ?? 0
    const sumaMovimientos = movimientos.reduce((s, m) => s + m.importe, 0)
    const calculado = inicial + sumaMovimientos
    const registrado = p.honorario ?? 0
    return { pedidoId: p.id, clienteId: p.clienteId, estado: p.estado, inicial, movimientos, sumaMovimientos, calculado, registrado, coincide: calculado === registrado }
  })
  const ids = new Set(pedidos.map((p) => p.id))
  const sum = (k: 'inicial' | 'sumaMovimientos' | 'calculado' | 'registrado') => filas.reduce((s, r) => s + r[k], 0)
  return {
    filas,
    totales: {
      inicial: sum('inicial'), movimientos: sum('sumaMovimientos'), calculado: sum('calculado'), registrado: sum('registrado'),
      diferencias: filas.filter((r) => !r.coincide).length,
      ajustesAceptados: estado.entidades.ajustes.filter((a) => ids.has(a.pedidoId)).length,
    },
  }
}

// ---------- CSV ----------
const celda = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v)
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
export const aCSV = (filas: unknown[][]) => filas.map((f) => f.map(celda).join(',')).join('\n')

export function csvBitacora(ops: Operacion[]): string {
  const filas: unknown[][] = [['comando_id', 'revision', 'instante', 'actor', 'operacion', 'evento_id', 'evento', 'entidad', 'entidad_id', 'estado_anterior', 'estado_nuevo', 'importe', 'motivo']]
  for (const o of ops) for (const e of o.eventos) filas.push([o.comando.id, e.revision, e.instante, o.comando.actor.id, o.comando.tipo, e.id, e.tipo, e.entidad, e.entidadId, e.estadoAnterior, e.estadoNuevo, e.importe, e.motivo])
  filas.push(['TOTAL', '', '', '', `${ops.length} operaciones`, `${ops.reduce((s, o) => s + o.eventos.length, 0)} eventos`, '', '', '', '', '', ops.reduce((s, o) => s + o.importe, 0), ''])
  return aCSV(filas)
}

export function csvConciliacion(c: Conciliacion): string {
  const filas: unknown[][] = [['pedido_id', 'cliente_id', 'estado', 'saldo_inicial', 'movimientos', 'eventos', 'calculado', 'registrado', 'coincide']]
  for (const r of c.filas) filas.push([r.pedidoId, r.clienteId, r.estado, r.inicial, r.sumaMovimientos, r.movimientos.map((m) => m.eventoId).join(' '), r.calculado, r.registrado, r.coincide ? 'si' : 'no'])
  filas.push(['TOTAL', '', `${c.filas.length} pedidos`, c.totales.inicial, c.totales.movimientos, '', c.totales.calculado, c.totales.registrado, c.totales.diferencias ? `${c.totales.diferencias} diferencias` : 'si'])
  return aCSV(filas)
}
