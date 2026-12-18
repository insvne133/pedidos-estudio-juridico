// Diálogo de cambio de estado. Lo usan el detalle y la vista en columnas (arrastrar y soltar).
// El motor decide: si falta honorario o motivo, o la transición no está en la tabla, se rechaza
// y el formulario conserva lo escrito.
import { useEffect, useState } from 'react'
import { CATALOGO } from '../config'
import { pesos } from '../domain/dinero'
import { buscarTipo, rangoHonorario } from '../domain/reglas'
import { useApp, useOperacion } from '../estado'
import { Aviso, Boton, Campo, ChipEstado, Modal } from '../ui'

export default function DialogoTransicion({ pedido, hacia, onCerrar, onHecho }) {
  const { ejecutar } = useApp()
  const op = useOperacion()
  const tipo = pedido ? buscarTipo(CATALOGO, pedido.tipoId) : null
  const pideHonorario = hacia === 'Presupuestado' && pedido?.honorario === null
  const [nota, setNota] = useState('')
  const [motivo, setMotivo] = useState('')
  const [honorario, setHonorario] = useState('')
  const [error, setError] = useState(null)
  useEffect(() => {
    setNota(''); setMotivo(''); setError(null)
    setHonorario(tipo ? String(rangoHonorario(tipo).sugerido) : '')
  }, [pedido?.id, hacia]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!pedido || !hacia) return null

  const confirmar = (e) => {
    e.preventDefault()
    const datos = { estadoNuevo: hacia, nota: nota.trim() }
    if (pideHonorario) datos.honorario = honorario === '' ? null : Number(honorario)
    if (hacia === 'Desistido') datos.motivo = motivo
    const r = ejecutar({ id: op.id, tipo: 'transicionarPedido', entidadId: pedido.id, datos })
    if (!r.ok) return setError(r.error)
    op.renovar()
    onHecho?.(r)
    onCerrar()
  }
  const rango = tipo ? rangoHonorario(tipo) : null
  return (
    <Modal abierto titulo={`Cambiar estado de ${pedido.id}`} onCerrar={onCerrar}>
      <form onSubmit={confirmar} className="space-y-4" noValidate>
        <div className="flex flex-wrap items-center gap-2 text-sm"><ChipEstado estado={pedido.estado} /> <span className="text-slate-500">→</span> <ChipEstado estado={hacia} /></div>
        {error && <Aviso tipo="error"><strong>No se aplicó el cambio.</strong> {error.mensaje}</Aviso>}
        {pideHonorario && (
          <Campo id="t-honorario" etiqueta="Honorario (obligatorio para presupuestar)" error={error?.campos?.honorario} ayuda={rango && `Entre ${pesos(rango.min)} y ${pesos(rango.max)}. Lista: ${pesos(rango.sugerido)}.`}>
            <input id="t-honorario" type="number" inputMode="numeric" step="1" min={rango?.min} max={rango?.max} value={honorario} onChange={(e) => setHonorario(e.target.value)} className={`campo ${error?.campos?.honorario ? 'campo-error' : ''}`} />
          </Campo>
        )}
        {hacia === 'Presupuestado' && !pideHonorario && <p className="text-sm text-slate-400">Se presupuesta con el honorario vigente: <strong className="text-white">{pesos(pedido.honorario)}</strong>. Para cambiarlo, proponé una corrección.</p>}
        {hacia === 'Desistido' && (
          <Campo id="t-motivo" etiqueta="Motivo del desistimiento (obligatorio)" error={error?.campos?.motivo}>
            <textarea id="t-motivo" rows={3} maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} className={`campo ${error?.campos?.motivo ? 'campo-error' : ''}`} placeholder="Ej.: el cliente resolvió no continuar" />
          </Campo>
        )}
        <Campo id="t-nota" etiqueta="Nota para el historial" ayuda="Opcional. Si la dejás vacía se registra una nota automática.">
          <textarea id="t-nota" rows={2} maxLength={300} value={nota} onChange={(e) => setNota(e.target.value)} className="campo" />
        </Campo>
        {(hacia === 'Cerrado' || hacia === 'Desistido') && <Aviso tipo="alerta">{hacia} es un estado final: después no se edita ni se reabre.</Aviso>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton type="submit" variante={hacia === 'Desistido' ? 'peligro' : 'primario'}>Confirmar: pasar a {hacia}</Boton>
        </div>
      </form>
    </Modal>
  )
}
