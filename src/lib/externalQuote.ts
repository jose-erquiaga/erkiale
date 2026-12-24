import type { BudgetItem, QuoteSource, SectionId } from '../types';
import { DEFAULT_VAT, sectionLabel } from '../data/works';
import { clean, formatMoney, newId, round2, vatRateOf } from './budgetSections';

// Partidas de empresas externas (electricidad, fontanería). Lógica pura, sin React ni Firebase.

/** Margen por defecto en %: en electricidad ya viene en el precio del PDF. */
export const DEFAULT_MARGIN: Partial<Record<SectionId, number>> = { electricidad: 0, fontaneria: 10 };

/** Firestore no admite documentos de más de 1 MiB. */
export const MAX_STORED_BYTES = 1_000_000;
export const MAX_READ_BYTES = 10_000_000;
export const FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

export interface QuoteLine {
  id: string;
  sourceId?: string;
  text: string;
  /** null = texto con un importe, sin cantidad. */
  qty: number | null;
  /** Coste sin IVA: por unidad si hay cantidad; si no, el total. */
  cost: number | null;
  firebaseId?: string;
}

export interface QuoteDraft {
  section: SectionId;
  vatRate: number;
  margin: number;
  sources: QuoteSource[];
  lines: QuoteLine[];
}

export interface ReadQuote {
  provider: string;
  number: string;
  validUntil?: string;
  baseTotal?: number;
  pricesIncludeVat: boolean;
  lines: Omit<QuoteLine, 'id'>[];
}

// --- Lectura ---

const KEEP_UPPER = new Set(['LED', 'PVC', 'RJ', 'TV', 'UTP', 'FTP', 'IP', 'PIA', 'ICP', 'IGA', 'USB', 'HDMI', 'ACS', 'PPR', 'PEX', 'WC', 'CU']);

/** Pasa a texto normal lo que viene todo en mayúsculas, sin tocar siglas ni medidas (2P+TT, 12W, T.V.). */
export function sentenceCase(text: string): string {
  if (text !== text.toUpperCase() || !/[A-ZÁÉÍÓÚÑ]{4}/.test(text)) return text;
  const out = text.split(' ').map(word => {
    const bare = word.replace(/[^\p{L}\p{N}.+]/gu, '');
    const keep = KEEP_UPPER.has(bare.replace(/\.$/, '')) || /\d/.test(bare) || /^(\p{L}\.){2,}/u.test(bare);
    return keep ? word : word.toLowerCase();
  }).join(' ');
  return out.charAt(0).toUpperCase() + out.slice(1);
}

const toNumber = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const toText = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');

/** Limpia lo que devuelve la IA. Si cantidad × precio no da el importe, manda el importe impreso. */
export function normalizeQuote(raw: unknown): ReadQuote {
  const r = (raw ?? {}) as Record<string, unknown>;
  const lines = (Array.isArray(r.lines) ? r.lines : []).flatMap((l: any): ReadQuote['lines'] => {
    const text = sentenceCase(toText(l?.text));
    const amount = toNumber(l?.amount);
    const qty = toNumber(l?.qty);
    const unitPrice = toNumber(l?.unitPrice);
    if (!text) return [];
    if (qty !== undefined && qty > 0 && unitPrice !== undefined
      && (amount === undefined || Math.abs(round2(qty * unitPrice) - amount) < 0.011)) {
      return [{ text, qty, cost: unitPrice }];
    }
    return [{ text, qty: null, cost: amount ?? null }];
  });
  const validUntil = toText(r.validUntil);
  return {
    provider: toText(r.provider),
    number: toText(r.number),
    validUntil: /^\d{4}-\d{2}-\d{2}$/.test(validUntil) ? validUntil : undefined,
    baseTotal: toNumber(r.baseTotal),
    pricesIncludeVat: r.pricesIncludeVat === true,
    lines,
  };
}

// --- Cálculo ---

export const lineCost = (l: QuoteLine) => round2((l.qty ?? 1) * (l.cost ?? 0));

/** El margen se suma al precio de cada unidad, para que cantidad × precio cuadre en el documento. */
export function clientLine(l: QuoteLine, margin: number) {
  const price = round2((l.cost ?? 0) * (1 + margin / 100));
  return { price, total: round2((l.qty ?? 1) * price) };
}

