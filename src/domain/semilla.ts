// Datos sintéticos que se cargan la primera vez (y con «Restaurar datos de prueba»).
// Las fechas se calculan desde `ahora`, así la demo siempre tiene vencimientos cercanos.
// Para reemplazarlos: editá CLIENTES y PEDIDOS (o pasá otra semilla a crearSemilla). Ver README.
import { CATALOGO } from '../config'
import { hoyEn, sumarDias } from './fechas'
import type { Catalogo, Cliente, Estado, EstadoApp, PasoHistorial, Pedido } from './tipos'

type ClienteSemilla = Omit<Cliente, 'id' | 'archivado' | 'version' | 'creadoEn'>

/** 10 clientes de ejemplo: 8 personas y 2 empresas. Documentos y correos inventados (example.com). */
export const CLIENTES: ClienteSemilla[] = [
  { nombre: 'María Fernanda Suárez', tipo: 'Persona', documento: '4.512.338-1', correo: 'maria.suarez@example.com', telefono: '099 111 201', localidad: 'Paysandú', observaciones: 'Prefiere que la llamen después de las 17 h.' },
  { nombre: 'Jorge Luis Pereira', tipo: 'Persona', documento: '3.874.902-6', correo: 'jorge.pereira@example.com', telefono: '098 222 302', localidad: 'Guichón', observaciones: '' },
  { nombre: 'Ana Laura Cabrera', tipo: 'Persona', documento: '5.106.447-3', correo: 'ana.cabrera@example.com', telefono: '091 333 403', localidad: 'Paysandú', observaciones: '' },
  { nombre: 'Diego Martínez Silva', tipo: 'Persona', documento: '2.993.115-8', correo: 'diego.martinez@example.com', telefono: '099 444 504', localidad: 'Quebracho', observaciones: 'Viene a la oficina los jueves.' },
  { nombre: 'Rosa Inés Ferreira', tipo: 'Persona', documento: '1.785.620-4', correo: 'rosa.ferreira@example.com', telefono: '4722 5605', localidad: 'Paysandú', observaciones: '' },
  { nombre: 'Carlos Alberto Méndez', tipo: 'Persona', documento: '3.341.778-2', correo: 'carlos.mendez@example.com', telefono: '097 666 706', localidad: 'Tambores', observaciones: '' },
  { nombre: 'Silvia Noemí Acosta', tipo: 'Persona', documento: '4.068.253-9', correo: 'silvia.acosta@example.com', telefono: '098 777 807', localidad: 'Paysandú', observaciones: '' },
  { nombre: 'Federico Da Rosa', tipo: 'Persona', documento: '5.420.019-5', correo: 'federico.darosa@example.com', telefono: '091 888 908', localidad: 'Nuevo Paysandú', observaciones: '' },
  { nombre: 'Agropecuaria El Queguay S.A.S.', tipo: 'Empresa', documento: '21 0456789 0011', correo: 'administracion@queguay.example.com', telefono: '4742 2010', localidad: 'Guichón', observaciones: 'Contacto: gerencia administrativa.' },
  { nombre: 'Distribuidora Litoral Norte S.R.L.', tipo: 'Empresa', documento: '21 0789123 0018', correo: 'contacto@litoralnorte.example.com', telefono: '4722 9090', localidad: 'Paysandú', observaciones: '' },
]

interface PedidoSemilla {
  cliente: number // índice en CLIENTES (1 a 10)
  tipoId: string
  estado: Estado
  ingreso: number // días desde hoy (0 = hoy, negativo = pasado)
  vence: number | null // días desde hoy
  honorario: number | null
  desisteDesde?: Estado
  descripcion: string
}

