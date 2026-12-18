import { beforeEach, describe, expect, it } from 'vitest'
import { CATALOGO } from '../config'
import { AHORA, cmd, HOY, reiniciarIds } from './_ayuda.test-utils'
import { conciliar, csvBitacora, csvConciliacion, filtrarPedidos, indicadores, operaciones } from './consultas'
import { sumarDias } from './fechas'
import { despachar, PERMISOS } from './motor'
import { ESTADOS, marcaVencimiento, puedeTransicionar, TRANSICIONES } from './reglas'
import { crearSemilla } from './semilla'
import type { EstadoApp, Resultado, TipoComando } from './tipos'

const ok = (r: Resultado) => {
  if (!r.ok) throw new Error(`Se esperaba éxito: ${r.error.codigo} ${r.error.mensaje}`)
  return r
}
const error = (r: Resultado) => {
  if (r.ok) throw new Error('Se esperaba un rechazo')
  return r.error
}
const pedido = (e: EstadoApp, id: string) => e.entidades.pedidos.find((p) => p.id === id)!

let e: EstadoApp
beforeEach(() => {
  reiniciarIds()
  e = crearSemilla(AHORA)
})

describe('semilla', () => {
  it('carga 5 áreas, 10 tipos, 10 clientes (8 personas y 2 empresas) y 18 pedidos en los seis estados', () => {
    expect(CATALOGO.areas).toHaveLength(5)
    expect(CATALOGO.tipos).toHaveLength(10)
    const { clientes, pedidos } = e.entidades
    expect(clientes.filter((c) => c.tipo === 'Persona')).toHaveLength(8)
    expect(clientes.filter((c) => c.tipo === 'Empresa')).toHaveLength(2)
    expect(pedidos).toHaveLength(18)
    for (const s of ESTADOS) expect(pedidos.some((p) => p.estado === s)).toBe(true)
  })

  it('tiene dos vencimientos en los próximos 3 días, uno vencido y un cliente con tres pedidos', () => {
    const marcas = e.entidades.pedidos.map((p) => marcaVencimiento(p, HOY, 3)).filter(Boolean)
    expect(marcas.filter((m) => m!.tipo === 'proximo')).toHaveLength(2)
    expect(marcas.filter((m) => m!.tipo === 'vencido')).toHaveLength(1)
    const cuenta = new Map<string, number>()
    for (const p of e.entidades.pedidos) cuenta.set(p.clienteId, (cuenta.get(p.clienteId) ?? 0) + 1)
    expect([...cuenta.values()].filter((n) => n === 3)).toHaveLength(1)
  })

  it('las fechas se calculan desde hoy y ninguna fecha de ingreso es futura', () => {
    expect(pedido(e, 'PED-0018').fechaIngreso).toBe(HOY)
    expect(pedido(e, 'PED-0001').vencimiento).toBe(sumarDias(HOY, 2))
    for (const p of e.entidades.pedidos) expect(p.fechaIngreso <= HOY).toBe(true)
    for (const p of e.entidades.pedidos) for (const h of p.historial) expect(h.instante <= AHORA).toBe(true)
  })
})

describe('tabla de transiciones', () => {
  it('el motor acepta exactamente las transiciones de la tabla', () => {
    for (const desde of ESTADOS) for (const hacia of ESTADOS) expect(puedeTransicionar(desde, hacia)).toBe(TRANSICIONES[desde].includes(hacia))
    expect(TRANSICIONES.Cerrado).toEqual([])
    expect(TRANSICIONES.Desistido).toEqual([])
  })

  it('rechaza saltos y deja el estado intacto', () => {
    const copia = JSON.stringify(e)
    // PED-0007 está en Consulta: no puede saltar a En curso
    expect(error(despachar(e, cmd(e, 'transicionarPedido', { estadoNuevo: 'En curso' }, { entidadId: 'PED-0007' }))).codigo).toBe('TRANSICION_INVALIDA')
    expect(JSON.stringify(e)).toBe(copia)
  })

  it('recorre el circuito completo y cada cambio queda en el historial', () => {
    let s = e
    for (const [hacia, extra] of [['Abierto', {}], ['Presupuestado', {}], ['En curso', {}], ['Cerrado', {}]] as const) {
      s = ok(despachar(s, cmd(s, 'transicionarPedido', { estadoNuevo: hacia, ...extra }, { entidadId: 'PED-0007' }))).estado
    }
    const p = pedido(s, 'PED-0007')
    expect(p.historial.map((h) => h.estadoNuevo)).toEqual(['Consulta', 'Abierto', 'Presupuestado', 'En curso', 'Cerrado'])
    expect(p.historial.slice(1).every((h) => h.instante === AHORA && h.nota.length > 0)).toBe(true)
  })
})

