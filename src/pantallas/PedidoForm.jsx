import { useMemo, useState } from 'react'
import { AREAS, CATALOGO } from '../config'
import { pesos } from '../domain/dinero'
import { formatoFecha } from '../domain/fechas'
import { puede } from '../domain/motor'
import { buscarTipo, esFinal, rangoHonorario, tiposDeArea, validarPedido } from '../domain/reglas'
import { useApp, useOperacion } from '../estado'
import { Aviso, Boton, Campo, cx, Enlace, ir, Panel, Vacio, Volver } from '../ui'

export default function PedidoForm({ id = null }) {
  const { estado, hoy, perfil, ejecutar, falloPendiente } = useApp()
  const { clientes, pedidos } = estado.entidades
  const existente = id ? pedidos.find((p) => p.id === id) : null
  const op = useOperacion()
  const clienteInicial = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('cliente') ?? ''
  const [d, setD] = useState(() => existente
    ? { clienteId: existente.clienteId, areaId: existente.areaId, tipoId: existente.tipoId, descripcion: existente.descripcion, fechaIngreso: existente.fechaIngreso }
    : { clienteId: clienteInicial, areaId: '', tipoId: '', descripcion: '', fechaIngreso: hoy, vencimiento: '', honorario: '' })
  const [tocado, setTocado] = useState({})
  const [enviado, setEnviado] = useState(false)
  const [error, setError] = useState(null)

  const tipo = buscarTipo(CATALOGO, d.tipoId)
  const rango = tipo ? rangoHonorario(tipo) : null
  const datosMotor = existente ? d : { ...d, vencimiento: d.vencimiento || null, honorario: d.honorario === '' ? null : Number(d.honorario) }
  const clientesValidos = existente ? clientes.map((c) => (c.id === existente.clienteId ? { ...c, archivado: false } : c)) : clientes
  const errores = useMemo(() => validarPedido(datosMotor, { clientes: clientesValidos, catalogo: CATALOGO, hoy, conHonorario: !existente }), [JSON.stringify(datosMotor), clientes, hoy]) // eslint-disable-line react-hooks/exhaustive-deps
  const errorDe = (k) => (enviado || tocado[k]) && (error?.campos?.[k] ?? errores[k])

  if (id && !existente) return <Vacio titulo="Ese pedido no existe" texto={`No encontramos ${id}.`}><Enlace href="#/">Volver al tablero</Enlace></Vacio>
  if (existente && esFinal(existente.estado)) return <Vacio titulo={`${existente.id} está ${existente.estado}`} texto="Los casos finales no se editan ni se reabren."><Enlace href={`#/pedidos/${existente.id}`}>Ver detalle</Enlace></Vacio>
  const permitido = puede(perfil, existente ? 'editarPedido' : 'crearPedido')

  const cambiar = (k, v) => {
    setError(null)
    setD((prev) => {
      const n = { ...prev, [k]: v }
      if (k === 'areaId') n.tipoId = ''
      if (k === 'tipoId' && !existente) {
        const t = buscarTipo(CATALOGO, v)
        n.honorario = t ? String(t.honorarioLista) : ''
      }
      return n
    })
  }
  const tocar = (k) => setTocado((t) => ({ ...t, [k]: true }))

  const guardar = (e) => {
    e.preventDefault()
    setEnviado(true)
    if (Object.keys(errores).length) return setError({ mensaje: 'Revisá los campos marcados.', campos: errores })
    const datos = existente
      ? Object.fromEntries(Object.entries(d).filter(([k, v]) => v !== existente[k]))
      : datosMotor
    const r = ejecutar({ id: op.id, tipo: existente ? 'editarPedido' : 'crearPedido', entidadId: existente?.id ?? null, datos })
    if (!r.ok) return setError(r.error)
    op.renovar()
    ir(`/pedidos/${r.resultado.pedidoId}`)
  }

  const clientesActivos = clientes.filter((c) => !c.archivado || c.id === existente?.clienteId)
  const largo = d.descripcion.trim().length
  return (
    <form onSubmit={guardar} noValidate className="mx-auto max-w-3xl">
      <Volver href={existente ? `#/pedidos/${existente.id}` : '#/'} />
      <Panel titulo={existente ? `Editar ${existente.id}` : 'Nuevo pedido'}>
        {!permitido && <div className="mb-4"><Aviso tipo="alerta">Tu perfil de demo no puede {existente ? 'editar' : 'dar de alta'} pedidos. Cambiá a Operación arriba. Si guardás igual, el motor lo rechaza.</Aviso></div>}
        {error && <div className="mb-4"><Aviso tipo="error"><strong>{error.codigo === 'ERROR_GUARDADO' ? 'No se guardó.' : 'No se puede guardar todavía.'}</strong> {error.mensaje}</Aviso></div>}
        {falloPendiente && <div className="mb-4"><Aviso tipo="alerta">El próximo guardado va a fallar a propósito (prueba de recuperación). Tu formulario queda tal cual para reintentar.</Aviso></div>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="p-cliente" etiqueta="Cliente *" error={errorDe('clienteId')} className="sm:col-span-2" ayuda={!clientesActivos.length && 'No hay clientes cargados.'}>
            <select id="p-cliente" value={d.clienteId} onChange={(e) => cambiar('clienteId', e.target.value)} onBlur={() => tocar('clienteId')} className={cx('campo', errorDe('clienteId') && 'campo-error')}>
              <option value="">Elegí un cliente…</option>
              {clientesActivos.map((c) => <option key={c.id} value={c.id}>{c.nombre} · {c.documento}</option>)}
            </select>
            {!existente && <a href="#/clientes/nuevo" className="mt-1 inline-block text-xs text-neon hover:underline">+ Dar de alta un cliente nuevo</a>}
          </Campo>
          <Campo id="p-area" etiqueta="Área *" error={errorDe('areaId')}>
            <select id="p-area" value={d.areaId} onChange={(e) => cambiar('areaId', e.target.value)} onBlur={() => tocar('areaId')} className={cx('campo', errorDe('areaId') && 'campo-error')}>
              <option value="">Elegí un área…</option>
              {AREAS.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
            </select>
          </Campo>
          <Campo id="p-tipo" etiqueta="Tipo de asunto *" error={errorDe('tipoId')} ayuda={!d.areaId && 'Primero elegí el área.'}>
            <select id="p-tipo" value={d.tipoId} disabled={!d.areaId} onChange={(e) => cambiar('tipoId', e.target.value)} onBlur={() => tocar('tipoId')} className={cx('campo', errorDe('tipoId') && 'campo-error')}>
              <option value="">{d.areaId ? 'Elegí un tipo…' : '—'}</option>
              {tiposDeArea(CATALOGO, d.areaId).map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
            </select>
          </Campo>
          <Campo id="p-desc" etiqueta="Descripción breve *" error={errorDe('descripcion')} className="sm:col-span-2" ayuda="Entre 20 y 500 caracteres.">
            <textarea id="p-desc" rows={4} value={d.descripcion} onChange={(e) => cambiar('descripcion', e.target.value)} onBlur={() => tocar('descripcion')} className={cx('campo', errorDe('descripcion') && 'campo-error')} />
            <p className={cx('mt-1 text-right text-xs', largo < 20 || largo > 500 ? 'text-oro' : 'text-slate-500')}>{largo} / 500</p>
          </Campo>
          <Campo id="p-ingreso" etiqueta="Fecha de ingreso *" error={errorDe('fechaIngreso')} ayuda="No puede ser posterior a hoy.">
            <input id="p-ingreso" type="date" max={hoy} value={d.fechaIngreso} onChange={(e) => cambiar('fechaIngreso', e.target.value)} onBlur={() => tocar('fechaIngreso')} className={cx('campo', errorDe('fechaIngreso') && 'campo-error')} />
          </Campo>
          {existente ? (
            <div className="rounded-xl border border-white/10 bg-noche/40 p-3 text-sm">
              <p className="etiqueta">Vencimiento y honorario</p>
              <p className="text-slate-300">Vence {formatoFecha(existente.vencimiento)} · {existente.honorario === null ? 'Sin honorario' : pesos(existente.honorario)}</p>
              <p className="mt-1 text-xs text-slate-500">Se corrigen con una propuesta que revisa otra persona, desde el <a className="text-neon hover:underline" href={`#/pedidos/${existente.id}`}>detalle</a>.</p>
            </div>
          ) : (
            <>
              <Campo id="p-venc" etiqueta="Próximo vencimiento" error={errorDe('vencimiento')} ayuda="Opcional. No anterior a la fecha de ingreso.">
                <input id="p-venc" type="date" min={d.fechaIngreso || undefined} value={d.vencimiento} onChange={(e) => cambiar('vencimiento', e.target.value)} onBlur={() => tocar('vencimiento')} className={cx('campo', errorDe('vencimiento') && 'campo-error')} />
              </Campo>
              <Campo id="p-hon" etiqueta="Honorario sugerido (UYU)" error={errorDe('honorario')} className="sm:col-span-2"
                ayuda={rango ? `Lista ${pesos(rango.sugerido)}. Editable entre ${pesos(rango.min)} y ${pesos(rango.max)}. Podés dejarlo vacío y fijarlo al presupuestar.` : 'Se sugiere al elegir el tipo de asunto.'}>
                <div className="flex items-center gap-2">
                  <input id="p-hon" type="number" inputMode="numeric" step="1" min={rango?.min} max={rango?.max} disabled={!tipo} value={d.honorario} onChange={(e) => cambiar('honorario', e.target.value)} onBlur={() => tocar('honorario')} className={cx('campo', errorDe('honorario') && 'campo-error')} />
                  {rango && <Boton onClick={() => cambiar('honorario', String(rango.sugerido))} className="shrink-0">Lista</Boton>}
                </div>
                {rango && d.honorario !== '' && (
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                    <div className={cx('h-full rounded-full transition-all', errores.honorario ? 'bg-peligro' : 'bg-gradient-to-r from-neon to-violeta')} style={{ width: `${Math.max(2, Math.min(100, ((Number(d.honorario) - rango.min) / (rango.max - rango.min)) * 100))}%` }} />
                  </div>
                )}
              </Campo>
            </>
          )}
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Enlace href={existente ? `#/pedidos/${existente.id}` : '#/'}>Cancelar</Enlace>
          <Boton type="submit" variante="primario" icono="check">{existente ? 'Guardar cambios' : 'Registrar pedido'}</Boton>
        </div>
        <p className="mt-3 text-xs text-slate-500">La app registra el pedido; no da asesoramiento jurídico. Todos los datos son de ejemplo.</p>
      </Panel>
    </form>
  )
}
