import { useMemo, useState } from 'react'
import { puede } from '../domain/motor'
import { esAbierto, normalizar, normalizarDocumento } from '../domain/reglas'
import { useApp } from '../estado'
import { urlFoto } from '../fotos'
import { Boton, cx, Enlace, Icono, Vacio } from '../ui'

export default function Clientes() {
  const { estado, perfil } = useApp()
  const { clientes, pedidos } = estado.entidades
  const [texto, setTexto] = useState('')
  const [verArchivados, setVerArchivados] = useState(false)
  const lista = useMemo(() => {
    const t = normalizar(texto)
    const doc = normalizarDocumento(texto)
    return clientes
      .filter((c) => verArchivados || !c.archivado)
      .filter((c) => !t || normalizar(c.nombre).includes(t) || (doc && normalizarDocumento(c.documento).includes(doc)) || normalizar(c.localidad).includes(t))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  }, [clientes, texto, verArchivados])
  const activos = clientes.filter((c) => !c.archivado).length
  const foto = urlFoto('clientes')

  return (
    <div className="space-y-4">
      <section className="vidrio relative isolate overflow-hidden p-5 sm:p-6">
        {foto && <img src={foto} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-20" />}
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-noche via-noche/85 to-noche/40" />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-neon">Cartera</p>
            <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Clientes</h1>
            <p className="text-sm text-slate-400">{activos} activos · {clientes.length - activos} archivados</p>
          </div>
          {puede(perfil, 'crearCliente') && <Enlace href="#/clientes/nuevo" variante="primario" icono="mas">Nuevo cliente</Enlace>}
        </div>
      </section>
      <div className="vidrio flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <label htmlFor="b-cliente" className="sr-only">Buscar cliente</label>
          <Icono nombre="lupa" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
          <input id="b-cliente" type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar por nombre, documento o localidad" className="campo pl-9" />
        </div>
        <label className="inline-flex min-h-11 items-center gap-2 px-2 text-sm text-slate-300">
          <input type="checkbox" checked={verArchivados} onChange={(e) => setVerArchivados(e.target.checked)} className="size-4 accent-[var(--color-neon)]" /> Ver archivados
        </label>
      </div>
      <p className="text-sm text-slate-400" aria-live="polite">{lista.length} cliente{lista.length === 1 ? '' : 's'}</p>
      {lista.length === 0 ? (
        clientes.length === 0
          ? <Vacio titulo="Todavía no hay clientes" texto="Dá de alta el primero para poder cargarle pedidos." />
          : <Vacio titulo="Ningún cliente coincide" texto="Probá con otra parte del nombre o del documento."><Boton onClick={() => setTexto('')} icono="x">Limpiar búsqueda</Boton></Vacio>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {lista.map((c) => {
            const suyos = pedidos.filter((p) => p.clienteId === c.id)
            const abiertos = suyos.filter((p) => esAbierto(p.estado)).length
            return (
              <li key={c.id}>
                <a href={`#/clientes/${c.id}`} className={cx('vidrio vidrio-hover flex h-full gap-3 p-4', c.archivado && 'opacity-60')}>
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-neon/20 to-violeta/20 font-titulo font-bold text-white ring-1 ring-white/10">
                    {c.nombre.split(' ').slice(0, 2).map((x) => x[0]).join('')}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-white">{c.nombre}</span>
                    <span className="block text-xs text-slate-400">{c.tipo} · {c.documento} · {c.localidad}</span>
                    <span className="mt-2 flex flex-wrap gap-2 text-xs">
                      <span className="rounded-full bg-white/5 px-2 py-0.5 text-slate-300">{suyos.length} pedido{suyos.length === 1 ? '' : 's'}</span>
                      {abiertos > 0 && <span className="rounded-full bg-neon/10 px-2 py-0.5 text-neon">{abiertos} abierto{abiertos === 1 ? '' : 's'}</span>}
                      {c.archivado && <span className="rounded-full bg-oro/10 px-2 py-0.5 text-oro">Archivado</span>}
                    </span>
                  </span>
                </a>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
