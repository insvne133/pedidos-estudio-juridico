import { useState } from 'react'
import { useApp } from '../estado'
import { urlFoto } from '../fotos'
import { Boton, Icono } from '../ui'

export default function Acceso() {
  const { entrar } = useApp()
  const [clave, setClave] = useState('')
  const [error, setError] = useState(null)
  const foto = urlFoto('portada')
  const enviar = (e) => {
    e.preventDefault()
    if (!entrar(clave)) setError('Clave incorrecta. La clave de demo figura en el README (y en src/config.ts).')
  }
  return (
    <main className="relative isolate grid min-h-dvh place-items-center overflow-hidden px-4 py-10">
      {foto && <img src={foto} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-60" />}
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-noche/30 via-noche/60 to-noche" />
      <form onSubmit={enviar} className="vidrio escaneo entrar w-full max-w-md p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-neon/30 to-violeta/30 text-oro ring-1 ring-white/15"><Icono nombre="balanza" className="size-6" /></div>
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-neon">Estudio jurídico · Paysandú</p>
            <h1 className="text-2xl font-bold">Pedidos <span className="texto-neon">en orden</span></h1>
          </div>
        </div>
        <p className="mb-5 text-sm text-slate-400">Clientes, pedidos por área del derecho, estados y vencimientos en un solo tablero.</p>
        <label htmlFor="clave" className="etiqueta">Clave del tablero</label>
        <div className="relative">
          <Icono nombre="candado" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
          <input id="clave" type="password" autoComplete="off" value={clave} onChange={(e) => { setClave(e.target.value); setError(null) }} className={`campo pl-9 ${error ? 'campo-error' : ''}`} aria-invalid={!!error} aria-describedby="clave-nota" />
        </div>
        {error && <p className="mt-2 text-sm text-rose-300" role="alert">{error}</p>}
        <Boton type="submit" variante="primario" icono="flecha" className="mt-5 w-full">Entrar al tablero</Boton>
        <div id="clave-nota" className="mt-5 space-y-2 rounded-xl border border-oro/25 bg-oro/5 p-3 text-xs text-amber-100/90">
          <p><strong>Demo, no es autenticación real.</strong> La clave está escrita en el código del navegador y solo evita entrar por accidente. Clave de demo: <code className="rounded bg-black/40 px-1.5 py-0.5 text-oro">paysandu2026</code></p>
          <p>Todos los datos son de ejemplo. La app registra pedidos; no da asesoramiento jurídico.</p>
        </div>
      </form>
    </main>
  )
}