describe('marca de vencimiento (reloj fijo)', () => {
  const p = (vencimiento: string | null, estado = 'En curso') => ({ estado, vencimiento }) as any
  it('marca de hoy a 3 días inclusive y los vencidos; no marca a 4 días', () => {
    expect(marcaVencimiento(p(HOY), HOY)?.tipo).toBe('proximo')
    expect(marcaVencimiento(p(sumarDias(HOY, 3)), HOY)?.tipo).toBe('proximo')
    expect(marcaVencimiento(p(sumarDias(HOY, 4)), HOY)).toBe(null)
    expect(marcaVencimiento(p(sumarDias(HOY, -1)), HOY)?.tipo).toBe('vencido')
    expect(marcaVencimiento(p(null), HOY)).toBe(null)
  })
  it('Cerrados y Desistidos nunca se marcan', () => {
    expect(marcaVencimiento(p(sumarDias(HOY, -10), 'Cerrado'), HOY)).toBe(null)
    expect(marcaVencimiento(p(HOY, 'Desistido'), HOY)).toBe(null)
  })
})

describe('validaciones de alta', () => {
  const base = { clienteId: 'CLI-0002', areaId: 'laboral', tipoId: 'despido', descripcion: 'x'.repeat(20), fechaIngreso: HOY, vencimiento: null, honorario: 30000 }
  it('descripción de 20 a 500 caracteres', () => {
    expect(error(despachar(e, cmd(e, 'crearPedido', { ...base, descripcion: 'x'.repeat(19) }))).campos).toHaveProperty('descripcion')
    expect(error(despachar(e, cmd(e, 'crearPedido', { ...base, descripcion: 'x'.repeat(501) }))).campos).toHaveProperty('descripcion')
    ok(despachar(e, cmd(e, 'crearPedido', { ...base, descripcion: 'x'.repeat(500) })))
  })
  it('fecha de ingreso no posterior a hoy y vencimiento no anterior al ingreso', () => {
    expect(error(despachar(e, cmd(e, 'crearPedido', { ...base, fechaIngreso: sumarDias(HOY, 1) }))).campos).toHaveProperty('fechaIngreso')
    expect(error(despachar(e, cmd(e, 'crearPedido', { ...base, fechaIngreso: sumarDias(HOY, -2), vencimiento: sumarDias(HOY, -3) }))).campos).toHaveProperty('vencimiento')
    ok(despachar(e, cmd(e, 'crearPedido', { ...base, fechaIngreso: sumarDias(HOY, -2), vencimiento: sumarDias(HOY, -2) })))
  })
  it('honorario entre el mínimo y el doble de la lista, límites inclusivos', () => {
    expect(error(despachar(e, cmd(e, 'crearPedido', { ...base, honorario: 19999 }))).campos).toHaveProperty('honorario')
    expect(error(despachar(e, cmd(e, 'crearPedido', { ...base, honorario: 60001 }))).campos).toHaveProperty('honorario')
    ok(despachar(e, cmd(e, 'crearPedido', { ...base, honorario: 20000 })))
    ok(despachar(e, cmd(e, 'crearPedido', { ...base, honorario: 60000 })))
  })
  it('tipo de asunto encadenado al área y cliente obligatorio', () => {
    expect(error(despachar(e, cmd(e, 'crearPedido', { ...base, tipoId: 'divorcio' }))).campos).toHaveProperty('tipoId')
    expect(error(despachar(e, cmd(e, 'crearPedido', { ...base, clienteId: '' }))).campos).toHaveProperty('clienteId')
  })
  it('todo pedido nuevo entra como Consulta', () => {
    expect(error(despachar(e, cmd(e, 'crearPedido', { ...base, estado: 'Cerrado' }))).codigo).toBe('ESTADO_INICIAL')
    const r = ok(despachar(e, cmd(e, 'crearPedido', base)))
    expect(pedido(r.estado, 'PED-0019').estado).toBe('Consulta')
  })
})

