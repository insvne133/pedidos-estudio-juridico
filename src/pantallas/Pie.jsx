// Pie de la demo: exportar copia JSON y restaurar una copia validándola ANTES de confirmar.
// Sin pantalla adicional: todo pasa acá mismo.
import { useRef, useState } from 'react'
import { CLAVE_ESTADO } from '../config'
import { leerCopia, resumenCopia } from '../domain/esquema'
import { useApp } from '../estado'
import { Aviso, Boton, descargar } from '../ui'

export default function Pie() {
  const { estado, restaurar, perfil } = useApp()
  const archivo = useRef(null)
  const [copia, setCopia] = useState(null) // { nombre, texto, resultado }
  const [msg, setMsg] = useState(null)

  const exportar = () => {
    descargar(`copia-estudio-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`, JSON.stringify(estado, null, 2), 'application/json')
    setMsg({ tipo: 'exito', texto: `Copia exportada (revisión ${estado.revision}).` })
  }
  const elegir = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    const texto = await f.text()
    setMsg(null)
    setCopia({ nombre: f.name, texto, resultado: leerCopia(texto) })
  }
  const confirmar = () => {
    const r = restaurar(copia.texto)
    setCopia(null)
    setMsg(r.ok ? { tipo: 'exito', texto: `Copia restaurada${r.migrada ? ' (migrada de v1 a v2)' : ''}. Revisión ${r.estado.revision}.` } : { tipo: 'error', texto: `No se restauró nada: ${r.error.mensaje}` })
  }
  const res = copia?.resultado
  return (
    <footer className="mt-8 border-t border-white/10 bg-noche/60 backdrop-blur-xl">
      <div className="mx-auto max-w-7xl space-y-3 px-3 py-5 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-2 text-xs font-semibold uppercase tracking-[0.15em] text-slate-400">Copia de seguridad</span>
          <Boton icono="descarga" onClick={exportar} className="!min-h-9">Exportar copia JSON</Boton>
          <Boton icono="subir" onClick={() => archivo.current?.click()} disabled={perfil === 'auditor'} className="!min-h-9" title={perfil === 'auditor' ? 'El perfil Auditor no cambia datos' : undefined}>Restaurar desde copia…</Boton>
          <input ref={archivo} type="file" accept="application/json,.json" onChange={elegir} className="sr-only" aria-label="Elegir archivo de copia" tabIndex={-1} />
        </div>
        {copia && (
          <div className="vidrio p-3 text-sm" role="region" aria-label="Validación de la copia">
            <p className="mb-2 text-slate-300">Archivo: <strong className="text-white">{copia.nombre}</strong></p>
            {res.ok ? (
              <>
                <Aviso tipo="exito">Copia válida{res.migrada ? ' en formato v1: se migrará a v2 conservando los ids' : ''}. Contiene {Object.entries(resumenCopia(res.estado)).map(([k, v]) => `${v} ${k}`).join(', ')}.</Aviso>
                <p className="my-2 text-xs text-slate-400">Restaurar reemplaza solo la clave <code>{CLAVE_ESTADO}</code> de este navegador. Los datos actuales (revisión {estado.revision}) se pierden si no los exportaste.</p>
                <div className="flex flex-wrap gap-2"><Boton variante="primario" onClick={confirmar}>Confirmar restauración</Boton><Boton onClick={() => setCopia(null)}>Cancelar</Boton></div>
              </>
            ) : (
              <>
                <Aviso tipo="error"><strong>Copia rechazada, no se restaura nada.</strong> {res.error.mensaje}</Aviso>
                <Boton className="mt-2" onClick={() => setCopia(null)}>Cerrar</Boton>
              </>
            )}
          </div>
        )}
        {msg && <Aviso tipo={msg.tipo} onCerrar={() => setMsg(null)}>{msg.texto}</Aviso>}
        <p className="text-xs leading-relaxed text-slate-500">
          Demo con datos de ejemplo guardados solo en este navegador (localStorage). La clave de acceso no es autenticación real y los perfiles son locales.
          La app registra pedidos y vencimientos: <strong className="text-slate-400">no da asesoramiento jurídico</strong> ni genera recomendaciones automáticas.
        </p>
      </div>
    </footer>
  )
}
