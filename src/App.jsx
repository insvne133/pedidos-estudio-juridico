import { PERFILES } from './domain/motor'
import { useApp } from './estado'
import Acceso from './pantallas/Acceso'
import Ajustes from './pantallas/Ajustes'
import Bitacora from './pantallas/Bitacora'
import ClienteFicha from './pantallas/ClienteFicha'
import ClienteForm from './pantallas/ClienteForm'
import Clientes from './pantallas/Clientes'
import PedidoDetalle from './pantallas/PedidoDetalle'
import PedidoForm from './pantallas/PedidoForm'
import Pie from './pantallas/Pie'
import Recuperacion from './pantallas/Recuperacion'
import Revisiones from './pantallas/Revisiones'
import Tablero from './pantallas/Tablero'
import { Aviso, Boton, cx, Icono, useRuta } from './ui'

const NAV = [
  { href: '#/', icono: 'tablero', texto: 'Tablero', activo: (r) => r === '/' || r.startsWith('/pedidos') },
  { href: '#/clientes', icono: 'clientes', texto: 'Clientes', activo: (r) => r.startsWith('/clientes') },
  { href: '#/revision', icono: 'revision', texto: 'Revisión', activo: (r) => r.startsWith('/revision') },
  { href: '#/bitacora', icono: 'bitacora', texto: 'Bitácora', activo: (r) => r.startsWith('/bitacora') },
  { href: '#/ajustes', icono: 'ajustes', texto: 'Ajustes', activo: (r) => r.startsWith('/ajustes') },
]

function Pantalla({ ruta }) {
  const partes = ruta.split('/').filter(Boolean)
  if (!partes.length) return <Tablero />
  const [seccion, id, accion] = partes
  if (seccion === 'pedidos') {
    if (id === 'nuevo') return <PedidoForm />
    if (id && accion === 'editar') return <PedidoForm id={id} />
    if (id) return <PedidoDetalle id={id} />
  }
  if (seccion === 'clientes') {
    if (!id) return <Clientes />
    if (id === 'nuevo') return <ClienteForm />
    if (accion === 'editar') return <ClienteForm id={id} />
    return <ClienteFicha id={id} />
  }
  if (seccion === 'revision') return <Revisiones />
  if (seccion === 'bitacora') return <Bitacora />
  if (seccion === 'ajustes') return <Ajustes />
  return <Tablero />
}

export default function App() {
  const ruta = useRuta()
  const { acceso, estado, errorCarga, perfil, setPerfil, salir, aviso, setAviso, hayCambiosExternos, marcarRevisado, falloPendiente } = useApp()

  if (!acceso) return (<><div className="fondo-futuro" /><Acceso /></>)
  if (errorCarga) return (<><div className="fondo-futuro" /><Recuperacion /></>)

  const pendientes = estado.entidades.propuestas.filter((p) => p.estado === 'pendiente').length
  return (
    <div className="flex min-h-dvh flex-col pb-20 md:pb-0">
      <div className="fondo-futuro" />
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-neon focus:px-3 focus:py-2 focus:text-noche">Ir al contenido</a>
      <header className="sticky top-0 z-40 border-b border-white/10 bg-noche/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-3 py-2.5 sm:px-5">
          <a href="#/" className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-neon/30 to-violeta/30 text-oro ring-1 ring-white/15"><Icono nombre="balanza" /></span>
            <span className="hidden min-w-0 leading-tight sm:block">
              <span className="block truncate font-titulo text-sm font-bold text-white">Pedidos del estudio</span>
              <span className="block text-[11px] uppercase tracking-[0.2em] text-neon/80">Paysandú · demo</span>
            </span>
          </a>
          <nav className="ml-4 hidden items-center gap-1 md:flex" aria-label="Secciones">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} aria-current={n.activo(ruta) ? 'page' : undefined} className={cx('relative inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm transition', n.activo(ruta) ? 'bg-white/10 text-white shadow-[inset_0_-2px_0_0_var(--color-neon)]' : 'text-slate-400 hover:bg-white/5 hover:text-white')}>
                <Icono nombre={n.icono} className="size-4" /> {n.texto}
                {n.icono === 'revision' && pendientes > 0 && <span className="rounded-full bg-oro px-1.5 text-[11px] font-bold text-noche">{pendientes}</span>}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <label htmlFor="perfil" className="sr-only">Perfil de demo</label>
            <select id="perfil" value={perfil} onChange={(e) => setPerfil(e.target.value)} className="campo !w-auto !py-1.5 text-sm" title="Perfil local de demo (no es un usuario real)">
              {Object.values(PERFILES).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
            <Boton variante="fantasma" icono="salir" onClick={salir} className="!px-2.5" aria-label="Salir del tablero"><span className="hidden lg:inline">Salir</span></Boton>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-7xl space-y-2 px-3 pt-3 sm:px-5">
        {aviso && <Aviso tipo={aviso.tipo} onCerrar={() => setAviso(null)}>{aviso.texto}</Aviso>}
        {falloPendiente && <Aviso tipo="alerta">Fallo de guardado activado: el próximo guardado va a fallar a propósito para probar la recuperación.</Aviso>}
        {hayCambiosExternos && (
          <Aviso tipo="alerta">
            Otra pestaña guardó cambios. Revisá los datos actualizados antes de seguir: lo que confirmes ahora se rechaza por revisión desactualizada.{' '}
            <button type="button" onClick={marcarRevisado} className="font-semibold underline">Ya revisé, continuar</button>
          </Aviso>
        )}
        {perfil === 'auditor' && <Aviso>Perfil Auditor: consulta bitácora, conciliación e historial; no cambia datos (el motor rechaza cualquier comando).</Aviso>}
      </div>

      <main id="contenido" className="mx-auto w-full max-w-7xl flex-1 px-3 py-4 sm:px-5">
        <div key={ruta} className="entrar"><Pantalla ruta={ruta} /></div>
      </main>
      <Pie />

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-white/10 bg-noche/90 backdrop-blur-xl md:hidden" aria-label="Secciones">
        {NAV.map((n) => (
          <a key={n.href} href={n.href} aria-current={n.activo(ruta) ? 'page' : undefined} className={cx('relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px]', n.activo(ruta) ? 'text-neon' : 'text-slate-400')}>
            <Icono nombre={n.icono} className="size-5" />
            {n.texto}
            {n.icono === 'revision' && pendientes > 0 && <span className="absolute right-[22%] top-1.5 rounded-full bg-oro px-1 text-[10px] font-bold text-noche">{pendientes}</span>}
          </a>
        ))}
      </nav>
    </div>
  )
}
