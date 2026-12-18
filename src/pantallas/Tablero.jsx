import { useMemo, useState } from 'react'
import { AREAS, CATALOGO, DIAS_AVISO, PREFIJO } from '../config'
import { filtrarPedidos, indicadores, ordenarTablero } from '../domain/consultas'
import { pesos } from '../domain/dinero'
import { diasEntre, formatoFecha, sumarDias } from '../domain/fechas'
import { puede } from '../domain/motor'
import { buscarTipo, ESTADOS, esAbierto, puedeTransicionar } from '../domain/reglas'
import { nuevoId, useApp } from '../estado'
import { urlFoto } from '../fotos'
import { Aviso, Boton, ChipEstado, Contador, cx, Enlace, Icono, ir, MarcaVencimiento, PUNTO_ESTADO, Vacio } from '../ui'
import DialogoTransicion from './Transicion'

const CLAVE_FILTROS = `${PREFIJO}:filtros`
const FILTRO_VACIO = { texto: '', estado: '', areaId: '', clienteId: '' }
const leerFiltros = () => {
  try { return { ...FILTRO_VACIO, ...JSON.parse(sessionStorage.getItem(CLAVE_FILTROS)) } } catch { return FILTRO_VACIO }
}
const nombreArea = (id) => AREAS.find((a) => a.id === id)?.nombre ?? id