/**
 * 18 pedidos repartidos en los seis estados (3 Consulta, 3 Abierto, 3 Presupuestado, 5 En curso,
 * 2 Cerrado, 2 Desistido). Vencimientos: PED-0001 (+2) y PED-0004 (+1) en los próximos 3 días,
 * PED-0006 ya vencido (−2). PED-0003 y PED-0008 tienen vencimiento pasado pero son finales: nunca se marcan.
 * La clienta 1 tiene tres pedidos.
 */
export const PEDIDOS: PedidoSemilla[] = [
  { cliente: 1, tipoId: 'divorcio', estado: 'En curso', ingreso: -40, vence: 2, honorario: 38000, descripcion: 'Divorcio de común acuerdo con acuerdo sobre tenencia y visitas de dos hijos menores.' },
  { cliente: 1, tipoId: 'testamento', estado: 'Abierto', ingreso: -3, vence: null, honorario: null, descripcion: 'Consulta para redactar testamento abierto ante escribano con dos herederos.' },
  { cliente: 1, tipoId: 'compraventa', estado: 'Cerrado', ingreso: -120, vence: -30, honorario: 45000, descripcion: 'Compraventa de casa en barrio Norte, estudio de títulos y escritura firmada.' },
  { cliente: 2, tipoId: 'despido', estado: 'Presupuestado', ingreso: -15, vence: 1, honorario: 30000, descripcion: 'Reclamo por despido sin preaviso tras ocho años en un frigorífico de la zona.' },
  { cliente: 3, tipoId: 'pension', estado: 'Presupuestado', ingreso: -10, vence: 12, honorario: 25000, descripcion: 'Fijación de pensión alimenticia para una hija de seis años.' },
  { cliente: 4, tipoId: 'sucesion', estado: 'En curso', ingreso: -60, vence: -2, honorario: 52000, descripcion: 'Sucesión intestada del padre: campo de 40 hectáreas y vivienda en Quebracho.' },
  { cliente: 5, tipoId: 'arrendamiento', estado: 'Consulta', ingreso: -1, vence: null, honorario: 12000, descripcion: 'Contrato de arrendamiento de local comercial sobre avenida España por dos años.' },
  { cliente: 6, tipoId: 'conciliacion', estado: 'Desistido', ingreso: -25, vence: -5, honorario: 14000, desisteDesde: 'Presupuestado', descripcion: 'Citación a audiencia de conciliación por diferencias salariales.' },
  { cliente: 7, tipoId: 'testamento', estado: 'Abierto', ingreso: -8, vence: 20, honorario: 15000, descripcion: 'Testamento con legado de un inmueble a una sobrina y el resto a partes iguales.' },
  { cliente: 8, tipoId: 'cobro', estado: 'Consulta', ingreso: -2, vence: 10, honorario: null, descripcion: 'Cobro de cheques diferidos rechazados por falta de fondos de un cliente.' },
  { cliente: 9, tipoId: 'sociedad', estado: 'En curso', ingreso: -18, vence: 9, honorario: 28000, descripcion: 'Constitución de una sociedad por acciones simplificada para la actividad agrícola.' },
  { cliente: 10, tipoId: 'cobro', estado: 'En curso', ingreso: -35, vence: 15, honorario: 18000, descripcion: 'Cobro de facturas impagas a un comercio de Salto por mercadería entregada.' },
  { cliente: 2, tipoId: 'conciliacion', estado: 'Cerrado', ingreso: -90, vence: -60, honorario: 14000, descripcion: 'Audiencia de conciliación por horas extra con acuerdo homologado.' },
  { cliente: 3, tipoId: 'divorcio', estado: 'Presupuestado', ingreso: -22, vence: null, honorario: 40000, descripcion: 'Divorcio de común acuerdo con partición de un apartamento en el centro.' },
  { cliente: 5, tipoId: 'sucesion', estado: 'En curso', ingreso: -75, vence: 30, honorario: 60000, descripcion: 'Sucesión de ambos padres con tres herederos y dos padrones urbanos.' },
  { cliente: 6, tipoId: 'compraventa', estado: 'Abierto', ingreso: -12, vence: 6, honorario: 47000, descripcion: 'Compra de un terreno en Nuevo Paysandú con financiación bancaria.' },
  { cliente: 4, tipoId: 'arrendamiento', estado: 'Desistido', ingreso: -30, vence: null, honorario: null, desisteDesde: 'Consulta', descripcion: 'Consulta por arrendamiento rural de un potrero para pastoreo.' },
  { cliente: 7, tipoId: 'despido', estado: 'Consulta', ingreso: 0, vence: 25, honorario: 30000, descripcion: 'Consulta por despido luego de una licencia médica prolongada.' },
]

