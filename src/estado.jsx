// Estado global de la interfaz. Todo cambio de dominio pasa por `ejecutar`, que arma el comando,
// lo valida en el motor y persiste UNA vez. Si el guardado falla, el estado y el borrador quedan intactos.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { CATALOGO, CLAVE_ACCESO, CLAVE_ESTADO, CLAVE_PERFIL, CLAVE_TABLERO } from './config'
import { leerCopia } from './domain/esquema'
import { hoyEn } from './domain/fechas'
import { armarComando } from './domain/motor'
import { adaptadorLocal, cargarEstado, ejecutarYGuardar, restaurarCopia } from './domain/persistencia'
import { crearSemilla } from './domain/semilla'

const Ctx = createContext(null)
export const nuevoId = () => (crypto.randomUUID ? crypto.randomUUID() : `op-${Date.now()}-${Math.random().toString(16).slice(2)}`)

const leer = (k) => {
  try { return localStorage.getItem(k) } catch { return null }
}
const escribir = (k, v) => {
  try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); return true } catch { return false }
}

export function ProveedorEstado({ children }) {
  const adaptador = useMemo(() => adaptadorLocal(), [])
  const [carga] = useState(() => cargarEstado(adaptador))
  const [estado, setEstado] = useState(carga.ok ? carga.estado : null)
  const [errorCarga, setErrorCarga] = useState(carga.ok ? null : carga)
  const [acceso, setAcceso] = useState(() => leer(CLAVE_ACCESO) === 'ok')
  const [perfil, setPerfilRaw] = useState(() => leer(CLAVE_PERFIL) || 'operacion')
  const [aviso, setAviso] = useState(() =>
    carga.ok && carga.sinGuardar ? { tipo: 'error', texto: 'No se pudo guardar en este navegador. Los datos se ven, pero se perderán al recargar.' }
      : carga.ok && carga.migrada ? { tipo: 'info', texto: 'Tus datos guardados se actualizaron al formato v2 conservando todos los ids.' } : null)
  const [falloPendiente, setFalloPendiente] = useState(false)
  const [revisionVista, setRevisionVista] = useState(estado?.revision ?? 0)
  const estadoRef = useRef(estado)
  estadoRef.current = estado
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 60000)
    return () => clearInterval(t)
  }, [])
  const hoy = hoyEn(ahora, CATALOGO.zona)

  // Otra pestaña guardó: traemos la versión nueva; los formularios abiertos quedan con su revisión vieja.
  useEffect(() => {
    const h = (e) => {
      if (e.key !== CLAVE_ESTADO || !e.newValue) return
      const r = leerCopia(e.newValue)
      if (r.ok) setEstado(r.estado)
    }
    window.addEventListener('storage', h)
    return () => window.removeEventListener('storage', h)
  }, [])

  const entrar = useCallback((clave) => {
    if (clave !== CLAVE_TABLERO) return false
    escribir(CLAVE_ACCESO, 'ok')
    setAcceso(true)
    return true
  }, [])
  const salir = useCallback(() => {
    escribir(CLAVE_ACCESO, null)
    setAcceso(false)
  }, [])

  const setPerfil = useCallback((p) => {
    setPerfilRaw(p)
    escribir(CLAVE_PERFIL, p)
  }, [])

  /** Ejecuta un comando con el perfil activo. Devuelve el resultado del motor (o el error de guardado). */
  const ejecutar = useCallback(
    (parcial) => {
      const cmd = armarComando({ revisionEsperada: revisionVista, ...parcial, perfil, instante: new Date().toISOString() })
      const r = ejecutarYGuardar(estadoRef.current, cmd, adaptador)
      setFalloPendiente(adaptador.falloPendiente)
      if (r.ok && !r.repetido) {
        estadoRef.current = r.estado
        setEstado(r.estado)
        setRevisionVista(r.estado.revision)
      }
      if (!r.ok && r.error.codigo === 'ERROR_GUARDADO') setAviso({ tipo: 'error', texto: r.error.mensaje })
      return r
    },
    [perfil, adaptador, revisionVista],
  )

  const marcarRevisado = useCallback(() => setRevisionVista(estadoRef.current?.revision ?? 0), [])

  const simularFallo = useCallback(() => {
    adaptador.simularFallo()
    setFalloPendiente(true)
  }, [adaptador])
  const cancelarFallo = useCallback(() => {
    adaptador.cancelarFallo()
    setFalloPendiente(false)
  }, [adaptador])

  const restaurar = useCallback(
    (texto) => {
      const r = restaurarCopia(texto, adaptador)
      setFalloPendiente(adaptador.falloPendiente)
      if (r.ok) {
        setEstado(r.estado)
        setRevisionVista(r.estado.revision)
        setErrorCarga(null)
      }
      return r
    },
    [adaptador],
  )
  const restaurarDatosPrueba = useCallback(() => restaurar(JSON.stringify(crearSemilla(new Date().toISOString()))), [restaurar])

  const valor = {
    estado, errorCarga, acceso, entrar, salir, perfil, setPerfil, ejecutar, aviso, setAviso, hoy,
    falloPendiente, simularFallo, cancelarFallo, restaurar, restaurarDatosPrueba,
    revisionVista, hayCambiosExternos: !!estado && estado.revision !== revisionVista, marcarRevisado,
  }
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}

export const useApp = () => useContext(Ctx)

/** Id de operación estable: se reutiliza hasta que el guardado sale bien, así un reintento no duplica efectos. */
export function useOperacion() {
  const [id, setId] = useState(nuevoId)
  const renovar = useCallback(() => setId(nuevoId()), [])
  return { id, renovar }
}
