import { useEffect, useRef, useState } from 'react'
import { marcaVencimiento } from './domain/reglas'
import { pesos } from './domain/dinero'

export const cx = (...c) => c.filter(Boolean).join(' ')

export function useRuta() {
  const leer = () => (window.location.hash.replace(/^#/, '') || '/').split('?')[0]
  const [ruta, setRuta] = useState(leer)
  useEffect(() => {
    const h = () => {
      setRuta(leer())
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', h)
    return () => window.removeEventListener('hashchange', h)
  }, [])
  return ruta
}
export const ir = (ruta) => (window.location.hash = ruta)

const ICONOS = {
  tablero: 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z',
  clientes: 'M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM21 19v-1a4 4 0 0 0-3-3.9M16 3.1a3.5 3.5 0 0 1 0 6.8',
  revision: 'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9',
  bitacora: 'M4 4h16v16H4zM8 8h8M8 12h8M8 16h5',
  ajustes: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z',
  mas: 'M12 5v14M5 12h14',
  lupa: 'M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14Zm5-2 5 5',
  balanza: 'M12 3v18M7 21h10M5 7h14M7 7l-3 7a3 3 0 0 0 6 0L7 7Zm10 0-3 7a3 3 0 0 0 6 0l-3-7Z',
  reloj: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v4l3 2',
  alerta: 'M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z',
  check: 'M5 12l5 5 9-10',
  x: 'M6 6l12 12M18 6 6 18',
  flecha: 'M5 12h14m-6-6 6 6-6 6',
  volver: 'M19 12H5m6 6-6-6 6-6',
  lapiz: 'M4 20h4L19 9l-4-4L4 16v4Zm10-14 4 4',
  archivo: 'M3 7h18v4H3zM5 11v9h14v-9M10 15h4',
  descarga: 'M12 4v12m-5-5 5 5 5-5M5 20h14',
  subir: 'M12 20V8m-5 5 5-5 5 5M5 4h14',
  candado: 'M6 11h12v10H6zM8 11V7a4 4 0 1 1 8 0v4',
  salir: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
  lista: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  columnas: 'M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z',
  rayo: 'M13 2 4 14h7l-1 8 9-12h-7l1-8Z',
  ojo: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  persona: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0',
  empresa: 'M4 21V5l8-3v19M12 9h8v12M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2',
  correo: 'M3 6h18v12H3zM3 7l9 6 9-6',
  telefono: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2',
  pin: 'M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Zm0-8a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
}
export function Icono({ nombre, className = 'size-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={ICONOS[nombre]} />
    </svg>
  )
}

const VARIANTES = {
  primario: 'bg-gradient-to-r from-neon to-violeta text-noche font-semibold shadow-[0_0_24px_-4px_rgb(56_225_255/0.6)] hover:shadow-[0_0_32px_-2px_rgb(56_225_255/0.8)] hover:brightness-110',
  secundario: 'border border-white/15 bg-white/5 text-slate-100 hover:border-neon/50 hover:bg-white/10',
  peligro: 'border border-peligro/40 bg-peligro/10 text-rose-200 hover:bg-peligro/20',
  exito: 'border border-exito/40 bg-exito/10 text-emerald-200 hover:bg-exito/20',
  fantasma: 'text-slate-300 hover:bg-white/5 hover:text-white',
}
export function Boton({ variante = 'secundario', icono, children, className = '', ...props }) {
  return (
    <button type="button" className={cx('inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50', VARIANTES[variante], className)} {...props}>
      {icono && <Icono nombre={icono} className="size-4" />}
      {children}
    </button>
  )
}
export function Enlace({ href, variante = 'secundario', icono, children, className = '' }) {
  return (
    <a href={href} className={cx('inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm transition', VARIANTES[variante], className)}>
      {icono && <Icono nombre={icono} className="size-4" />}
      {children}
    </a>
  )
}

export function Campo({ etiqueta, error, ayuda, id, children, className = '' }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="etiqueta">{etiqueta}</label>
      {children}
      {error ? <p id={`${id}-error`} className="mt-1 text-sm text-rose-300" role="alert">{error}</p> : ayuda ? <p className="mt-1 text-xs text-slate-500">{ayuda}</p> : null}
    </div>
  )
}

export const COLOR_ESTADO = {
  Consulta: 'text-sky-200 border-sky-400/40 bg-sky-400/10',
  Abierto: 'text-cyan-200 border-cyan-400/40 bg-cyan-400/10',
  Presupuestado: 'text-violet-200 border-violet-400/40 bg-violet-400/10',
  'En curso': 'text-amber-200 border-amber-400/40 bg-amber-400/10',
  Cerrado: 'text-emerald-200 border-emerald-400/40 bg-emerald-400/10',
  Desistido: 'text-rose-200 border-rose-400/40 bg-rose-400/10',
}
export const PUNTO_ESTADO = { Consulta: 'bg-sky-400', Abierto: 'bg-cyan-400', Presupuestado: 'bg-violet-400', 'En curso': 'bg-amber-400', Cerrado: 'bg-emerald-400', Desistido: 'bg-rose-400' }

export function ChipEstado({ estado }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold', COLOR_ESTADO[estado])}>
      <span className={cx('size-1.5 rounded-full', PUNTO_ESTADO[estado])} />
      {estado}
    </span>
  )
}

export function MarcaVencimiento({ pedido, hoy, dias = 3 }) {
  const m = marcaVencimiento(pedido, hoy, dias)
  if (!m) return null
  return (
    <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold', m.tipo === 'vencido' ? 'pulso bg-peligro text-white' : 'bg-oro text-noche')} title={m.texto}>
      <Icono nombre={m.tipo === 'vencido' ? 'alerta' : 'reloj'} className="size-3.5" />
      {m.texto}
    </span>
  )
}

export function Panel({ titulo, accion, children, className = '' }) {
  return (
    <section className={cx('vidrio min-w-0 p-4 sm:p-5', className)}>
      {(titulo || accion) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {titulo && <h2 className="text-lg font-semibold">{titulo}</h2>}
          {accion}
        </div>
      )}
      {children}
    </section>
  )
}

