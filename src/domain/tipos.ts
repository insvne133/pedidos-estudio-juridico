// Tipos del dominio. Ver docs/dominio.md para la especificación completa.

export type Estado = 'Consulta' | 'Abierto' | 'Presupuestado' | 'En curso' | 'Cerrado' | 'Desistido'
export type PerfilId = 'operacion' | 'revisor' | 'auditor'
export type TipoCliente = 'Persona' | 'Empresa'
/** Fecha de calendario AAAA-MM-DD. */
export type Fecha = string
/** Instante ISO 8601 en UTC. */
export type Instante = string
/** Pesos uruguayos enteros. */
export type Pesos = number

export interface Area { id: string; nombre: string }
export interface TipoAsunto { id: string; areaId: string; nombre: string; honorarioLista: Pesos; honorarioMinimo: Pesos }
export interface Catalogo { areas: Area[]; tipos: TipoAsunto[]; localidades: string[]; diasAviso: number; zona: string }

export interface Cliente {
  id: string
  nombre: string
  tipo: TipoCliente
  documento: string
  correo: string
  telefono: string
  localidad: string
  observaciones: string
  archivado: boolean
  version: number
  creadoEn: Instante
}

export interface PasoHistorial {
  estadoAnterior: Estado | null
  estadoNuevo: Estado
  instante: Instante
  nota: string
  actor: string
  comandoId: string | null
}

export interface Pedido {
  id: string
  clienteId: string
  areaId: string
  tipoId: string
  descripcion: string
  fechaIngreso: Fecha
  vencimiento: Fecha | null
  /** Honorario vigente (aplicado). */
  honorario: Pesos | null
  /** Honorario al momento del alta: saldo inicial de la conciliación. Nunca cambia. */
  honorarioOrigen: Pesos | null
  estado: Estado
  motivoDesistimiento: string | null
  version: number
  creadoEn: Instante
  historial: PasoHistorial[]
}

export type CampoCorregible = 'honorario' | 'vencimiento'
export type Cambios = Partial<{ honorario: Pesos; vencimiento: Fecha | null }>

export interface Propuesta {
  id: string
  pedidoId: string
  versionPartida: number
  anterior: Cambios
  cambios: Cambios
  motivo: string
  creador: string
  creadaEn: Instante
  estado: 'pendiente' | 'aceptada' | 'rechazada'
  decisor: string | null
  decididaEn: Instante | null
  justificacion: string | null
  ajusteId: string | null
}

export interface Ajuste {
  id: string
  pedidoId: string
  propuestaId: string
  antes: Cambios
  despues: Cambios
  deltaHonorario: Pesos
  motivo: string
  instante: Instante
}

export interface Entidades { clientes: Cliente[]; pedidos: Pedido[]; propuestas: Propuesta[]; ajustes: Ajuste[] }

export interface Evento {
  id: string
  comandoId: string
  revision: number
  instante: Instante
  actor: string
  tipo: string
  entidad: 'cliente' | 'pedido' | 'propuesta'
  entidadId: string
  estadoAnterior: string | null
  estadoNuevo: string | null
  efecto: string
  motivo: string | null
  /** Movimiento de honorario que aplica este evento (0 si no mueve nada). */
  importe: Pesos
  saldoInicial?: Pesos | null
  ajusteId?: string
}

export type TipoComando =
  | 'crearCliente' | 'editarCliente' | 'archivarCliente'
  | 'crearPedido' | 'editarPedido' | 'transicionarPedido'
  | 'proponerCorreccion' | 'decidirPropuesta'

export interface Actor { id: string; perfil: PerfilId }

export interface Comando {
  id: string
  tipo: TipoComando
  entidadId: string | null
  actor: Actor
  instante: Instante
  revisionEsperada: number
  datos: Record<string, any>
}

export interface ComandoAplicado extends Comando {
  revisionResultante: number
  resultado: Record<string, unknown>
}

export interface EstadoApp {
  schemaVersion: 2
  revision: number
  entidades: Entidades
  eventos: Evento[]
  comandos: ComandoAplicado[]
}

export interface ErrorDominio { codigo: string; mensaje: string; campos?: Record<string, string> | null }
export type Resultado =
  | { ok: true; estado: EstadoApp; resultado: Record<string, unknown>; eventos: Evento[]; repetido?: boolean }
  | { ok: false; error: ErrorDominio; estado?: EstadoApp }
