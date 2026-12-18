import { useState } from 'react'
import { AREAS, CLAVE_ESTADO, DIAS_AVISO, PREFIJO, TIPOS, ZONA } from '../config'
import { pesos } from '../domain/dinero'
import { NOMBRE_COMANDO, PERFILES, PERMISOS } from '../domain/motor'
import { TRANSICIONES } from '../domain/reglas'
import { useApp } from '../estado'
import { CREDITOS } from '../fotos'
import { Aviso, Boton, ChipEstado, Panel } from '../ui'

export default function Ajustes() {
  const { estado, perfil, restaurarDatosPrueba, simularFallo, cancelarFallo, falloPendiente } = useApp()
  const [confirmar, setConfirmar] = useState(false)
  const [msg, setMsg] = useState(null)
  const restaurar = () => {
    const r = restaurarDatosPrueba()
    setConfirmar(false)
    setMsg(r.ok ? { tipo: 'exito', texto: 'Datos de prueba restaurados con fechas calculadas desde hoy. Solo se reemplazó la clave propia de la app.' } : { tipo: 'error', texto: r.error.mensaje })
  }
  return (
    <div className="space-y-4">
      <section className="vidrio p-5">
        <p className="text-xs uppercase tracking-[0.25em] text-neon">Demo</p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Ajustes</h1>
      </section>
      {msg && <Aviso tipo={msg.tipo} onCerrar={() => setMsg(null)}>{msg.texto}</Aviso>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel titulo="Datos de prueba">
          <p className="text-sm text-slate-400">Vuelve a cargar los 10 clientes y 18 pedidos de ejemplo, con fechas calculadas desde hoy. Reemplaza solo <code className="text-neon">{CLAVE_ESTADO}</code>; no toca otras claves del navegador. Revisión actual: {estado.revision}.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {confirmar ? (
              <><Boton variante="peligro" onClick={restaurar} disabled={perfil === 'auditor'}>Sí, restaurar datos de prueba</Boton><Boton onClick={() => setConfirmar(false)}>Cancelar</Boton></>
            ) : <Boton variante="peligro" icono="archivo" onClick={() => setConfirmar(true)} disabled={perfil === 'auditor'}>Restaurar datos de prueba</Boton>}
          </div>
          {perfil === 'auditor' && <p className="mt-2 text-xs text-oro">El perfil Auditor no cambia datos.</p>}
        </Panel>
        <Panel titulo="Probar un guardado fallido">
          <p className="text-sm text-slate-400">Hace que el próximo guardado falle como si el navegador rechazara la escritura. Cargá un pedido a medio completar y guardalo: vas a ver el aviso, el formulario queda tal cual y al reintentar se guarda una sola operación.</p>
          <div className="mt-3">{falloPendiente ? <Boton onClick={cancelarFallo} icono="x">Cancelar el fallo simulado</Boton> : <Boton variante="primario" icono="rayo" onClick={simularFallo}>Hacer fallar el próximo guardado</Boton>}</div>
        </Panel>
        <Panel titulo="Perfiles de demo y permisos">
          <p className="mb-3 text-sm text-slate-400">Se elige arriba a la derecha. No son usuarios reales: el motor aplica estos permisos aunque se lo invoque sin pasar por los botones.</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wider text-slate-500"><tr><th className="py-1 pr-2">Acción</th>{Object.values(PERFILES).map((p) => <th key={p.id} className="px-2 py-1 text-center">{p.nombre}</th>)}</tr></thead>
              <tbody>
                {Object.entries(PERMISOS).map(([k, perfiles]) => (
                  <tr key={k} className="border-t border-white/5">
                    <td className="py-1.5 pr-2 text-slate-300">{NOMBRE_COMANDO[k][0].toUpperCase() + NOMBRE_COMANDO[k].slice(1)}</td>
                    {Object.keys(PERFILES).map((p) => <td key={p} className="px-2 text-center">{perfiles.includes(p) ? <span className="text-exito">●</span> : <span className="text-slate-600">—</span>}</td>)}
                  </tr>
                ))}
                <tr className="border-t border-white/5"><td className="py-1.5 pr-2 text-slate-300">Ver bitácora, conciliación y exportar</td>{Object.keys(PERFILES).map((p) => <td key={p} className="px-2 text-center text-exito">●</td>)}</tr>
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-slate-500">Además: quien crea una propuesta no puede decidirla.</p>
        </Panel>
        <Panel titulo="Tabla de transiciones">
          <ul className="space-y-2 text-sm">
            {Object.entries(TRANSICIONES).map(([desde, hacia]) => (
              <li key={desde} className="flex flex-wrap items-center gap-2"><ChipEstado estado={desde} /><span className="text-slate-500">→</span>{hacia.length ? hacia.map((h) => <ChipEstado key={h} estado={h} />) : <span className="text-xs text-slate-500">final, sin botones</span>}</li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-slate-500">Presupuestado exige honorario; Desistido exige motivo. Se cambia en <code>src/domain/reglas.ts</code>.</p>
        </Panel>
        <Panel titulo="Áreas, tipos de asunto y honorarios de lista" className="lg:col-span-2">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wider text-slate-500"><tr><th className="py-1">Área</th><th>Tipo de asunto</th><th className="text-right">Mínimo</th><th className="text-right">Lista</th><th className="text-right">Máximo (2× lista)</th></tr></thead>
              <tbody>{TIPOS.map((t) => <tr key={t.id} className="border-t border-white/5"><td className="py-1.5 text-slate-400">{AREAS.find((a) => a.id === t.areaId)?.nombre}</td><td className="text-white">{t.nombre}</td><td className="text-right">{pesos(t.honorarioMinimo)}</td><td className="text-right text-neon">{pesos(t.honorarioLista)}</td><td className="text-right">{pesos(t.honorarioLista * 2)}</td></tr>)}</tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-slate-500">Valores de ejemplo en pesos uruguayos. Se cambian en <code>src/config.ts</code>. Marca de vencimiento: pedidos abiertos que vencen entre hoy y {DIAS_AVISO} días (inclusive) o ya vencidos, según la fecha de {ZONA}.</p>
        </Panel>
        <Panel titulo="Almacenamiento y acceso">
          <ul className="list-inside list-disc space-y-1 text-sm text-slate-400">
            <li>Prefijo propio: <code className="text-neon">{PREFIJO}:</code> (estado, acceso, perfil y filtros).</li>
            <li>Instantánea versionada con <code>schemaVersion: 2</code>, revisión, entidades, eventos y comandos aplicados.</li>
            <li>La clave del tablero está en <code>src/config.ts</code> (CLAVE_TABLERO). No es autenticación real.</li>
          </ul>
        </Panel>
        <Panel titulo="Créditos de las fotos">
          {CREDITOS.length ? (
            <ul className="space-y-1 text-xs text-slate-400">{CREDITOS.map((c) => <li key={c.clave}><a className="text-neon hover:underline" href={c.fuente} target="_blank" rel="noreferrer">{c.titulo}</a> · {c.autor} · {c.licencia}</li>)}</ul>
          ) : <p className="text-sm text-slate-500">Sin fotos.</p>}
          <p className="mt-2 text-xs text-slate-500">Fotos ilustrativas de Wikimedia Commons; no muestran al estudio real.</p>
        </Panel>
      </div>
    </div>
  )
}