describe('clientes', () => {
  const nuevo = { nombre: 'Cliente Nuevo', tipo: 'Persona', documento: '6.000.000-1', correo: 'nuevo@example.com', localidad: 'Paysandú' }
  it('el documento no se repite (ignora puntos y guiones)', () => {
    expect(error(despachar(e, cmd(e, 'crearCliente', { ...nuevo, documento: '45123381' }))).campos).toHaveProperty('documento')
    ok(despachar(e, cmd(e, 'crearCliente', nuevo)))
  })
  it('correo con formato válido y localidad de la lista', () => {
    const err = error(despachar(e, cmd(e, 'crearCliente', { ...nuevo, correo: 'sin-arroba', localidad: 'Montevideo' })))
    expect(err.campos).toHaveProperty('correo')
    expect(err.campos).toHaveProperty('localidad')
  })
  it('no se archiva un cliente con pedidos abiertos; sí uno con solo pedidos finales', () => {
    expect(error(despachar(e, cmd(e, 'archivarCliente', {}, { entidadId: 'CLI-0001' }))).codigo).toBe('CLIENTE_CON_PEDIDOS_ABIERTOS')
    let s = ok(despachar(e, cmd(e, 'crearCliente', nuevo))).estado
    s = ok(despachar(s, cmd(s, 'archivarCliente', {}, { entidadId: 'CLI-0011' }))).estado
    expect(s.entidades.clientes.find((c) => c.id === 'CLI-0011')?.archivado).toBe(true)
  })
})

describe('comandos idempotentes', () => {
  it('el mismo id con los mismos datos produce un solo efecto y devuelve el mismo resultado', () => {
    const c = cmd(e, 'transicionarPedido', { estadoNuevo: 'Abierto', nota: 'ok' }, { entidadId: 'PED-0007', id: 'repetido-1' })
    const r1 = ok(despachar(e, c))
    const r2 = ok(despachar(r1.estado, { ...c, instante: '2026-03-10T15:05:00.000Z' }))
    expect(r2.repetido).toBe(true)
    expect(r2.resultado).toEqual(r1.resultado)
    expect(r2.estado).toBe(r1.estado)
    expect(pedido(r2.estado, 'PED-0007').historial).toHaveLength(2)
    expect(r2.estado.comandos.filter((x) => x.id === 'repetido-1')).toHaveLength(1)
  })
  it('el mismo id con otros datos se rechaza sin escrituras', () => {
    const c = cmd(e, 'transicionarPedido', { estadoNuevo: 'Abierto' }, { entidadId: 'PED-0007', id: 'repetido-2' })
    const r1 = ok(despachar(e, c))
    const copia = JSON.stringify(r1.estado)
    const r2 = despachar(r1.estado, { ...c, datos: { estadoNuevo: 'Desistido', motivo: 'Otro motivo distinto' } })
    expect(error(r2).codigo).toBe('ID_REUTILIZADO')
    expect(JSON.stringify(r1.estado)).toBe(copia)
  })
})