export function Vacio({ titulo, texto, children }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-white/15 px-4 py-10 text-center">
      <div className="grid size-12 place-items-center rounded-full bg-white/5 text-neon"><Icono nombre="lupa" /></div>
      <p className="font-titulo text-lg text-white">{titulo}</p>
      {texto && <p className="max-w-sm text-sm text-slate-400">{texto}</p>}
      {children}
    </div>
  )
}

export function Aviso({ tipo = 'info', children, onCerrar }) {
  const estilos = {
    info: 'border-neon/30 bg-neon/10 text-cyan-100',
    error: 'border-peligro/50 bg-peligro/15 text-rose-100',
    exito: 'border-exito/40 bg-exito/10 text-emerald-100',
    alerta: 'border-oro/40 bg-oro/10 text-amber-100',
  }
  return (
    <div role={tipo === 'error' ? 'alert' : 'status'} className={cx('flex items-start gap-3 rounded-xl border px-4 py-3 text-sm', estilos[tipo])}>
      <Icono nombre={tipo === 'exito' ? 'check' : 'alerta'} className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
      {onCerrar && <button type="button" onClick={onCerrar} className="-m-1 rounded p-1 opacity-70 hover:opacity-100" aria-label="Cerrar aviso"><Icono nombre="x" className="size-4" /></button>}
    </div>
  )
}

export function Modal({ abierto, titulo, onCerrar, children }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!abierto) return
    const h = (e) => e.key === 'Escape' && onCerrar()
    window.addEventListener('keydown', h)
    ref.current?.querySelector('input, textarea, select, button')?.focus()
    return () => window.removeEventListener('keydown', h)
  }, [abierto, onCerrar])
  if (!abierto) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={titulo} className="vidrio entrar max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-b-none border-neon/20 bg-noche-2/95 p-5 sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{titulo}</h2>
          <button type="button" onClick={onCerrar} className="rounded-lg p-2 text-slate-400 hover:bg-white/5 hover:text-white" aria-label="Cerrar"><Icono nombre="x" /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

/** Número que cuenta hasta su valor (o «Sin datos» si es null). */
export function Contador({ valor, formato = (v) => v.toLocaleString('es-UY'), sinDatos = 'Sin datos' }) {
  const [mostrado, setMostrado] = useState(valor ?? 0)
  const previo = useRef(valor ?? 0)
  useEffect(() => {
    if (valor === null || valor === undefined) return
    const desde = previo.current
    const t0 = performance.now()
    let raf
    const paso = (t) => {
      const k = Math.min(1, (t - t0) / 600)
      setMostrado(Math.round(desde + (valor - desde) * (1 - (1 - k) ** 3)))
      if (k < 1) raf = requestAnimationFrame(paso)
      else previo.current = valor
    }
    raf = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(raf)
  }, [valor])
  if (valor === null || valor === undefined) return <span className="text-slate-400">{sinDatos}</span>
  return <span>{formato(mostrado)}</span>
}

export const fmtPesos = pesos
export function Volver({ href, children = 'Volver' }) {
  return (
    <a href={href} className="mb-3 inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-neon">
      <Icono nombre="volver" className="size-4" /> {children}
    </a>
  )
}

/** Descarga un texto como archivo. */
export function descargar(nombre, contenido, tipo) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }))
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
