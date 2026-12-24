export interface Project {
  id: number;
  firebaseId?: string;
  name: string;
  /** Client this project is assigned to. Absent for legacy projects created before the Clients collection existed. */
  clientId?: string;
  // Denormalized from Client at assignment time so historical projects survive edits/deletion of the client record.
  clientName: string;
  clientCIF: string;
  clientAddress: string;
  clientEmail: string;
  clientPhone: string;
  status: 'En curso' | 'Pendiente' | 'Finalizado';
  category: string;
  color?: string;
  ownerId?: string;
  /** Estancias de la obra con sus medidas; rellenan solas las líneas de los trabajos. */
  rooms?: ProjectRoom[];
}

export interface ProjectRoom {
  id: string;
  name: string;
  /** Superficie de suelo, en m². */
  floor?: number;
  /** Perímetro, en metros. */
  perimeter?: number;
  /** Altura, en metros. */
  height?: number;
}

export interface Client {
  id: number;
  firebaseId?: string;
  name: string;
  cif: string;
  address: string;
  email: string;
  phone: string;
  ownerId?: string;
}

export interface CompanyInfo {
  name: string;
  cif: string;
  address: string;
  city: string;
  phone: string;
  email: string;
}

export type CalendarEventType = 'planning' | 'meeting';

export const ERKIALE_PROJECT_ID = 'erkiale';

export interface CalendarEvent {
  id: number;
  firebaseId?: string;
  /** Real project firebaseId, or ERKIALE_PROJECT_ID for company-wide events not tied to a project. */
  projectId: string;
  type: CalendarEventType;
  task: string;
  worker: string;
  status: 'pendiente' | 'urgente';
  /** Range start (type 'planning') or the single day (type 'meeting'). */
  startDate: string;
  /** Range end — only for type 'planning'. */
  endDate?: string;
  /** Only for type 'meeting'. */
  startTime?: string;
  endTime?: string;
}

export type SectionId = 'albanileria' | 'pintura' | 'carpinteria' | 'electricidad' | 'fontaneria';

/** Qué medida de la estancia usa un trabajo al marcarla. */
export type MeasureKind = 'floor' | 'walls' | 'perimeter' | 'units';

/** Una estancia dentro de un trabajo: con medidas o con un precio total cerrado. */
export interface WorkLine {
  id: string;
  room: string;
  mode: 'measures' | 'total';
  /** Negativo para restar superficie. */
  uds?: number;
  length?: number;
  width?: number;
  height?: number;
  /** Solo con mode 'total'. */
  amount?: number;
}

export interface BudgetItem {
  id: number;
  firebaseId?: string;
  concept: string;
  description?: string;
  qty: number;
  unit: string;
  price: number;
  total: number;
  /** Tareas/Material classification, inherited from the catalog item this was copied from. */
  tipo?: 'tareas' | 'material';
  /** Guild/Room this item's catalog entry belonged to, denormalized so they survive the guild/room being renamed/deleted later. */
  guildId?: string;
  guildName?: string;
  roomId?: string;
  roomName?: string;
  subcategoryId?: string;
  subcategoryName?: string;

  // --- Partidas por apartado (sin `section` = partida antigua del catálogo) ---
  section?: SectionId;
  group?: string;
  workId?: string;
  order?: number;
  /** IVA en %. Ausente = 21. */
  vatRate?: number;
  /** 'lines' por estancias, 'total' precio cerrado, 'section' precio único del apartado, 'quote' cantidad × precio de una empresa externa. */
  pricing?: 'lines' | 'total' | 'section' | 'quote';
  measure?: MeasureKind;
  general?: boolean;
  /** Unidad y precio del trabajo, aunque el total sea cerrado y `unit`/`price` no los reflejen. */
  workUnit?: string;
  workPrice?: number;
  lines?: WorkLine[];
  /** Trabajos incluidos en un precio único de apartado. */
  includes?: { workId: string; concept: string }[];
  // --- Empresas externas (electricidad, fontanería). Uso interno: no sale en el documento del cliente. ---
  /** Lo que cobra la empresa externa, sin IVA: por unidad con 'quote', en total con 'total'. */
  cost?: number;
  /** Margen en %. */
  margin?: number;
  source?: QuoteSource;
}

/** Documento de una empresa externa del que salen las partidas. */
export interface QuoteSource {
  id: string;
  fileName: string;
  provider?: string;
  number?: string;
  /** YYYY-MM-DD */
  validUntil?: string;
  /** Total sin IVA impreso en el documento, para comprobar la lectura. */
  baseTotal?: number;
  /** El original está guardado en source_pdfs. */
  stored?: boolean;
}

export interface QuoteFile {
  id: string;
  section: SectionId;
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
}

export type ExpensePaymentMethod = 'efectivo' | 'tarjeta' | 'transferencia' | 'a_cuenta';

export interface ExpenseItem {
  id: number;
  firebaseId?: string;
  concept: string;
  date: string;
  provider: string;
  tipo: 'material' | 'trabajo';
  /** Present when tipo === 'material': base imponible. */
  base?: number;
  /** Present when tipo === 'material': cuota de IVA. */
  iva?: number;
  /** Present when tipo === 'trabajo': importe directo, sin desglose de IVA. */
  amount?: number;
  total: number;
  paymentMethod: ExpensePaymentMethod;
  attachmentUrl?: string;
}