describe('revisiones y propuestas', () => {
  const proponer = (s: EstadoApp, cambios: Record<string, unknown>, perfil: 'operacion' | 'revisor' = 'operacion') =>
    ok(despachar(s, cmd(s, 'proponerCorreccion', { pedidoId: 'PED-0005', cambios, motivo: 'Se amplió el alcance del trabajo' }, { perfil })))

  it('una propuesta no mueve recursos hasta que se acepta', () => {
    const r = proponer(e, { honorario: 30000 })
    expect(pedido(r.estado, 'PED-0005').honorario).toBe(25000)
    expect(r.estado.entidades.ajustes).toHaveLength(0)
    expect(r.estado.entidades.propuestas[0]).toMatchObject({ estado: 'pendiente', anterior: { honorario: 25000 }, cambios: { honorario: 30000 } })
  })

  it('el creador no puede aprobarla, ni siquiera invocando el motor directamente', () => {
    const s = proponer(e, { honorario: 30000 }, 'revisor').estado
    const err = error(despachar(s, cmd(s, 'decidirPropuesta', { decision: 'aceptar', justificacion: 'Me la apruebo' }, { perfil: 'revisor', entidadId: 'PROP-0001' })))
    expect(err.codigo).toBe('CREADOR_NO_DECIDE')
  })

  it('Operación y Auditor no deciden; Auditor no cambia ningún dato (permisos de demo en el motor)', () => {
    const s = proponer(e, { honorario: 30000 }).estado
    expect(error(despachar(s, cmd(s, 'decidirPropuesta', { decision: 'aceptar', justificacion: 'Lo apruebo yo' }, { entidadId: 'PROP-0001' }))).codigo).toBe('SIN_PERMISO')
    for (const tipo of Object.keys(PERMISOS) as TipoComando[]) {
      expect(error(despachar(s, cmd(s, tipo, {}, { perfil: 'auditor', entidadId: 'PED-0001' }))).codigo).toBe('SIN_PERMISO')
    }
  })

  it('aceptar crea un ajuste vinculado, conserva antecedentes y concilia', () => {
    let s = proponer(e, { honorario: 30000, vencimiento: sumarDias(HOY, 20) }).estado
    const historialAntes = JSON.stringify(pedido(s, 'PED-0005').historial)
    const r = ok(despachar(s, cmd(s, 'decidirPropuesta', { decision: 'aceptar', justificacion: 'Corresponde por el nuevo alcance' }, { perfil: 'revisor', entidadId: 'PROP-0001' })))
    s = r.estado
    const p = pedido(s, 'PED-0005')
    expect(p.honorario).toBe(30000)
    expect(p.honorarioOrigen).toBe(25000)
    expect(p.vencimiento).toBe(sumarDias(HOY, 20))
    expect(JSON.stringify(p.historial)).toBe(historialAntes)
    expect(s.entidades.ajustes[0]).toMatchObject({ id: 'AJU-0001', propuestaId: 'PROP-0001', antes: { honorario: 25000 }, despues: { honorario: 30000 }, deltaHonorario: 5000 })
    expect(s.entidades.propuestas[0]).toMatchObject({ estado: 'aceptada', creador: 'op-valentina', decisor: 'rev-martin', ajusteId: 'AJU-0001' })
    const fila = conciliar(s).filas.find((f) => f.pedidoId === 'PED-0005')!
    expect(fila).toMatchObject({ inicial: 25000, sumaMovimientos: 5000, calculado: 30000, registrado: 30000, coincide: true })
  })

  it('rechazar exige justificación y no cambia el pedido', () => {
    const s = proponer(e, { honorario: 30000 }).estado
    expect(error(despachar(s, cmd(s, 'decidirPropuesta', { decision: 'rechazar', justificacion: '' }, { perfil: 'revisor', entidadId: 'PROP-0001' }))).codigo).toBe('JUSTIFICACION_REQUERIDA')
    const r = ok(despachar(s, cmd(s, 'decidirPropuesta', { decision: 'rechazar', justificacion: 'El presupuesto ya fue aceptado' }, { perfil: 'revisor', entidadId: 'PROP-0001' })))
    expect(pedido(r.estado, 'PED-0005').honorario).toBe(25000)
    expect(r.estado.entidades.ajustes).toHaveLength(0)
  })

  it('una propuesta desactualizada conserva el estado confirmado y explica la condición', () => {
    let s = proponer(e, { honorario: 30000 }).estado
    s = ok(despachar(s, cmd(s, 'transicionarPedido', { estadoNuevo: 'En curso' }, { entidadId: 'PED-0005' }))).estado
    const copia = JSON.stringify(s)
    const err = error(despachar(s, cmd(s, 'decidirPropuesta', { decision: 'aceptar', justificacion: 'Todo en orden' }, { perfil: 'revisor', entidadId: 'PROP-0001' })))
    expect(err.codigo).toBe('REVISION_DESACTUALIZADA')
    expect(err.mensaje).toMatch(/versión 1, ahora 2/)
    expect(JSON.stringify(s)).toBe(copia)
  })

  it('una revisión esperada anterior a la vigente es un conflicto explícito sin escrituras', () => {
    const s = ok(despachar(e, cmd(e, 'transicionarPedido', { estadoNuevo: 'Abierto' }, { entidadId: 'PED-0007' }))).estado
    const copia = JSON.stringify(s)
    const err = error(despachar(s, cmd(s, 'transicionarPedido', { estadoNuevo: 'Abierto' }, { entidadId: 'PED-0010', revision: e.revision })))
    expect(err.codigo).toBe('CONFLICTO_REVISION')
    expect(JSON.stringify(s)).toBe(copia)
  })

  it('al aceptar se revalida el requisito: si el caso pasó a final, no se reabre', () => {
    let s = proponer(e, { vencimiento: sumarDias(HOY, 40) }).estado
    s = ok(despachar(s, cmd(s, 'transicionarPedido', { estadoNuevo: 'Desistido', motivo: 'Desiste el cliente' }, { entidadId: 'PED-0005' }))).estado
    expect(error(despachar(s, cmd(s, 'decidirPropuesta', { decision: 'aceptar', justificacion: 'Está bien' }, { perfil: 'revisor', entidadId: 'PROP-0001' }))).codigo).toBe('ESTADO_FINAL')
  })
})

