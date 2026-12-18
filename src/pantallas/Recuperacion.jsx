// Se muestra si la copia guardada en el navegador es inválida. Nunca se resiembra sola.
import { useRef, useState } from 'react'
import { CLAVE_ESTADO } from '../config'
import { useApp } from '../estado'
import { Aviso, Boton, descargar } from '../ui'

export default function Recuperacion() {
  const { errorCarga, restaurar, restaurarDatosPrueba } = useApp()
  const archivo = useRef(null)
  const [msg, setMsg] = useState(null)
  const [confirmar, setConfirmar] = useState(false)
  const desdeArchivo = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    const r = restaurar(await f.text())
    if (!r.ok) setMsg(r.error.mensaje)
  }
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl place-items-center px-4">
      <div className="vidrio space-y-4 p-6">
        <h1 className="text-2xl font-bold">Los datos guardados no se pueden leer</h1>
        <Aviso tipo="error">{errorCarga.error.mensaje}</Aviso>
        <p className="text-sm text-slate-400">No se borró ni se reemplazó nada. Podés guardar la copia dañada para revisarla, restaurar una copia válida o volver a los datos de prueba.</p>
        {msg && <Aviso tipo="error">No se restauró: {msg}</Aviso>}
        <div className="flex flex-col gap-2">
          <Boton icono="descarga" onClick={() => descargar('copia-danada.json', errorCarga.raw ?? '', 'application/json')}>Descargar la copia dañada</Boton>
          <Boton icono="subir" onClick={() => archivo.current?.click()}>Restaurar desde un archivo…</Boton>
          <input ref={archivo} type="file" accept=".json,application/json" className="sr-only" onChange={desdeArchivo} tabIndex={-1} aria-label="Archivo de copia" />
          {confirmar
            ? <Boton variante="peligro" onClick={restaurarDatosPrueba}>Sí, reemplazar por los datos de prueba</Boton>
            : <Boton variante="peligro" onClick={() => setConfirmar(true)}>Restaurar datos de prueba…</Boton>}
        </div>
        <p className="text-xs text-slate-500">Solo se toca la clave <code>{CLAVE_ESTADO}</code>.</p>
      </div>
    </main>
  )
}
