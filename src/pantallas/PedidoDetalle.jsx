import { useState } from 'react'
import { AREAS, CATALOGO, DIAS_AVISO } from '../config'
import { pesos, pesosConSigno } from '../domain/dinero'
import { formatoFecha, formatoInstante } from '../domain/fechas'
import { nombreActor, puede } from '../domain/motor'
import { buscarTipo, esFinal, rangoHonorario, TRANSICIONES } from '../domain/reglas'
import { useApp, useOperacion } from '../estado'
import { Aviso, Boton, Campo, ChipEstado, cx, Enlace, Icono, MarcaVencimiento, Panel, PUNTO_ESTADO, Vacio, Volver } from '../ui'
import DialogoTransicion from './Transicion'

export default function PedidoDetalle({ id }) {
  const { estado, hoy, perfil } = useApp()
  const p = estado.entidades.pedidos.find((x) => x.id === id)
  const [hacia, setHacia] = useState(null)
  const [hecho, setHecho] = useState(null)
  if (!p) return <Vacio titulo="Ese pedido no existe" texto={`No encontramos ${id}.`}><Enlace href="#/">Volver al tablero</Enlace></Vacio>
  const c = estado.entidades.clientes.find((x) => x.id === p.clienteId)
  const tipo = buscarTipo(CATALOGO, p.tipoId)
  const final = esFinal(p.estado)
  const salidas = TRANSICIONES[p.estado]
  const propuestas = estado.entidades.propuestas.filter((x) => x.pedidoId === p.id).reverse()
  const ajustes = estado.entidades.ajustes.filter((a) => a.pedidoId === p.id)

  return (
    <div className="space-y-4">
      <Volver href="#/">Tablero</Volver>
      <section className="vidrio escaneo p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-sm text-neon">{p.id}</p>
            <h1 className="mt-1 text-2xl font-bold">{tipo?.nombre}</h1>
            <p className="text-sm text-slate-400">{AREAS.find((a) => a.id === p.areaId)?.nombre} · {c?.nombre}</p>
          </div>
          <div className="flex flex-col items-end gap-2"><ChipEstado estado={p.estado} /><MarcaVencimiento pedido={p} hoy={hoy} dias={DIAS_AVISO} /></div>
        </div>
        {hecho && <div className="mt-4"><Aviso tipo="exito" onCerrar={() => setHecho(null)}>{hecho}</Aviso></div>}
        <div className="mt-5">
          {final ? (
            <p className="flex items-center gap-2 rounded-xl border border-white/10 bg-noche/40 px-3 py-2 text-sm text-slate-400"><Icono nombre="candado" className="size-4" /> Caso final: no tiene transiciones, no se edita ni se reabre.</p>
          ) : puede(perfil, 'transicionarPedido') ? (
            <div className="flex flex-wrap gap-2">
              {salidas.map((s) => <Boton key={s} variante={s === 'Desistido' ? 'peligro' : 'primario'} icono={s === 'Desistido' ? 'x' : 'flecha'} onClick={() => setHacia(s)}>Pasar a {s}</Boton>)}
              {puede(perfil, 'editarPedido') && <Enlace href={`#/pedidos/${p.id}/editar`} icono="lapiz">Editar datos</Enlace>}
            </div>
          ) : (
            <p className="text-sm text-slate-400">Tu perfil de demo no cambia estados. Transiciones posibles: {salidas.join(', ')}.</p>
          )}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          <Panel titulo="Datos del pedido">
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <Dato t="Fecha de ingreso">{formatoFecha(p.fechaIngreso)}</Dato>
              <Dato t="Próximo vencimiento">{formatoFecha(p.vencimiento)}</Dato>
              <Dato t="Honorario vigente">{p.honorario === null ? <span className="text-oro">Sin definir (se fija al presupuestar)</span> : pesos(p.honorario)}</Dato>
              <Dato t="Honorario de lista del tipo">{tipo ? `${pesos(tipo.honorarioLista)} (rango ${pesos(rangoHonorario(tipo).min)} – ${pesos(rangoHonorario(tipo).max)})` : '—'}</Dato>
              {p.motivoDesistimiento && <Dato t="Motivo del desistimiento" ancho>{p.motivoDesistimiento}</Dato>}
              <Dato t="Descripción" ancho><span className="whitespace-pre-wrap">{p.descripcion}</span></Dato>
              <Dato t="Versión del registro">v{p.version}</Dato>
            </dl>
          </Panel>

          <Panel titulo="Historial de estados">
            <ol className="relative space-y-4 border-l border-white/10 pl-5">
              {[...p.historial].reverse().map((h, i) => (
                <li key={i} className="relative">
                  <span className={cx('absolute -left-[26px] top-1 size-3 rounded-full ring-4 ring-noche', PUNTO_ESTADO[h.estadoNuevo])} />
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    {h.estadoAnterior && <><ChipEstado estado={h.estadoAnterior} /><span className="text-slate-500">→</span></>}
                    <ChipEstado estado={h.estadoNuevo} />
                  </div>
                  <p className="mt-1 text-xs text-slate-400"><time dateTime={h.instante}>{formatoInstante(h.instante)}</time> · {nombreActor(h.actor)}{h.comandoId ? '' : ' · dato de ejemplo'}</p>
                  <p className="mt-1 text-sm text-slate-200">{h.nota}</p>
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel titulo="Contacto del cliente">
            {c ? (
              <div className="space-y-2 text-sm">
                <a href={`#/clientes/${c.id}`} className="flex items-center gap-2 font-semibold text-white hover:text-neon"><Icono nombre={c.tipo === 'Empresa' ? 'empresa' : 'persona'} className="size-4" />{c.nombre}</a>
                <p className="text-slate-400">{c.tipo} · Doc. {c.documento}{c.archivado && <span className="ml-2 text-oro">(archivado)</span>}</p>
                {c.correo && <p className="flex items-center gap-2"><Icono nombre="correo" className="size-4 text-slate-500" /><a className="text-neon hover:underline" href={`mailto:${c.correo}`}>{c.correo}</a></p>}
                {c.telefono && <p className="flex items-center gap-2"><Icono nombre="telefono" className="size-4 text-slate-500" /><a className="hover:text-neon" href={`tel:${c.telefono.replace(/\s/g, '')}`}>{c.telefono}</a></p>}
                <p className="flex items-center gap-2"><Icono nombre="pin" className="size-4 text-slate-500" />{c.localidad}</p>
                {c.observaciones && <p className="rounded-lg bg-white/5 p-2 text-slate-300">{c.observaciones}</p>}
              </div>
            ) : <p className="text-sm text-slate-400">Cliente no encontrado.</p>}
          </Panel>

          <Panel titulo="Correcciones con revisión">
            <p className="mb-3 text-xs text-slate-400">Honorario y vencimiento de un pedido confirmado solo cambian con una propuesta que acepta otra persona (perfil Revisor). Cada corrección aceptada crea un ajuste vinculado; el historial no se reescribe.</p>
            {!final && puede(perfil, 'proponerCorreccion') && <Proponer pedido={p} />}
            {final && <p className="mb-3 text-sm text-slate-400">Caso final: no admite correcciones.</p>}
            {propuestas.length === 0 ? <p className="text-sm text-slate-500">Sin propuestas para este pedido.</p> : (
              <ul className="mt-3 space-y-2">
                {propuestas.map((pr) => (
                  <li key={pr.id} className="rounded-xl border border-white/10 bg-noche/40 p-3 text-sm">
                    <div className="flex items-center justify-between gap-2"><a href="#/revision" className="font-mono text-neon">{pr.id}</a><EstadoPropuesta estado={pr.estado} /></div>
                    <Comparacion anterior={pr.anterior} nuevo={pr.cambios} />
                    <p className="mt-1 text-xs text-slate-400">Motivo: {pr.motivo}</p>
                    {pr.ajusteId && <p className="text-xs text-emerald-300">Ajuste {pr.ajusteId}: {pesosConSigno(ajustes.find((a) => a.id === pr.ajusteId)?.deltaHonorario ?? 0)}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
      <DialogoTransicion pedido={hacia ? p : null} hacia={hacia} onCerrar={() => setHacia(null)} onHecho={(r) => setHecho(`Listo: pasó a ${r.resultado.estado} y quedó en el historial.`)} />
    </div>
  )
}

const Dato = ({ t, children, ancho }) => (
  <div className={ancho ? 'sm:col-span-2' : ''}>
    <dt className="text-xs uppercase tracking-wider text-slate-500">{t}</dt>
    <dd className="mt-0.5 text-slate-100">{children}</dd>
  </div>
)

export function EstadoPropuesta({ estado }) {
  const c = { pendiente: 'border-oro/50 text-oro', aceptada: 'border-exito/50 text-emerald-300', rechazada: 'border-peligro/50 text-rose-300' }[estado]
  return <span className={cx('rounded-full border px-2 py-0.5 text-xs font-semibold capitalize', c)}>{estado}</span>
}

const valor = (k, v) => (k === 'honorario' ? (v === null || v === undefined ? 'Sin definir' : pesos(v)) : v ? formatoFecha(v) : 'Sin vencimiento')
export function Comparacion({ anterior, nuevo }) {
  return (
    <dl className="mt-2 space-y-1">
      {Object.keys(nuevo).map((k) => (
        <div key={k} className="flex flex-wrap items-center gap-2">
          <dt className="w-24 text-xs capitalize text-slate-500">{k}</dt>
          <dd className="flex flex-wrap items-center gap-2"><span className="text-slate-400 line-through decoration-peligro/70">{valor(k, anterior[k])}</span><Icono nombre="flecha" className="size-3.5 text-neon" /><span className="font-semibold text-white">{valor(k, nuevo[k])}</span></dd>
        </div>
      ))}
    </dl>
  )
}

function Proponer({ pedido }) {
  const { ejecutar } = useApp()
  const op = useOperacion()
  const tipo = buscarTipo(CATALOGO, pedido.tipoId)
  const [abierto, setAbierto] = useState(false)
  const [honorario, setHonorario] = useState(pedido.honorario === null ? '' : String(pedido.honorario))
  const [vencimiento, setVencimiento] = useState(pedido.vencimiento ?? '')
  const [motivo, setMotivo] = useState('')
  const [res, setRes] = useState(null)
  if (!abierto) return <Boton icono="lapiz" onClick={() => { setAbierto(true); setRes(null) }} className="w-full">Proponer corrección de honorario o vencimiento</Boton>
  const enviar = (e) => {
    e.preventDefault()
    const cambios = {}
    if (honorario !== '' && Number(honorario) !== pedido.honorario) cambios.honorario = Number(honorario)
    if ((vencimiento || null) !== pedido.vencimiento) cambios.vencimiento = vencimiento || null
    const r = ejecutar({ id: op.id, tipo: 'proponerCorreccion', datos: { pedidoId: pedido.id, cambios, motivo } })
    if (!r.ok) return setRes({ error: r.error })
    op.renovar()
    setAbierto(false)
    setMotivo('')
    setRes(null)
  }
  const rango = tipo ? rangoHonorario(tipo) : null
  return (
    <form onSubmit={enviar} noValidate className="space-y-3 rounded-xl border border-neon/20 bg-neon/5 p-3">
      {res?.error && <Aviso tipo="error">{res.error.mensaje}</Aviso>}
      <Campo id="c-hon" etiqueta="Honorario propuesto" error={res?.error?.campos?.honorario} ayuda={rango && `Entre ${pesos(rango.min)} y ${pesos(rango.max)}.`}>
        <input id="c-hon" type="number" inputMode="numeric" step="1" value={honorario} onChange={(e) => setHonorario(e.target.value)} className="campo" />
      </Campo>
      <Campo id="c-venc" etiqueta="Vencimiento propuesto" error={res?.error?.campos?.vencimiento} ayuda="Vacío = sin vencimiento.">
        <input id="c-venc" type="date" min={pedido.fechaIngreso} value={vencimiento} onChange={(e) => setVencimiento(e.target.value)} className="campo" />
      </Campo>
      <Campo id="c-motivo" etiqueta="Motivo *" error={res?.error?.campos?.motivo}>
        <textarea id="c-motivo" rows={2} maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} className="campo" />
      </Campo>
      <p className="text-xs text-slate-400">La propuesta no cambia nada hasta que la acepte otra persona.</p>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Boton onClick={() => setAbierto(false)}>Cancelar</Boton>
        <Boton type="submit" variante="primario">Enviar a revisión</Boton>
      </div>
    </form>
  )
}