describe('tablero, indicadores y conciliación', () => {
  it('los filtros se combinan con el buscador', () => {
    const { pedidos, clientes } = e.entidades
    expect(filtrarPedidos(pedidos, clientes, { clienteId: 'CLI-0001' })).toHaveLength(3)
    expect(filtrarPedidos(pedidos, clientes, { clienteId: 'CLI-0001', estado: 'En curso' }).map((p) => p.id)).toEqual(['PED-0001'])
    expect(filtrarPedidos(pedidos, clientes, { texto: 'suarez' })).toHaveLength(3)
    expect(filtrarPedidos(pedidos, clientes, { texto: 'PED-0004' }).map((p) => p.id)).toEqual(['PED-0004'])
    expect(filtrarPedidos(pedidos, clientes, { texto: 'suárez', areaId: 'familia' }).map((p) => p.id)).toEqual(['PED-0001'])
    expect(filtrarPedidos(pedidos, clientes, { texto: 'nadie', estado: 'Cerrado' })).toHaveLength(0)
  })

  it('sin datos aplicables los indicadores son null (se muestra «Sin datos», nunca 0)', () => {
    const vacio = indicadores([], HOY, 3)
    expect(vacio.honorarioPromedio).toBe(null)
    expect(vacio.porcentajeConMarca).toBe(null)
    const finales = indicadores(e.entidades.pedidos.filter((p) => p.estado === 'Cerrado'), HOY, 3)
    expect(finales.porcentajeConMarca).toBe(null)
  })

  it('la bitácora y los CSV concilian con sus registros de origen y filtros', () => {
    let s = e
    s = ok(despachar(s, cmd(s, 'transicionarPedido', { estadoNuevo: 'Presupuestado', honorario: 15000 }, { entidadId: 'PED-0002' }))).estado
    s = ok(despachar(s, cmd(s, 'proponerCorreccion', { pedidoId: 'PED-0002', cambios: { honorario: 18000 }, motivo: 'Se suma un codicilo' }))).estado
    s = ok(despachar(s, cmd(s, 'decidirPropuesta', { decision: 'aceptar', justificacion: 'Justificado' }, { perfil: 'revisor', entidadId: 'PROP-0001' }))).estado
    const c = conciliar(s)
    expect(c.totales.diferencias).toBe(0)
    expect(c.totales.calculado).toBe(c.totales.registrado)
    const p2 = c.filas.find((f) => f.pedidoId === 'PED-0002')!
    expect(p2).toMatchObject({ inicial: 0, sumaMovimientos: 18000, registrado: 18000 })
    const ops = operaciones(s, { pedidoId: 'PED-0002' })
    expect(ops).toHaveLength(3)
    const csv = csvBitacora(ops)
    expect(csv.split('\n').at(-1)).toContain('3 operaciones')
    expect(csv.split('\n').at(-1)!.split(',').at(-2)).toBe('18000')
    for (const o of ops) expect(csv).toContain(o.comando.id)
    const csvC = csvConciliacion(conciliar(s, { clienteId: 'CLI-0001' }))
    expect(csvC.split('\n')).toHaveLength(1 + 3 + 1)
  })
})
