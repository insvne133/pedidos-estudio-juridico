import { useMemo, useState } from 'react'
import { AREAS } from '../config'
import { conciliar, csvBitacora, csvConciliacion, operaciones } from '../domain/consultas'
import { pesos, pesosConSigno } from '../domain/dinero'
import { formatoInstante } from '../domain/fechas'
import { NOMBRE_COMANDO, nombreActor, PERFILES } from '../domain/motor'
import { ESTADOS } from '../domain/reglas'
import { useApp } from '../estado'
import { Boton, ChipEstado, cx, descargar, Icono, Panel, Vacio } from '../ui'

export default function Bitacora() {
  const [pestana, setPestana] = useState('bitacora')
  return (
    <div className="space-y-4">
      <section className="vidrio p-5">
        <p className="text-xs uppercase tracking-[0.25em] text-neon">Trazabilidad</p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Bitácora y conciliación</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-400">Cada operación confirmada aparece una sola vez, con su revisión y sus eventos. La conciliación reconstruye el honorario de cada pedido desde su saldo inicial y los movimientos aplicados, y lo compara con el valor registrado.</p>
      </section>
      <div className="inline-flex rounded-xl border border-white/10 p-0.5" role="tablist">
        {[['bitacora', 'Bitácora'], ['conciliacion', 'Conciliación']].map(([k, t]) => (
          <button key={k} type="button" role="tab" aria-selected={pestana === k} onClick={() => setPestana(k)} className={cx('min-h-10 rounded-lg px-4 text-sm', pestana === k ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white')}>{t}</button>
        ))}
      </div>
      {pestana === 'bitacora' ? <Operaciones /> : <Conciliacion />}
    </div>
  )
}

function Operaciones() {
  const { estado } = useApp()
  const [f, setF] = useState({ tipo: '', pedidoId: '', actor: '' })
  const ops = useMemo(() => operaciones(estado, f), [estado, f])
  const eventos = ops.reduce((s, o) => s + o.eventos.length, 0)
  const importe = ops.reduce((s, o) => s + o.importe, 0)
  const cambiar = (k, v) => setF((p) => ({ ...p, [k]: v }))
  return (
    <Panel titulo="Operaciones confirmadas" accion={<Boton icono="descarga" disabled={!ops.length} onClick={() => descargar(`bitacora-${new Date().toISOString().slice(0, 10)}.csv`, csvBitacora(ops), 'text/csv;charset=utf-8')}>Exportar CSV</Boton>}>
      <div className="mb-3 grid gap-2 sm:grid-cols-3">
        <select aria-label="Tipo de operación" value={f.tipo} onChange={(e) => cambiar('tipo', e.target.value)} className="campo">
          <option value="">Operación: todas</option>
          {Object.entries(NOMBRE_COMANDO).map(([k, t]) => <option key={k} value={k}>{t[0].toUpperCase() + t.slice(1)}</option>)}
        </select>
        <select aria-label="Pedido" value={f.pedidoId} onChange={(e) => cambiar('pedidoId', e.target.value)} className="campo">
          <option value="">Pedido: todos</option>
          {estado.entidades.pedidos.map((p) => <option key={p.id} value={p.id}>{p.id}</option>)}
        </select>
        <select aria-label="Actor" value={f.actor} onChange={(e) => cambiar('actor', e.target.value)} className="campo">
          <option value="">Actor: todos</option>
          {Object.values(PERFILES).map((p) => <option key={p.actor.id} value={p.actor.id}>{p.actor.nombre}</option>)}
        </select>
      </div>
      <div className="mb-3 grid grid-cols-3 gap-2 text-center">
        <Total t="Operaciones" v={ops.length} />
        <Total t="Eventos" v={eventos} />
        <Total t="Movimiento de honorarios" v={pesosConSigno(importe)} />
      </div>
      <p className="mb-3 text-xs text-slate-500">El CSV exporta exactamente estas operaciones, con los mismos ids y una fila TOTAL con estos números. Saldo inicial: la instantánea de la revisión 1 (datos de ejemplo); lo que ves acá son los movimientos posteriores.</p>
      {ops.length === 0 ? (
        <Vacio titulo={estado.comandos.length ? 'Ninguna operación coincide' : 'Todavía no hay operaciones'} texto={estado.comandos.length ? 'Cambiá los filtros.' : 'Cuando cambies un estado, des de alta un pedido o decidas una propuesta, va a aparecer acá.'} />
      ) : (
        <ol className="space-y-2">
          {ops.map((o) => (
            <li key={o.comando.id} className="rounded-xl border border-white/10 bg-noche/40 p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-white">{NOMBRE_COMANDO[o.comando.tipo]}</span>
                <span className="rounded-full bg-white/5 px-2 py-0.5 font-mono text-xs text-slate-300">rev. {o.comando.revisionResultante}</span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">{formatoInstante(o.comando.instante)} · {nombreActor(o.comando.actor.id)} · <span className="font-mono break-all">{o.comando.id}</span></p>
              <ul className="mt-2 space-y-1">
                {o.eventos.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono text-neon">{e.id}</span>
                    <span className="text-slate-400">{e.entidadId}</span>
                    {e.estadoAnterior && ESTADOS.includes(e.estadoAnterior) && <ChipEstado estado={e.estadoAnterior} />}
                    {e.estadoNuevo && ESTADOS.includes(e.estadoNuevo) && <><span className="text-slate-500">→</span><ChipEstado estado={e.estadoNuevo} /></>}
                    <span className="text-slate-300">{e.efecto}</span>
                    {e.importe !== 0 && <strong className={e.importe > 0 ? 'text-emerald-300' : 'text-rose-300'}>{pesosConSigno(e.importe)}</strong>}
                    {e.motivo && <span className="text-slate-500">· {e.motivo}</span>}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  )
}

function Conciliacion() {
  const { estado } = useApp()
  const [f, setF] = useState({ estado: '', areaId: '', clienteId: '' })
  const c = useMemo(() => conciliar(estado, f), [estado, f])
  const cambiar = (k, v) => setF((p) => ({ ...p, [k]: v }))
  const nombre = (id) => estado.entidades.clientes.find((x) => x.id === id)?.nombre ?? id
  return (
    <Panel titulo="Conciliación de honorarios" accion={<Boton icono="descarga" disabled={!c.filas.length} onClick={() => descargar(`conciliacion-${new Date().toISOString().slice(0, 10)}.csv`, csvConciliacion(c), 'text/csv;charset=utf-8')}>Exportar CSV</Boton>}>
      <div className="mb-3 grid gap-2 sm:grid-cols-3">
        <select aria-label="Estado" value={f.estado} onChange={(e) => cambiar('estado', e.target.value)} className="campo"><option value="">Estado: todos</option>{ESTADOS.map((s) => <option key={s}>{s}</option>)}</select>
        <select aria-label="Área" value={f.areaId} onChange={(e) => cambiar('areaId', e.target.value)} className="campo"><option value="">Área: todas</option>{AREAS.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select>
        <select aria-label="Cliente" value={f.clienteId} onChange={(e) => cambiar('clienteId', e.target.value)} className="campo"><option value="">Cliente: todos</option>{estado.entidades.clientes.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>
      </div>
      <div className="mb-3 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
        <Total t="Saldo inicial" v={pesos(c.totales.inicial)} />
        <Total t="Movimientos" v={pesosConSigno(c.totales.movimientos)} />
        <Total t="Calculado" v={pesos(c.totales.calculado)} />
        <Total t="Registrado" v={pesos(c.totales.registrado)} />
      </div>
      <p className={cx('mb-3 flex items-center gap-2 rounded-xl border px-3 py-2 text-sm', c.totales.diferencias ? 'border-peligro/50 bg-peligro/10 text-rose-100' : 'border-exito/40 bg-exito/10 text-emerald-100')}>
        <Icono nombre={c.totales.diferencias ? 'alerta' : 'check'} className="size-4" />
        {c.filas.length === 0 ? 'Sin datos para conciliar con estos filtros.' : c.totales.diferencias ? `${c.totales.diferencias} pedido(s) no concilian: revisá sus eventos.` : `Concilia: ${c.filas.length} pedidos, ${c.totales.ajustesAceptados} ajuste(s) aceptado(s). Saldo inicial + movimientos = registrado.`}
      </p>
      {c.filas.length === 0 ? <Vacio titulo="Ningún pedido coincide" texto="Cambiá los filtros." /> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
              <tr>{['Pedido', 'Cliente', 'Estado', 'Saldo inicial', 'Movimientos', 'Calculado', 'Registrado', ''].map((h) => <th key={h} scope="col" className="px-3 py-2 font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody>
              {c.filas.map((r) => (
                <tr key={r.pedidoId} className="border-b border-white/5">
                  <td className="px-3 py-2"><a href={`#/pedidos/${r.pedidoId}`} className="font-mono text-neon hover:underline">{r.pedidoId}</a></td>
                  <td className="px-3 py-2 text-slate-300">{nombre(r.clienteId)}</td>
                  <td className="px-3 py-2"><ChipEstado estado={r.estado} /></td>
                  <td className="px-3 py-2">{pesos(r.inicial)}</td>
                  <td className="px-3 py-2">{r.movimientos.length ? <span title={r.movimientos.map((m) => `${m.eventoId}: ${m.importe}`).join('\n')}>{pesosConSigno(r.sumaMovimientos)} <span className="text-xs text-slate-500">({r.movimientos.map((m) => m.eventoId).join(', ')})</span></span> : <span className="text-slate-500">—</span>}</td>
                  <td className="px-3 py-2">{pesos(r.calculado)}</td>
                  <td className="px-3 py-2">{pesos(r.registrado)}</td>
                  <td className="px-3 py-2">{r.coincide ? <Icono nombre="check" className="size-4 text-exito" /> : <Icono nombre="alerta" className="size-4 text-peligro" />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  )
}

const Total = ({ t, v }) => (
  <div className="rounded-xl border border-white/10 bg-noche/50 p-2">
    <p className="text-[11px] uppercase tracking-wider text-slate-500">{t}</p>
    <p className="font-titulo text-base font-bold text-white sm:text-lg">{v}</p>
  </div>
)
