import { useState } from 'react'
import { AREAS, CATALOGO, DIAS_AVISO } from '../config'
import { pesos } from '../domain/dinero'
import { formatoFecha } from '../domain/fechas'
import { puede } from '../domain/motor'
import { buscarTipo, esAbierto } from '../domain/reglas'
import { useApp, useOperacion } from '../estado'
import { Aviso, Boton, ChipEstado, Enlace, Icono, MarcaVencimiento, Modal, Panel, Vacio, Volver } from '../ui'

export default function ClienteFicha({ id }) {
  const { estado, hoy, perfil, ejecutar } = useApp()
  const c = estado.entidades.clientes.find((x) => x.id === id)
  const op = useOperacion()
  const [confirmar, setConfirmar] = useState(false)
  const [res, setRes] = useState(null)
  if (!c) return <Vacio titulo="Ese cliente no existe"><Enlace href="#/clientes">Volver a clientes</Enlace></Vacio>
  const suyos = estado.entidades.pedidos.filter((p) => p.clienteId === c.id)
  const abiertos = suyos.filter((p) => esAbierto(p.estado))
  const archivar = () => {
    const r = ejecutar({ id: op.id, tipo: 'archivarCliente', entidadId: c.id })
    setConfirmar(false)
    if (!r.ok) return setRes({ tipo: 'error', texto: r.error.mensaje })
    op.renovar()
    setRes({ tipo: 'exito', texto: 'Cliente archivado. Sus pedidos e historial se conservan.' })
  }
  return (
    <div className="space-y-4">
      <Volver href="#/clientes">Clientes</Volver>
      <section className="vidrio escaneo p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-neon/25 to-violeta/25 text-white ring-1 ring-white/10"><Icono nombre={c.tipo === 'Empresa' ? 'empresa' : 'persona'} className="size-7" /></span>
            <div className="min-w-0">
              <p className="font-mono text-xs text-neon">{c.id}</p>
              <h1 className="text-2xl font-bold">{c.nombre}</h1>
              <p className="text-sm text-slate-400">{c.tipo} · Doc. {c.documento}{c.archivado && <span className="ml-2 text-oro">Archivado</span>}</p>
            </div>
          </div>
          {!c.archivado && (
            <div className="flex flex-wrap gap-2">
              {puede(perfil, 'crearPedido') && <Enlace href={`#/pedidos/nuevo?cliente=${c.id}`} variante="primario" icono="mas">Nuevo pedido</Enlace>}
              {puede(perfil, 'editarCliente') && <Enlace href={`#/clientes/${c.id}/editar`} icono="lapiz">Editar</Enlace>}
              {puede(perfil, 'archivarCliente') && <Boton variante="peligro" icono="archivo" onClick={() => setConfirmar(true)}>Archivar</Boton>}
            </div>
          )}
        </div>
        {res && <div className="mt-4"><Aviso tipo={res.tipo} onCerrar={() => setRes(null)}>{res.texto}</Aviso></div>}
        <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-3">
          <div><dt className="text-xs uppercase tracking-wider text-slate-500">Correo</dt><dd>{c.correo ? <a className="text-neon hover:underline" href={`mailto:${c.correo}`}>{c.correo}</a> : '—'}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-slate-500">Teléfono</dt><dd>{c.telefono || '—'}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-slate-500">Localidad</dt><dd>{c.localidad}</dd></div>
          {c.observaciones && <div className="sm:col-span-3"><dt className="text-xs uppercase tracking-wider text-slate-500">Observaciones</dt><dd className="text-slate-300">{c.observaciones}</dd></div>}
        </dl>
      </section>
      <Panel titulo={`Pedidos (${suyos.length})`} accion={abiertos.length > 0 && <span className="text-xs text-slate-400">{abiertos.length} abierto{abiertos.length === 1 ? '' : 's'}</span>}>
        {suyos.length === 0 ? <Vacio titulo="Sin pedidos" texto="Este cliente todavía no tiene pedidos registrados." /> : (
          <ul className="space-y-2">
            {suyos.map((p) => (
              <li key={p.id}>
                <a href={`#/pedidos/${p.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-white/10 bg-noche/40 p-3 transition hover:border-neon/40">
                  <span className="font-mono text-sm text-neon">{p.id}</span>
                  <span className="min-w-0 flex-1 text-sm"><span className="block text-white">{buscarTipo(CATALOGO, p.tipoId)?.nombre}</span><span className="text-xs text-slate-400">{AREAS.find((a) => a.id === p.areaId)?.nombre} · ingreso {formatoFecha(p.fechaIngreso)} · {p.honorario === null ? 'sin honorario' : pesos(p.honorario)}</span></span>
                  <MarcaVencimiento pedido={p} hoy={hoy} dias={DIAS_AVISO} />
                  <ChipEstado estado={p.estado} />
                </a>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Modal abierto={confirmar} titulo={`¿Archivar a ${c.nombre}?`} onCerrar={() => setConfirmar(false)}>
        {abiertos.length > 0
          ? <Aviso tipo="alerta">Tiene {abiertos.length} pedido{abiertos.length === 1 ? '' : 's'} sin cerrar ni desistir ({abiertos.map((p) => p.id).join(', ')}). El motor va a bloquear el archivo.</Aviso>
          : <p className="text-sm text-slate-300">Sale de las listas y del selector de clientes. Sus pedidos y el historial se conservan; no se borra nada.</p>}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Boton onClick={() => setConfirmar(false)}>Cancelar</Boton>
          <Boton variante="peligro" onClick={archivar}>Archivar</Boton>
        </div>
      </Modal>
    </div>
  )
}
