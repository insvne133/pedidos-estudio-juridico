import { beforeEach, describe, expect, it } from 'vitest'
import { CLAVE_ESTADO } from '../config'
import { AHORA, cmd, reiniciarIds } from './_ayuda.test-utils'
import { leerCopia, migrarV1aV2 } from './esquema'
import { adaptadorMemoria, cargarEstado, ejecutarYGuardar, restaurarCopia } from './persistencia'
import { crearSemilla } from './semilla'

beforeEach(() => reiniciarIds())

const v1DesdeSemilla = () => {
  const s = crearSemilla(AHORA)
  return {
    schemaVersion: 1,
    entidades: {
      clientes: s.entidades.clientes.map(({ version, archivado, ...c }) => c),
      pedidos: s.entidades.pedidos.map(({ honorarioOrigen, version, ...p }) => p),
    },
  }
}

describe('adaptador local', () => {
  it('siembra solo si no existe la clave propia', () => {
    const a = adaptadorMemoria({ 'otra-app:dato': 'x' })
    const r = cargarEstado(a, AHORA)
    expect(r.ok && r.sembrado).toBe(true)
    expect(a.datos['otra-app:dato']).toBe('x')
    const r2 = cargarEstado(a, AHORA)
    expect(r2.ok && r2.sembrado).toBeFalsy()
  })

  it('una copia guardada inválida no se resiembra sola', () => {
    const a = adaptadorMemoria({ [CLAVE_ESTADO]: '{"schemaVersion":2,"rev' })
    const r = cargarEstado(a, AHORA)
    expect(r.ok).toBe(false)
    expect(a.datos[CLAVE_ESTADO]).toBe('{"schemaVersion":2,"rev')
  })

  it('un fallo real de setItem conserva el estado anterior; reintentar con el mismo id guarda una sola operación', () => {
    const a = adaptadorMemoria()
    const carga = cargarEstado(a, AHORA)
    if (!carga.ok) throw new Error()
    const e = carga.estado
    const guardadoAntes = a.datos[CLAVE_ESTADO]
    const borrador = { estadoNuevo: 'Abierto', nota: 'Texto que la persona escribió' }
    const c = cmd(e, 'transicionarPedido', borrador, { entidadId: 'PED-0007', id: 'op-reintento' })
    a.fallar(1)
    const r1 = ejecutarYGuardar(e, c, a)
    expect(r1.ok).toBe(false)
    expect(!r1.ok && r1.error.codigo).toBe('ERROR_GUARDADO')
    expect(!r1.ok && r1.estado).toBe(e)
    expect(a.datos[CLAVE_ESTADO]).toBe(guardadoAntes)
    expect(c.datos).toEqual(borrador) // el borrador sigue intacto para reintentar
    const r2 = ejecutarYGuardar(e, c, a)
    expect(r2.ok).toBe(true)
    if (!r2.ok) return
    const r3 = ejecutarYGuardar(r2.estado, c, a)
    expect(r3.ok && r3.repetido).toBe(true)
    const guardado = JSON.parse(a.datos[CLAVE_ESTADO])
    expect(guardado.comandos.filter((x: any) => x.id === 'op-reintento')).toHaveLength(1)
    expect(guardado.entidades.pedidos.find((p: any) => p.id === 'PED-0007').historial).toHaveLength(2)
  })
})

describe('migración v1 → v2', () => {
  it('una copia v1 válida migra preservando ids y honorarios', () => {
    const v1 = v1DesdeSemilla()
    const r = migrarV1aV2(v1)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.estado.schemaVersion).toBe(2)
    expect(r.estado.revision).toBe(1)
    expect(r.estado.eventos).toEqual([])
    expect(r.estado.comandos).toEqual([])
    expect(r.estado.entidades.clientes.map((c) => c.id)).toEqual(v1.entidades.clientes.map((c) => c.id))
    expect(r.estado.entidades.pedidos.map((p) => [p.id, p.honorario, p.honorarioOrigen])).toEqual(v1.entidades.pedidos.map((p) => [p.id, p.honorario, p.honorario]))
  })

  it('al cargar una v1 guardada se migra y se reescribe la clave', () => {
    const a = adaptadorMemoria({ [CLAVE_ESTADO]: JSON.stringify(v1DesdeSemilla()) })
    const r = cargarEstado(a, AHORA)
    expect(r.ok && r.migrada).toBe(true)
    expect(JSON.parse(a.datos[CLAVE_ESTADO]).schemaVersion).toBe(2)
  })

  it('una v1 con referencia inexistente se rechaza completa', () => {
    const v1 = v1DesdeSemilla()
    v1.entidades.pedidos[3].clienteId = 'CLI-9999'
    const r = migrarV1aV2(v1)
    expect(!r.ok && r.error.mensaje).toMatch(/CLI-9999/)
  })
})

describe('restauración de copias', () => {
  const casos: [string, string][] = [
    ['truncada', JSON.stringify(crearSemilla(AHORA)).slice(0, 500)],
    ['versión desconocida', JSON.stringify({ ...crearSemilla(AHORA), schemaVersion: 9 })],
    ['ids duplicados', (() => { const s = crearSemilla(AHORA); s.entidades.pedidos[1].id = 'PED-0001'; return JSON.stringify(s) })()],
    ['referencia inexistente', (() => { const s = crearSemilla(AHORA); s.entidades.pedidos[0].tipoId = 'no-existe'; return JSON.stringify(s) })()],
    ['documento repetido', (() => { const s = crearSemilla(AHORA); s.entidades.clientes[1].documento = s.entidades.clientes[0].documento; return JSON.stringify(s) })()],
  ]
  for (const [nombre, texto] of casos) {
    it(`una copia inválida (${nombre}) no restaura nada parcialmente`, () => {
      const a = adaptadorMemoria()
      const carga = cargarEstado(a, AHORA)
      const antes = a.datos[CLAVE_ESTADO]
      const escrituras = a.escrituras
      const r = restaurarCopia(texto, a)
      expect(r.ok).toBe(false)
      expect(a.datos[CLAVE_ESTADO]).toBe(antes)
      expect(a.escrituras).toBe(escrituras)
      expect(carga.ok).toBe(true)
    })
  }

  it('una copia válida exportada se restaura igual (ida y vuelta)', () => {
    const s = crearSemilla(AHORA)
    const a = adaptadorMemoria()
    const r = restaurarCopia(JSON.stringify(s), a)
    expect(r.ok).toBe(true)
    expect(leerCopia(a.datos[CLAVE_ESTADO])).toEqual({ ok: true, estado: s })
  })
})
