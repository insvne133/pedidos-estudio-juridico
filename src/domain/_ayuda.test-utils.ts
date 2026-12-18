// Utilidades compartidas de las pruebas: reloj fijo y comandos con ids deterministas.
import { armarComando } from './motor'
import type { EstadoApp, PerfilId, TipoComando } from './tipos'

/** Reloj fijo: 10/03/2026 12:00 en Montevideo (15:00 UTC). */
export const AHORA = '2026-03-10T15:00:00.000Z'
export const HOY = '2026-03-10'

let n = 0
export const reiniciarIds = () => (n = 0)
export function cmd(estado: EstadoApp, tipo: TipoComando, datos: Record<string, any> = {}, opciones: { perfil?: PerfilId; entidadId?: string | null; id?: string; revision?: number; instante?: string } = {}) {
  return armarComando({
    id: opciones.id ?? `cmd-${++n}`,
    tipo,
    entidadId: opciones.entidadId ?? null,
    perfil: opciones.perfil ?? 'operacion',
    revisionEsperada: opciones.revision ?? estado.revision,
    datos,
    instante: opciones.instante ?? AHORA,
  })
}
