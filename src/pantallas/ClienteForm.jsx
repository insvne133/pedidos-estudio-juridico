import { useMemo, useState } from 'react'
import { CATALOGO, LOCALIDADES } from '../config'
import { puede } from '../domain/motor'
import { validarCliente } from '../domain/reglas'
import { useApp, useOperacion } from '../estado'
import { Aviso, Boton, Campo, cx, Enlace, ir, Panel, Vacio, Volver } from '../ui'

const VACIO = { nombre: '', tipo: 'Persona', documento: '', correo: '', telefono: '', localidad: 'Paysandú', observaciones: '' }

export default function ClienteForm({ id = null }) {
  const { estado, perfil, ejecutar, falloPendiente } = useApp()
  const existente = id ? estado.entidades.clientes.find((c) => c.id === id) : null
  const op = useOperacion()
  const [d, setD] = useState(() => (existente ? Object.fromEntries(Object.keys(VACIO).map((k) => [k, existente[k] ?? ''])) : VACIO))
  const [tocado, setTocado] = useState({})
  const [enviado, setEnviado] = useState(false)
  const [error, setError] = useState(null)
  const errores = useMemo(() => validarCliente(d, { clientes: estado.entidades.clientes, catalogo: CATALOGO, idPropio: existente?.id ?? null }), [d, estado.entidades.clientes, existente?.id])
  if (id && !existente) return <Vacio titulo="Ese cliente no existe"><Enlace href="#/clientes">Volver a clientes</Enlace></Vacio>
  if (existente?.archivado) return <Vacio titulo="Cliente archivado" texto="Los clientes archivados conservan su historial y no se editan."><Enlace href={`#/clientes/${existente.id}`}>Ver ficha</Enlace></Vacio>
  const errorDe = (k) => (enviado || tocado[k]) && (error?.campos?.[k] ?? errores[k])
  const cambiar = (k, v) => { setError(null); setD((p) => ({ ...p, [k]: v })) }
  const tocar = (k) => setTocado((t) => ({ ...t, [k]: true }))
  const guardar = (e) => {
    e.preventDefault()
    setEnviado(true)
    if (Object.keys(errores).length) return setError({ mensaje: 'Revisá los campos marcados.', campos: errores })
    const r = ejecutar({ id: op.id, tipo: existente ? 'editarCliente' : 'crearCliente', entidadId: existente?.id ?? null, datos: d })
    if (!r.ok) return setError(r.error)
    op.renovar()
    ir(`/clientes/${r.resultado.clienteId}`)
  }
  const input = (k, props = {}) => (
    <input id={`c-${k}`} value={d[k]} onChange={(e) => cambiar(k, e.target.value)} onBlur={() => tocar(k)} className={cx('campo', errorDe(k) && 'campo-error')} aria-invalid={!!errorDe(k)} {...props} />
  )
  return (
    <form onSubmit={guardar} noValidate className="mx-auto max-w-2xl">
      <Volver href={existente ? `#/clientes/${existente.id}` : '#/clientes'} />
      <Panel titulo={existente ? `Editar ${existente.nombre}` : 'Nuevo cliente'}>
        {!puede(perfil, existente ? 'editarCliente' : 'crearCliente') && <div className="mb-4"><Aviso tipo="alerta">Tu perfil de demo no gestiona clientes. Cambiá a Operación; si guardás igual, el motor lo rechaza.</Aviso></div>}
        {error && <div className="mb-4"><Aviso tipo="error"><strong>{error.codigo === 'ERROR_GUARDADO' ? 'No se guardó.' : 'No se puede guardar todavía.'}</strong> {error.mensaje}</Aviso></div>}
        {falloPendiente && <div className="mb-4"><Aviso tipo="alerta">El próximo guardado va a fallar a propósito. El formulario queda cargado para reintentar.</Aviso></div>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="c-nombre" etiqueta="Nombre *" error={errorDe('nombre')} className="sm:col-span-2">{input('nombre', { autoComplete: 'off', maxLength: 120 })}</Campo>
          <fieldset>
            <legend className="etiqueta">Tipo *</legend>
            <div className="grid grid-cols-2 gap-2">
              {['Persona', 'Empresa'].map((t) => (
                <label key={t} className={cx('flex min-h-11 cursor-pointer items-center justify-center rounded-xl border text-sm transition', d.tipo === t ? 'border-neon/60 bg-neon/10 text-white' : 'border-white/10 text-slate-400 hover:border-white/30')}>
                  <input type="radio" name="tipo" value={t} checked={d.tipo === t} onChange={() => cambiar('tipo', t)} className="sr-only" />{t}
                </label>
              ))}
            </div>
          </fieldset>
          <Campo id="c-documento" etiqueta="Documento (de ejemplo) *" error={errorDe('documento')} ayuda="Único. CI o RUT inventados; se comparan sin puntos ni guiones.">{input('documento', { autoComplete: 'off' })}</Campo>
          <Campo id="c-correo" etiqueta="Correo" error={errorDe('correo')}>{input('correo', { type: 'email', inputMode: 'email', autoComplete: 'off' })}</Campo>
          <Campo id="c-telefono" etiqueta="Teléfono" error={errorDe('telefono')}>{input('telefono', { type: 'tel', inputMode: 'tel', autoComplete: 'off' })}</Campo>
          <Campo id="c-localidad" etiqueta="Localidad *" error={errorDe('localidad')}>
            <select id="c-localidad" value={d.localidad} onChange={(e) => cambiar('localidad', e.target.value)} className="campo">
              {LOCALIDADES.map((l) => <option key={l}>{l}</option>)}
            </select>
          </Campo>
          <Campo id="c-observaciones" etiqueta="Observaciones" error={errorDe('observaciones')} className="sm:col-span-2">
            <textarea id="c-observaciones" rows={3} maxLength={500} value={d.observaciones} onChange={(e) => cambiar('observaciones', e.target.value)} className="campo" />
          </Campo>
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Enlace href={existente ? `#/clientes/${existente.id}` : '#/clientes'}>Cancelar</Enlace>
          <Boton type="submit" variante="primario" icono="check">{existente ? 'Guardar cambios' : 'Dar de alta'}</Boton>
        </div>
      </Panel>
    </form>
  )
}
