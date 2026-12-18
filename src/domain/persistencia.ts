// Persistencia en localStorage con un adaptador inyectable (para forzar fallos en pruebas y en la demo).
// Solo se usa la clave propia CLAVE_ESTADO: restaurar o reiniciar no toca otras claves del navegador.
import { CATALOGO, CLAVE_ESTADO } from '../config'
import { leerCopia } from './esquema'
import { despachar } from './motor'
import { crearSemilla } from './semilla'
import type { Catalogo, Comando, ErrorDominio, EstadoApp, Resultado } from './tipos'

export interface Adaptador { getItem(k: string): string | null; setItem(k: string, v: string): void }
export type Carga = { ok: true; estado: EstadoApp; sembrado?: boolean; migrada?: boolean; sinGuardar?: boolean } | { ok: false; error: ErrorDominio; raw: string }

export function adaptadorLocal(storage: Storage = window.localStorage) {
  let fallarProxima = false
  return {
    getItem: (k: string) => storage.getItem(k),
    setItem: (k: string, v: string) => {
      if (fallarProxima) {
        fallarProxima = false
        throw new Error('Fallo simulado del adaptador de guardado')
      }
      storage.setItem(k, v)
    },
    simularFallo: () => (fallarProxima = true),
    cancelarFallo: () => (fallarProxima = false),
    get falloPendiente() { return fallarProxima },
  }
}

export function adaptadorMemoria(inicial: Record<string, string> = {}) {
  const datos = { ...inicial }
  let fallos = 0
  let escrituras = 0
  return {
    datos,
    getItem: (k: string) => (k in datos ? datos[k] : null),
    setItem: (k: string, v: string) => {
      if (fallos > 0) {
        fallos--
        throw new Error('QuotaExceededError (simulado)')
      }
      escrituras++
      datos[k] = v
    },
    fallar: (n = 1) => (fallos = n),
    get escrituras() { return escrituras },
  }
}

/** Carga: siembra solo si no existe la clave. Una copia inválida NO se resiembra sola. */
export function cargarEstado(adaptador: Adaptador, ahora: string = new Date().toISOString(), cat: Catalogo = CATALOGO): Carga {
  const raw = adaptador.getItem(CLAVE_ESTADO)
  if (raw === null || raw === undefined) {
    const estado = crearSemilla(ahora)
    try {
      adaptador.setItem(CLAVE_ESTADO, JSON.stringify(estado))
    } catch {
      return { ok: true, estado, sembrado: true, sinGuardar: true }
    }
    return { ok: true, estado, sembrado: true }
  }
  const r = leerCopia(raw, cat)
  if (!r.ok) return { ok: false, error: r.error, raw }
  if (r.migrada) {
    try {
      adaptador.setItem(CLAVE_ESTADO, JSON.stringify(r.estado))
    } catch {
      return { ok: true, estado: r.estado, migrada: true, sinGuardar: true }
    }
  }
  return { ok: true, estado: r.estado, migrada: !!r.migrada }
}

/**
 * Ejecuta un comando y persiste UNA vez. Recién si setItem funciona se informa éxito.
 * Si falla, se devuelve el estado anterior intacto: la interfaz conserva el borrador y el mismo id.
 */
export function ejecutarYGuardar(estado: EstadoApp, cmd: Comando, adaptador: Adaptador, cat: Catalogo = CATALOGO): Resultado {
  const r = despachar(estado, cmd, cat)
  if (!r.ok || r.repetido) return r
  try {
    adaptador.setItem(CLAVE_ESTADO, JSON.stringify(r.estado))
  } catch (e: any) {
    return {
      ok: false, estado,
      error: { codigo: 'ERROR_GUARDADO', mensaje: `No se pudo guardar en este navegador (${e?.message ?? 'error de almacenamiento'}). No se aplicó ningún cambio; tu formulario sigue cargado y podés reintentar con la misma operación.` },
    }
  }
  return r
}

/** Restaurar desde copia: valida completa antes de escribir y solo toca la clave de esta app. */
export function restaurarCopia(texto: string, adaptador: Adaptador, cat: Catalogo = CATALOGO) {
  const r = leerCopia(texto, cat)
  if (!r.ok) return r
  try {
    adaptador.setItem(CLAVE_ESTADO, JSON.stringify(r.estado))
  } catch {
    return { ok: false, error: { codigo: 'ERROR_GUARDADO', mensaje: 'No se pudo guardar la copia restaurada. El estado anterior sigue igual.' } }
  }
  return r
}
