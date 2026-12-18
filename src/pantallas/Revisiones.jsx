import { useState } from 'react'
import { CATALOGO } from '../config'
import { pesos, pesosConSigno } from '../domain/dinero'
import { formatoFecha, formatoInstante } from '../domain/fechas'
import { nombreActor, PERFILES, puede } from '../domain/motor'
import { buscarTipo, esFinal } from '../domain/reglas'
import { useApp, useOperacion } from '../estado'
import { urlFoto } from '../fotos'
import { Aviso, Boton, Campo, cx, Panel, Vacio } from '../ui'
import { Comparacion, EstadoPropuesta } from './PedidoDetalle'

export default function Revisiones() {
  const { estado, perfil } = useApp()
  const [pestana, setPestana] = useState('pendiente')
  const todas = [...estado.entidades.propuestas].reverse()
  const lista = todas.filter((p) => (pestana === 'pendiente' ? p.estado === 'pendiente' : p.estado !== 'pendiente'))
  return (
    <div className="space-y-4">
      <section className="vidrio relative isolate overflow-hidden p-5">
        <img src={urlFoto('justicia')} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-25" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-noche via-noche/85 to-noche/30" />
        <p className="text-xs uppercase tracking-[0.25em] text-neon">Control de cambios</p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Revisión de operaciones</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-400">Propuestas que corrigen honorario o vencimiento de un pedido ya confirmado. Una propuesta no mueve nada hasta que el Revisor la acepta; quien la creó no puede decidirla. Al decidir, el motor vuelve a validar todo con los datos vigentes.</p>
        {!puede(perfil, 'decidirPropuesta') && <p className="mt-3 text-sm text-oro">Estás como {PERFILES[perfil].nombre}: podés ver la bandeja; decide el perfil Revisor.</p>}
      </section>
      <div className="inline-flex rounded-xl border border-white/10 p-0.5" role="tablist">
        {[['pendiente', 'Pendientes'], ['decididas', 'Decididas']].map(([k, t]) => (
          <button key={k} role="tab" aria-selected={pestana === k} type="button" onClick={() => setPestana(k)} className={cx('min-h-10 rounded-lg px-4 text-sm', pestana === k ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white')}>
            {t} <span className="ml-1 text-xs text-slate-500">{todas.filter((p) => (k === 'pendiente' ? p.estado === 'pendiente' : p.estado !== 'pendiente')).length}</span>
          </button>
        ))}
      </div>
      {lista.length === 0
        ? <Vacio titulo={pestana === 'pendiente' ? 'No hay propuestas pendientes' : 'Todavía no se decidió ninguna propuesta'} texto="Las propuestas se crean desde el detalle de un pedido abierto, en «Correcciones con revisión»." />
        : <div className="grid gap-3 lg:grid-cols-2">{lista.map((p) => <Tarjeta key={p.id} propuesta={p} />)}</div>}
    </div>
  )
}

function Tarjeta({ propuesta: pr }) {
  const { estado, perfil, ejecutar } = useApp()
  const op = useOperacion()
  const [justificacion, setJustificacion] = useState('')
  const [error, setError] = useState(null)
  const pedido = estado.entidades.pedidos.find((p) => p.id === pr.pedidoId)
  const cliente = estado.entidades.clientes.find((c) => c.id === pedido?.clienteId)
  const ajuste = estado.entidades.ajustes.find((a) => a.id === pr.ajusteId)
  const desactualizada = pr.estado === 'pendiente' && pedido && (pedido.version !== pr.versionPartida || esFinal(pedido.estado))
  const soyCreador = PERFILES[perfil].actor.id === pr.creador
  const decidir = (decision) => {
    const r = ejecutar({ id: op.id, tipo: 'decidirPropuesta', entidadId: pr.id, datos: { decision, justificacion } })
    if (!r.ok) return setError(r.error)
    op.renovar()
    setError(null)
  }
  const delta = 'honorario' in pr.cambios ? (pr.cambios.honorario ?? 0) - (pr.anterior.honorario ?? 0) : null
  return (
    <Panel className={cx(desactualizada && 'border-oro/40')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-neon">{pr.id}</span>
        <EstadoPropuesta estado={pr.estado} />
      </div>
      <p className="mt-2 text-sm"><a href={`#/pedidos/${pr.pedidoId}`} className="font-semibold text-white hover:text-neon">{pr.pedidoId}</a> <span className="text-slate-400">· {cliente?.nombre} · {buscarTipo(CATALOGO, pedido?.tipoId)?.nombre}</span></p>
      <div className="mt-3 rounded-xl border border-white/10 bg-noche/40 p-3">
        <p className="etiqueta !mb-0">Anterior → propuesto</p>
        <Comparacion anterior={pr.anterior} nuevo={pr.cambios} />
      </div>
      <div className="mt-3 text-sm">
        <p className="etiqueta">Recursos afectados</p>
        <ul className="space-y-1 text-slate-300">
          {delta !== null && <li>Honorario de {pr.pedidoId}: {pesos(pr.anterior.honorario ?? 0)} → {pesos(pr.cambios.honorario)} <strong className={delta >= 0 ? 'text-emerald-300' : 'text-rose-300'}>({pesosConSigno(delta)})</strong></li>}
          {'vencimiento' in pr.cambios && <li>Vencimiento de {pr.pedidoId}: {formatoFecha(pr.anterior.vencimiento)} → {formatoFecha(pr.cambios.vencimiento)} (cambia la marca del tablero)</li>}
        </ul>
      </div>
      <p className="mt-3 text-sm"><span className="etiqueta !inline">Motivo:</span> <span className="text-slate-200">{pr.motivo}</span></p>
      <p className="mt-1 text-xs text-slate-500">Creada por {nombreActor(pr.creador)} · {formatoInstante(pr.creadaEn)} · versión de partida v{pr.versionPartida}{pedido && ` (vigente v${pedido.version})`}</p>
      {pr.estado !== 'pendiente' && (
        <div className="mt-3 rounded-xl border border-white/10 bg-white/5 p-3 text-sm">
          <p>Decidida por <strong>{nombreActor(pr.decisor)}</strong> · {formatoInstante(pr.decididaEn)}</p>
          <p className="text-slate-300">Justificación: {pr.justificacion}</p>
          {ajuste && <p className="mt-1 text-emerald-300">Creó el ajuste {ajuste.id} ({pesosConSigno(ajuste.deltaHonorario)}), vinculado a esta propuesta.</p>}
          {pr.estado === 'rechazada' && <p className="mt-1 text-slate-400">No movió nada: el pedido quedó como estaba.</p>}
        </div>
      )}
      {pr.estado === 'pendiente' && (
        <div className="mt-4 space-y-3">
          {desactualizada && <Aviso tipo="alerta">El pedido cambió desde que se hizo la propuesta{esFinal(pedido.estado) ? ` y ahora está ${pedido.estado}` : ''}. Si la aceptás, el motor la va a rechazar; lo correcto es rechazarla y proponer de nuevo.</Aviso>}
          {error && <Aviso tipo="error"><strong>No se aplicó.</strong> {error.mensaje}</Aviso>}
          {puede(perfil, 'decidirPropuesta') ? (
            <>
              {soyCreador && <Aviso tipo="alerta">Vos creaste esta propuesta: no podés decidirla (el motor lo bloquea).</Aviso>}
              <Campo id={`j-${pr.id}`} etiqueta="Justificación (obligatoria para aceptar o rechazar)" error={error?.campos?.justificacion}>
                <textarea id={`j-${pr.id}`} rows={2} maxLength={300} value={justificacion} onChange={(e) => setJustificacion(e.target.value)} className="campo" />
              </Campo>
              <div className="grid grid-cols-2 gap-2">
                <Boton variante="peligro" icono="x" onClick={() => decidir('rechazar')}>Rechazar</Boton>
                <Boton variante="exito" icono="check" onClick={() => decidir('aceptar')}>Aceptar</Boton>
              </div>
            </>
          ) : <p className="text-xs text-slate-500">Esperando decisión del perfil Revisor.</p>}
        </div>
      )}
    </Panel>
  )
}