export default function Tablero() {
  const { estado, hoy, perfil, ejecutar } = useApp()
  const { pedidos, clientes } = estado.entidades
  const [f, setF] = useState(leerFiltros)
  const [vista, setVista] = useState(() => sessionStorage.getItem(`${PREFIJO}:vista`) || 'lista')
  const [transicion, setTransicion] = useState(null)
  const [mensaje, setMensaje] = useState(null)
  const cambiar = (k, v) => setF((prev) => {
    const n = { ...prev, [k]: v }
    try { sessionStorage.setItem(CLAVE_FILTROS, JSON.stringify(n)) } catch { /* no crítico */ }
    return n
  })
  const limpiar = () => { setF(FILTRO_VACIO); try { sessionStorage.removeItem(CLAVE_FILTROS) } catch { /* */ } }
  const elegirVista = (v) => { setVista(v); try { sessionStorage.setItem(`${PREFIJO}:vista`, v) } catch { /* */ } }

  const cliente = useMemo(() => new Map(clientes.map((c) => [c.id, c])), [clientes])
  const filtrados = useMemo(() => ordenarTablero(filtrarPedidos(pedidos, clientes, f), hoy, DIAS_AVISO), [pedidos, clientes, f, hoy])
  const ind = indicadores(filtrados, hoy, DIAS_AVISO)
  const hayFiltro = Object.values(f).some(Boolean)
  const clientesFiltro = clientes.filter((c) => !c.archivado || pedidos.some((p) => p.clienteId === c.id))
  const foto = urlFoto('ciudad')

  const soltar = (pedido, hacia) => {
    if (!pedido || pedido.estado === hacia) return
    if (puedeTransicionar(pedido.estado, hacia)) return setTransicion({ pedido, hacia })
    // Fuera de la tabla: se lo pedimos igual al motor para mostrar su rechazo (no escribe nada).
    const r = ejecutar({ id: nuevoId(), tipo: 'transicionarPedido', entidadId: pedido.id, datos: { estadoNuevo: hacia } })
    setMensaje(r.ok ? null : { tipo: 'error', texto: r.error.mensaje })
  }

  return (
    <div className="space-y-4">
      <section className="vidrio escaneo relative isolate overflow-hidden p-5 sm:p-7">
        {foto && <img src={foto} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-25" />}
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-noche via-noche/85 to-noche/40" />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-neon">Hoy · {formatoFecha(hoy)}</p>
            <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Tablero de <span className="texto-neon">pedidos</span></h1>
            <p className="mt-1 max-w-xl text-sm text-slate-400">Cada pedido desde la primera consulta hasta el cierre. Los vencidos y los que vencen en {DIAS_AVISO} días o menos aparecen primero.</p>
          </div>
          {puede(perfil, 'crearPedido') && <Enlace href="#/pedidos/nuevo" variante="primario" icono="mas">Nuevo pedido</Enlace>}
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
          {[
            ['Abiertos', <Contador valor={ind.abiertos} />, 'text-neon'],
            ['Vencen pronto o vencidos', <><Contador valor={ind.conMarca} />{ind.vencidos > 0 && <span className="ml-2 align-middle text-xs font-semibold text-peligro">{ind.vencidos} vencido{ind.vencidos > 1 ? 's' : ''}</span>}</>, 'text-oro'],
            ['% de abiertos con aviso', <Contador valor={ind.porcentajeConMarca} formato={(v) => `${v}%`} />, 'text-violet-300'],
            ['Honorario promedio', <Contador valor={ind.honorarioPromedio} formato={pesos} />, 'text-emerald-300'],
          ].map(([t, v, c]) => (
            <div key={t} className="rounded-xl border border-white/10 bg-noche/50 p-3">
              <dt className="text-[11px] uppercase tracking-wider text-slate-400">{t}</dt>
              <dd className={cx('mt-1 font-titulo text-xl font-bold sm:text-2xl', c)}>{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-[11px] text-slate-500">Indicadores sobre los {filtrados.length} pedidos filtrados. «Sin datos» cuando no hay pedidos que cuenten.</p>
      </section>

      <Radar pedidos={pedidos} hoy={hoy} cliente={cliente} />

      <section className="vidrio space-y-3 p-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]">
          <div className="relative">
            <label htmlFor="buscar" className="sr-only">Buscar por número o nombre</label>
            <Icono nombre="lupa" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
            <input id="buscar" type="search" value={f.texto} onChange={(e) => cambiar('texto', e.target.value)} placeholder="Buscar por número (PED-0004, 4) o cliente" className="campo pl-9" />
          </div>
          <Filtro id="f-estado" etiqueta="Estado" valor={f.estado} onCambio={(v) => cambiar('estado', v)} opciones={ESTADOS.map((s) => [s, s])} />
          <Filtro id="f-area" etiqueta="Área" valor={f.areaId} onCambio={(v) => cambiar('areaId', v)} opciones={AREAS.map((a) => [a.id, a.nombre])} />
          <Filtro id="f-cliente" etiqueta="Cliente" valor={f.clienteId} onCambio={(v) => cambiar('clienteId', v)} opciones={clientesFiltro.map((c) => [c.id, c.nombre])} />
          <Boton onClick={limpiar} disabled={!hayFiltro} icono="x">Limpiar</Boton>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-slate-300" aria-live="polite"><strong className="text-white">{filtrados.length}</strong> de {pedidos.length} pedidos{hayFiltro ? ' con estos filtros' : ''}</p>
          <div className="inline-flex rounded-xl border border-white/10 p-0.5" role="group" aria-label="Vista">
            {[['lista', 'lista', 'Lista'], ['columnas', 'columnas', 'Columnas']].map(([v, i, t]) => (
              <button key={v} type="button" onClick={() => elegirVista(v)} aria-pressed={vista === v} className={cx('inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm', vista === v ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white')}>
                <Icono nombre={i} className="size-4" /> {t}
              </button>
            ))}
          </div>
        </div>
      </section>

      {mensaje && <Aviso tipo={mensaje.tipo} onCerrar={() => setMensaje(null)}>{mensaje.texto}</Aviso>}

      {filtrados.length === 0 ? (
        pedidos.length === 0
          ? <Vacio titulo="Todavía no hay pedidos" texto="Cargá el primer pedido o restaurá los datos de prueba desde Ajustes.">{puede(perfil, 'crearPedido') && <Enlace href="#/pedidos/nuevo" variante="primario" icono="mas">Nuevo pedido</Enlace>}</Vacio>
          : <Vacio titulo="Ningún pedido coincide" texto="Probá con otro número o nombre, o quitá algún filtro."><Boton onClick={limpiar} icono="x">Limpiar filtros</Boton></Vacio>
      ) : vista === 'lista' ? (
        <Lista pedidos={filtrados} cliente={cliente} hoy={hoy} />
      ) : (
        <Columnas pedidos={filtrados} cliente={cliente} hoy={hoy} arrastrable={puede(perfil, 'transicionarPedido')} onSoltar={soltar} />
      )}

      <DialogoTransicion pedido={transicion?.pedido} hacia={transicion?.hacia} onCerrar={() => setTransicion(null)} onHecho={(r) => setMensaje({ tipo: 'exito', texto: `${r.resultado.pedidoId} pasó a ${r.resultado.estado}. Quedó en el historial.` })} />
    </div>
  )
}

function Filtro({ id, etiqueta, valor, onCambio, opciones }) {
  return (
    <div>
      <label htmlFor={id} className="sr-only">{etiqueta}</label>
      <select id={id} value={valor} onChange={(e) => onCambio(e.target.value)} className={cx('campo', valor && 'border-neon/50 text-white')}>
        <option value="">{etiqueta}: todos</option>
        {opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </div>
  )
}

function Lista({ pedidos, cliente, hoy }) {
  return (
    <>
      <ul className="grid gap-3 lg:hidden">
        {pedidos.map((p) => {
          const tipo = buscarTipo(CATALOGO, p.tipoId)
          return (
            <li key={p.id}>
              <a href={`#/pedidos/${p.id}`} className="vidrio vidrio-hover block p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-sm text-neon">{p.id}</span>
                  <ChipEstado estado={p.estado} />
                </div>
                <p className="mt-2 font-semibold text-white">{cliente.get(p.clienteId)?.nombre}</p>
                <p className="text-sm text-slate-400">{nombreArea(p.areaId)} · {tipo?.nombre}</p>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                  <span>Ingreso {formatoFecha(p.fechaIngreso)}</span>
                  <span>Vence {formatoFecha(p.vencimiento)}</span>
                  <MarcaVencimiento pedido={p} hoy={hoy} dias={DIAS_AVISO} />
                </div>
              </a>
            </li>
          )
        })}
      </ul>
      <div className="vidrio hidden overflow-hidden lg:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
            <tr>{['Número', 'Cliente', 'Área', 'Tipo de asunto', 'Ingreso', 'Próx. vencimiento', 'Estado'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr>
          </thead>
          <tbody>
            {pedidos.map((p) => (
              <tr key={p.id} onClick={() => ir(`/pedidos/${p.id}`)} className="cursor-pointer border-b border-white/5 transition hover:bg-neon/5">
                <td className="px-4 py-3"><a href={`#/pedidos/${p.id}`} className="font-mono text-neon hover:underline" onClick={(e) => e.stopPropagation()}>{p.id}</a></td>
                <td className="px-4 py-3 font-medium text-white">{cliente.get(p.clienteId)?.nombre}</td>
                <td className="px-4 py-3 text-slate-300">{nombreArea(p.areaId)}</td>
                <td className="px-4 py-3 text-slate-300">{buscarTipo(CATALOGO, p.tipoId)?.nombre}</td>
                <td className="px-4 py-3 text-slate-300">{formatoFecha(p.fechaIngreso)}</td>
                <td className="px-4 py-3"><div className="flex flex-col items-start gap-1"><span className="text-slate-300">{formatoFecha(p.vencimiento)}</span><MarcaVencimiento pedido={p} hoy={hoy} dias={DIAS_AVISO} /></div></td>
                <td className="px-4 py-3"><ChipEstado estado={p.estado} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function Columnas({ pedidos, cliente, hoy, arrastrable, onSoltar }) {
  const [arrastrando, setArrastrando] = useState(null)
  const [sobre, setSobre] = useState(null)
  const porId = new Map(pedidos.map((p) => [p.id, p]))
  return (
    <div>
      <p className="mb-2 text-xs text-slate-500">{arrastrable ? 'Arrastrá una tarjeta a otra columna para cambiar su estado: el motor valida la transición. En el celular usá los botones del detalle.' : 'Tu perfil no cambia estados: la vista es de solo lectura.'}</p>
      <div className="flex snap-x gap-3 overflow-x-auto pb-3">
        {ESTADOS.map((s) => {
          const lista = pedidos.filter((p) => p.estado === s)
          const valido = arrastrando && puedeTransicionar(arrastrando.estado, s)
          return (
            <section key={s} aria-label={`Columna ${s}`}
              onDragOver={(e) => { if (arrastrable) { e.preventDefault(); setSobre(s) } }}
              onDragLeave={() => setSobre(null)}
              onDrop={(e) => { e.preventDefault(); setSobre(null); onSoltar(porId.get(e.dataTransfer.getData('text/plain')), s); setArrastrando(null) }}
              className={cx('vidrio w-[78vw] max-w-72 shrink-0 snap-start p-3 transition sm:w-72', sobre === s && (valido ? 'border-exito/60 bg-exito/5' : 'border-peligro/60 bg-peligro/5'), arrastrando && valido && sobre !== s && 'border-neon/40')}>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold"><span className={cx('size-2 rounded-full', PUNTO_ESTADO[s])} />{s}<span className="ml-auto rounded-full bg-white/10 px-2 text-xs text-slate-300">{lista.length}</span></h2>
              <ul className="space-y-2">
                {lista.map((p) => (
                  <li key={p.id} draggable={arrastrable && esAbierto(p.estado)} onDragStart={(e) => { e.dataTransfer.setData('text/plain', p.id); setArrastrando(p) }} onDragEnd={() => { setArrastrando(null); setSobre(null) }}
                    className={cx('rounded-xl border border-white/10 bg-noche/60 p-3 transition hover:border-neon/40', arrastrable && esAbierto(p.estado) && 'cursor-grab active:cursor-grabbing')}>
                    <a href={`#/pedidos/${p.id}`} className="block">
                      <span className="font-mono text-xs text-neon">{p.id}</span>
                      <p className="mt-1 text-sm font-medium text-white">{cliente.get(p.clienteId)?.nombre}</p>
                      <p className="text-xs text-slate-400">{buscarTipo(CATALOGO, p.tipoId)?.nombre}</p>
                      <div className="mt-2"><MarcaVencimiento pedido={p} hoy={hoy} dias={DIAS_AVISO} /></div>
                    </a>
                  </li>
                ))}
                {!lista.length && <li className="rounded-xl border border-dashed border-white/10 p-3 text-center text-xs text-slate-500">Sin pedidos</li>}
              </ul>
            </section>
          )
        })}
      </div>
    </div>
  )
}

/** Radar de vencimientos: vencidos y los próximos 14 días, con la franja de aviso resaltada. */
function Radar({ pedidos, hoy, cliente }) {
  const abiertos = pedidos.filter((p) => esAbierto(p.estado) && p.vencimiento)
  const vencidos = abiertos.filter((p) => p.vencimiento < hoy)
  const dias = Array.from({ length: 15 }, (_, i) => sumarDias(hoy, i))
  const sem = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
  return (
    <section className="vidrio p-4" aria-label="Radar de vencimientos">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold"><Icono nombre="reloj" className="size-4 text-oro" /> Radar de vencimientos</h2>
        <p className="text-xs text-slate-500">Solo pedidos abiertos. Franja dorada: hoy y los próximos {DIAS_AVISO} días.</p>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        <Celda titulo="Vencidos" sub={vencidos.length ? `${vencidos.length}` : '—'} pedidos={vencidos} cliente={cliente} clase={vencidos.length ? 'border-peligro/60 bg-peligro/10' : ''} />
        {dias.map((d) => {
          const lista = abiertos.filter((p) => p.vencimiento === d)
          const enAviso = diasEntre(hoy, d) <= DIAS_AVISO
          const fecha = new Date(`${d}T12:00:00Z`)
          return <Celda key={d} titulo={d === hoy ? 'Hoy' : `${sem[fecha.getUTCDay()]} ${d.slice(8)}`} sub={lista.length || ''} pedidos={lista} cliente={cliente} clase={cx(enAviso && 'border-oro/40 bg-oro/5', lista.length && enAviso && 'border-oro/80 bg-oro/15')} />
        })}
      </div>
    </section>
  )
}
function Celda({ titulo, sub, pedidos, cliente, clase }) {
  return (
    <div className={cx('min-w-[4.5rem] shrink-0 rounded-xl border border-white/10 p-2 text-center', clase)}>
      <p className="text-[11px] uppercase tracking-wide text-slate-400">{titulo}</p>
      <p className="font-titulo text-lg font-bold text-white">{sub}</p>
      <div className="mt-1 flex flex-col gap-1">
        {pedidos.slice(0, 3).map((p) => <a key={p.id} href={`#/pedidos/${p.id}`} title={cliente.get(p.clienteId)?.nombre} className="rounded bg-white/10 px-1 font-mono text-[10px] text-neon hover:bg-neon/20">{p.id.slice(4)}</a>)}
      </div>
    </div>
  )
}
