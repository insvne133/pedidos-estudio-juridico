// Fechas de calendario como texto AAAA-MM-DD. "Hoy" siempre se calcula desde un instante y una
// zona horaria explícitos, así las pruebas fijan el reloj y la interfaz usa America/Montevideo.
import { ZONA } from '../config'

export function hoyEn(instante: string | number | Date, zona: string = ZONA): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(instante))
}

export function esFecha(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}

export function sumarDias(fecha: string, n: number): string {
  const d = new Date(`${fecha}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Días de calendario de `desde` a `hasta` (negativo si `hasta` es anterior). */
export const diasEntre = (desde: string, hasta: string): number => Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86400000)

export const formatoFecha = (f: string | null | undefined): string => (f ? `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}` : '—')

export function formatoInstante(instante: string | null | undefined, zona: string = ZONA): string {
  if (!instante) return '—'
  return new Intl.DateTimeFormat('es-UY', { timeZone: zona, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(instante))
}