const ACTOR_SEMILLA = 'op-valentina'
const LINEA: Estado[] = ['Consulta', 'Abierto', 'Presupuestado', 'En curso', 'Cerrado']
const pad = (n: number) => String(n).padStart(4, '0')

function camino(p: PedidoSemilla): Estado[] {
  if (p.estado === 'Desistido') return [...LINEA.slice(0, LINEA.indexOf(p.desisteDesde ?? 'Consulta') + 1), 'Desistido']
  return LINEA.slice(0, LINEA.indexOf(p.estado) + 1)
}

/** Instante a las 10:00 de Montevideo (13:00 UTC) de una fecha, sin pasar de `ahora`. */
function instanteDe(fecha: string, ahora: string, minutosAntes: number): string {
  const t = Date.parse(`${fecha}T13:00:00Z`)
  const tope = Date.parse(ahora) - minutosAntes * 60000
  return new Date(Math.min(t, tope)).toISOString()
}

export function crearSemilla(ahora: string = new Date().toISOString(), cat: Catalogo = CATALOGO): EstadoApp {
  const hoy = hoyEn(ahora, cat.zona)
  const clientes: Cliente[] = CLIENTES.map((c, i) => ({ id: `CLI-${pad(i + 1)}`, ...c, archivado: false, version: 1, creadoEn: instanteDe(sumarDias(hoy, -150 + i), ahora, 500) }))
  const pedidos: Pedido[] = PEDIDOS.map((p, i) => {
    const tipo = cat.tipos.find((t) => t.id === p.tipoId)
    if (!tipo) throw new Error(`Semilla: tipo ${p.tipoId} inexistente en el catálogo`)
    const fechaIngreso = sumarDias(hoy, p.ingreso)
    const pasos = camino(p)
    const tramo = Math.max(0, -p.ingreso)
    const historial: PasoHistorial[] = pasos.map((estado, k) => ({
      estadoAnterior: k === 0 ? null : pasos[k - 1],
      estadoNuevo: estado,
      instante: instanteDe(sumarDias(fechaIngreso, Math.round((k * tramo) / Math.max(pasos.length, 2))), ahora, (pasos.length - k) * 5),
      nota: k === 0 ? 'Primera consulta registrada (dato de ejemplo).' : estado === 'Desistido' ? 'Motivo: el cliente decidió no continuar (dato de ejemplo).' : `Pasa a ${estado} (dato de ejemplo).`,
      actor: ACTOR_SEMILLA,
      comandoId: null,
    }))
    return {
      id: `PED-${pad(i + 1)}`, clienteId: `CLI-${pad(p.cliente)}`, areaId: tipo.areaId, tipoId: tipo.id, descripcion: p.descripcion,
      fechaIngreso, vencimiento: p.vence === null ? null : sumarDias(hoy, p.vence), honorario: p.honorario, honorarioOrigen: p.honorario,
      estado: p.estado, motivoDesistimiento: p.estado === 'Desistido' ? 'El cliente decidió no continuar (dato de ejemplo).' : null,
      version: 1, creadoEn: historial[0].instante, historial,
    }
  })
  return { schemaVersion: 2, revision: 1, entidades: { clientes, pedidos, propuestas: [], ajustes: [] }, eventos: [], comandos: [] }
}