export const quoteTotals = (d: QuoteDraft) => ({
  cost: round2(d.lines.reduce((a, l) => a + lineCost(l), 0)),
  total: round2(d.lines.reduce((a, l) => a + clientLine(l, d.margin).total, 0)),
});

export const sourceMatches = (source: QuoteSource, lines: QuoteLine[]) =>
  source.baseTotal !== undefined
  && Math.abs(round2(lines.filter(l => l.sourceId === source.id).reduce((a, l) => a + lineCost(l), 0)) - source.baseTotal) < 0.01;

/** Avisos de un documento: no impiden guardar. `today` en YYYY-MM-DD. */
export function sourceWarnings(source: QuoteSource, lines: QuoteLine[], today: string): string[] {
  const out: string[] = [];
  const sum = round2(lines.filter(l => l.sourceId === source.id).reduce((a, l) => a + lineCost(l), 0));
  if (source.baseTotal === undefined) out.push('No se ha encontrado el total sin IVA del documento. Comprueba los importes.');
  else if (!sourceMatches(source, lines)) {
    out.push(`Las partidas suman ${formatMoney(sum)} € y el documento pone ${formatMoney(source.baseTotal)} € sin IVA.`);
  }
  if (source.validUntil && source.validUntil < today) {
    out.push(`El presupuesto caducó el ${source.validUntil.split('-').reverse().join('/')}.`);
  }
  if (!source.stored) out.push('El original no se guardará en la obra porque pesa más de 1 MB.');
  return out;
}

export function quoteProblems(d: QuoteDraft): string[] {
  return d.lines.flatMap((l, i) => {
    const name = l.text.trim() ? `«${l.text.trim().slice(0, 40)}»` : `Línea ${i + 1}`;
    if (!l.text.trim()) return [`${name}: falta la descripción.`];
    if (l.qty !== null && l.qty <= 0) return [`${name}: la cantidad debe ser mayor que cero.`];
    if ((l.cost ?? 0) < 0) return [`${name}: es un descuento. Réstalo del precio de otra línea y quita esta.`];
    if ((l.cost ?? 0) === 0) return [`${name}: falta el precio.`];
    return [];
  });
}

// --- Guardar y reabrir ---

/** El concepto admite 300 caracteres; lo que sobre va a la descripción, cortando en una pausa. */
export function splitText(text: string): { concept: string; description?: string } {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= 300) return { concept: t };
  const head = t.slice(0, 280);
  const cut = Math.max(head.lastIndexOf('. '), head.lastIndexOf(', '), head.lastIndexOf('; '));
  const at = cut > 60 ? cut + 1 : Math.max(head.lastIndexOf(' '), 1);
  return { concept: t.slice(0, at).trim(), description: t.slice(at).trim() };
}

export function buildQuoteDraft(section: SectionId, items: BudgetItem[]): QuoteDraft {
  const own = items.filter(i => i.section === section).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const sources = new Map(own.filter(i => i.source).map(i => [i.source!.id, i.source!]));
  return {
    section,
    vatRate: own.length > 0 ? vatRateOf(own[0]) : DEFAULT_VAT,
    margin: own[0]?.margin ?? DEFAULT_MARGIN[section] ?? 0,
    sources: [...sources.values()],
    lines: own.map(i => ({
      id: i.workId ?? newId(),
      sourceId: i.source?.id,
      text: [i.concept, i.description].filter(Boolean).join(' '),
      qty: i.pricing === 'quote' ? i.qty : null,
      cost: i.cost ?? i.total,
      firebaseId: i.firebaseId,
    })),
  };
}

export function quoteToItems(d: QuoteDraft): BudgetItem[] {
  const now = Date.now();
  return d.lines.map((l, i) => {
    const { price, total } = clientLine(l, d.margin);
    const source = d.sources.find(s => s.id === l.sourceId);
    return clean<BudgetItem>({
      id: now + i, firebaseId: l.firebaseId, ...splitText(l.text),
      qty: l.qty ?? 1, unit: 'ud', price, total,
      tipo: 'tareas', section: d.section, guildName: sectionLabel(d.section), workId: l.id, order: i + 1,
      vatRate: d.vatRate, pricing: l.qty !== null ? 'quote' : 'total',
      cost: l.cost ?? 0, margin: d.margin, source: source && clean({ ...source }),
    });
  });
}
