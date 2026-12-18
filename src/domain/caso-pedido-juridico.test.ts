// Caso de dominio «Pedido jurídico con transición y honorario», sobre una fixture aislada
// (catálogo y datos propios de la prueba, independientes de la semilla y de config.ts).
import { beforeEach, describe, expect, it } from 'vitest'
import { AHORA, cmd, reiniciarIds } from './_ayuda.test-utils'
import { despachar } from './motor'
import type { Catalogo, EstadoApp, Resultado } from './tipos'

const CAT: Catalogo = {
  areas: [{ id: 'a1', nombre: 'Área de prueba' }],
  tipos: [{ id: 't1', areaId: 'a1', nombre: 'Asunto de prueba', honorarioLista: 1000, honorarioMinimo: 700 }],
  localidades: ['Localidad X'],
  diasAviso: 3,
  zona: 'America/Montevideo',
}

function fixture(): EstadoApp {
  const historial = (estados: string[]) => estados.map((e, i) => ({ estadoAnterior: i ? estados[i - 1] : null, estadoNuevo: e, instante: '2026-03-01T13:00:00.000Z', nota: 'fixture', actor: 'op-valentina', comandoId: null })) as any
  const base = { clienteId: 'C-1', areaId: 'a1', tipoId: 't1', descripcion: 'Descripción de prueba suficientemente larga.', fechaIngreso: '2026-03-01', vencimiento: '2026-03-20', motivoDesistimiento: null, version: 1, creadoEn: '2026-03-01T13:00:00.000Z' }
  return {
    schemaVersion: 2, revision: 7, eventos: [], comandos: [],
    entidades: {
      clientes: [{ id: 'C-1', nombre: 'Cliente Fixture', tipo: 'Persona', documento: 'X-000001', correo: '', telefono: '', localidad: 'Localidad X', observaciones: '', archivado: false, version: 1, creadoEn: '2026-03-01T13:00:00.000Z' }],
      pedidos: [
        { id: 'P-SIN', ...base, honorario: null, honorarioOrigen: null, estado: 'Abierto', historial: historial(['Consulta', 'Abierto']) },
        { id: 'P-CERRADO', ...base, honorario: 1000, honorarioOrigen: 1000, estado: 'Cerrado', historial: historial(['Consulta', 'Abierto', 'Presupuestado', 'En curso', 'Cerrado']) },
      ],
      propuestas: [], ajustes: [],
    },
  }
}

const rechazado = (r: Resultado) => {
  expect(r.ok).toBe(false)
  return (r as Extract<Resultado, { ok: false }>).error
}

describe('Pedido jurídico con transición y honorario', () => {
  let e: EstadoApp
  let copia: string
  beforeEach(() => {
    reiniciarIds()
    e = fixture()
    copia = JSON.stringify(e)
  })

  it('un pedido sin honorario no pasa a Presupuestado y el estado confirmado queda íntegro', () => {
    const err = rechazado(despachar(e, cmd(e, 'transicionarPedido', { estadoNuevo: 'Presupuestado' }, { entidadId: 'P-SIN' }), CAT))
    expect(err.codigo).toBe('HONORARIO_REQUERIDO')
    expect(err.campos).toHaveProperty('honorario')
    expect(JSON.stringify(e)).toBe(copia)
  })

  it('un honorario fuera de rango tampoco presupuesta (mínimo 700, máximo el doble de 1000)', () => {
    for (const h of [699, 2001, 850.5]) {
      expect(rechazado(despachar(e, cmd(e, 'transicionarPedido', { estadoNuevo: 'Presupuestado', honorario: h }, { entidadId: 'P-SIN' }), CAT)).codigo).toBe('HONORARIO_INVALIDO')
    }
    expect(JSON.stringify(e)).toBe(copia)
  })

  it('con honorario válido pasa a Presupuestado, queda en el historial con fecha, hora y nota, y mueve el honorario una vez', () => {
    const r = despachar(e, cmd(e, 'transicionarPedido', { estadoNuevo: 'Presupuestado', honorario: 2000, nota: 'Presupuesto enviado' }, { entidadId: 'P-SIN' }), CAT)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const p = r.estado.entidades.pedidos.find((x) => x.id === 'P-SIN')!
    expect(p.estado).toBe('Presupuestado')
    expect(p.honorario).toBe(2000)
    expect(p.honorarioOrigen).toBe(null)
    expect(p.historial.at(-1)).toMatchObject({ estadoAnterior: 'Abierto', estadoNuevo: 'Presupuestado', instante: AHORA, nota: 'Presupuesto enviado' })
    expect(r.eventos).toHaveLength(1)
    expect(r.eventos[0].importe).toBe(2000)
    expect(r.estado.revision).toBe(8)
  })

  it('sin motivo no pasa a Desistido; con motivo sí', () => {
    for (const motivo of [undefined, '', '   ', 'no']) {
      expect(rechazado(despachar(e, cmd(e, 'transicionarPedido', { estadoNuevo: 'Desistido', motivo }, { entidadId: 'P-SIN' }), CAT)).codigo).toBe('MOTIVO_REQUERIDO')
    }
    expect(JSON.stringify(e)).toBe(copia)
    const r = despachar(e, cmd(e, 'transicionarPedido', { estadoNuevo: 'Desistido', motivo: 'El cliente consiguió otro estudio' }, { entidadId: 'P-SIN' }), CAT)
    expect(r.ok && r.estado.entidades.pedidos[0].motivoDesistimiento).toBe('El cliente consiguió otro estudio')
  })

  it('un Cerrado no vuelve a Abierto mediante edición genérica de estado', () => {
    const err = rechazado(despachar(e, cmd(e, 'editarPedido', { estado: 'Abierto' }, { entidadId: 'P-CERRADO' }), CAT))
    expect(err.codigo).toBe('CAMPO_NO_EDITABLE')
    expect(JSON.stringify(e)).toBe(copia)
  })

  it('un Cerrado tampoco vuelve por transición, ni acepta correcciones de honorario o vencimiento', () => {
    expect(rechazado(despachar(e, cmd(e, 'transicionarPedido', { estadoNuevo: 'Abierto' }, { entidadId: 'P-CERRADO' }), CAT)).codigo).toBe('TRANSICION_INVALIDA')
    expect(rechazado(despachar(e, cmd(e, 'proponerCorreccion', { pedidoId: 'P-CERRADO', cambios: { honorario: 1200 }, motivo: 'Ajuste tardío' }), CAT)).codigo).toBe('ESTADO_FINAL')
    expect(rechazado(despachar(e, cmd(e, 'editarPedido', { descripcion: 'Otra descripción bastante larga para pasar.' }, { entidadId: 'P-CERRADO' }), CAT)).codigo).toBe('ESTADO_FINAL')
    expect(JSON.stringify(e)).toBe(copia)
  })

  it('corregir honorario o vencimiento editando el pedido exige revisión y no escribe nada', () => {
    const r = despachar(e, cmd(e, 'editarPedido', { vencimiento: '2026-04-01' }, { entidadId: 'P-SIN' }), CAT)
    expect(rechazado(r).codigo).toBe('REQUIERE_REVISION')
    expect(JSON.stringify(e)).toBe(copia)
  })
})
