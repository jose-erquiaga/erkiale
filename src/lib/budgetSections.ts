import type { BudgetItem, MeasureKind, ProjectRoom, SectionId, WorkLine } from '../types';
import { DEFAULT_VAT, SECTIONS, sectionLabel, type Work } from '../data/works';

// Lógica pura de los apartados del presupuesto (sin React ni Firebase).

export const round2 = (n: number) => {
  const r = Math.round((Math.abs(n) + 1e-9) * 100) / 100;
  return n < 0 && r !== 0 ? -r : r;
};

export const formatMoney = (n: number) =>
  n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' as any });

export const formatUnit = (unit: string) => (unit === 'm2' ? 'm²' : unit);

/**
 * Lee un número escrito a mano: "7,40", "7.40", "1.100,50".
 * En importes "1.100" son mil cien; en medidas el punto solo es decimal.
 */
export function parseNumber(text: string, kind: 'money' | 'measure' = 'measure'): number | undefined {
  let t = text.replace(/[\s€]/g, '');
  if (!t) return undefined;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (kind === 'money' && /^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(t)) return undefined;
  return Number(t);
}

// --- Cálculo ---


export function lineQty(line: WorkLine, unit: string): number {
  if (line.mode === 'total') return 0;
  const used = unit === 'm2' ? [line.length, line.width, line.height] : unit === 'ml' ? [line.length] : [];
  const dims = used.filter((d): d is number => d !== undefined);
  if (dims.length === 0 && used.length > 0) return 0;
  return round2(dims.reduce((acc, d) => acc * d, line.uds ?? 1));
}

export function linesTotals(lines: WorkLine[], unit: string, price: number | null | undefined) {
  const measured = lines.filter(l => l.mode === 'measures');
  const qty = round2(measured.reduce((acc, l) => acc + lineQty(l, unit), 0));
  const measuredAmount = round2(qty * (price ?? 0));
  const closedAmount = round2(lines.reduce((acc, l) => acc + (l.mode === 'total' ? l.amount ?? 0 : 0), 0));
  return { hasMeasured: measured.length > 0, qty, measuredAmount, total: round2(measuredAmount + closedAmount) };
}

export const vatRateOf = (item: BudgetItem) => item.vatRate ?? DEFAULT_VAT;

export function vatSummary(items: BudgetItem[]) {
  const bases = new Map<number, number>();
  items.forEach(i => bases.set(vatRateOf(i), (bases.get(vatRateOf(i)) ?? 0) + i.total));
  const rates = [...bases.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([rate, base]) => ({ rate, base: round2(base), vat: round2(base * rate / 100) }));
  const base = round2(rates.reduce((a, r) => a + r.base, 0));
  const vat = round2(rates.reduce((a, r) => a + r.vat, 0));
  return { rates, base, vat, total: round2(base + vat) };
}

// --- Borrador de un apartado ---

export interface WorkDraft {
  workId: string;
  group: string;
  concept: string;
  description?: string;
  unit: string;
  price: number | null;
  measure: MeasureKind;
  general?: boolean;
  order: number;
  selected: boolean;
  pricing: 'lines' | 'total';
  total: number | null;
  lines: WorkLine[];
  firebaseId?: string;
}

export interface SectionDraft {
  section: SectionId;
  vatRate: number;
  /** Un único importe para todo el apartado. */
  singlePrice: boolean;
  singleTotal: number | null;
  singleItemId?: string;
  works: WorkDraft[];
}

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export const draftFromWork = (w: Work): WorkDraft => ({
  workId: w.id,
  group: w.group,
  concept: w.name,
  description: w.description,
  unit: w.unit,
  price: w.price,
  measure: w.measure,
  general: w.general,
  order: w.order,
  selected: false,
  pricing: w.general ? 'total' : 'lines',
  total: null,
  lines: [],
});

/** Mezcla la lista de trabajos con lo ya guardado; lo guardado conserva su nombre y su precio. */
export function buildDraft(section: SectionId, works: Work[], items: BudgetItem[]): SectionDraft {
  const own = items.filter(i => i.section === section);
  const single = own.find(i => i.pricing === 'section');
  const saved = new Map(own.filter(i => i.pricing !== 'section' && i.workId).map(i => [i.workId!, i]));
  const included = new Map((single?.includes ?? []).map(i => [i.workId, i.concept]));

  const drafts = works
    .filter(w => w.section === section && (!w.hidden || saved.has(w.id) || included.has(w.id)))
    .map(draftFromWork);

  saved.forEach((item, workId) => {
    if (!drafts.some(d => d.workId === workId)) {
      drafts.push({
        workId, group: item.group || sectionLabel(section), concept: item.concept, unit: 'ud', price: null,
        measure: 'units', order: item.order ?? 9999, selected: false, pricing: 'total', total: null, lines: [],
      });
    }
    const d = drafts.find(x => x.workId === workId)!;
    d.selected = true;
    d.firebaseId = item.firebaseId;
    d.concept = item.concept;
    d.description = item.description;
    d.unit = item.workUnit ?? item.unit;
    d.price = item.workPrice ?? null;
    d.measure = item.measure ?? d.measure;
    d.general = item.general;
    d.pricing = item.pricing === 'lines' ? 'lines' : 'total';
    d.total = d.pricing === 'total' ? item.total : null;
    d.lines = item.lines ?? [];
  });
  included.forEach((concept, workId) => {
    const d = drafts.find(x => x.workId === workId);
    if (d) d.selected = true;
    else drafts.push({
      workId, group: sectionLabel(section), concept, unit: 'ud', price: null, measure: 'units',
      order: 9999, selected: true, pricing: 'total', total: null, lines: [],
    });
  });

  return {
    section,
    vatRate: own.length > 0 ? vatRateOf(own[0]) : DEFAULT_VAT,
    singlePrice: !!single,
    singleTotal: single?.total ?? null,
    singleItemId: single?.firebaseId,
    works: drafts.sort((a, b) => a.order - b.order),
  };
}

/** Línea nueva para una estancia, con la medida que le toca al trabajo ya puesta. */
export function lineForRoom(work: Pick<WorkDraft, 'measure'>, room: ProjectRoom | string): WorkLine {
  const r = typeof room === 'string' ? { id: '', name: room } as ProjectRoom : room;
  const line: WorkLine = { id: newId(), room: r.name, mode: 'measures', uds: 1 };
  if (work.measure === 'floor' && r.floor !== undefined) line.length = r.floor;
  if (work.measure === 'perimeter' && r.perimeter !== undefined) line.length = r.perimeter;
  if (work.measure === 'walls' && r.perimeter !== undefined && r.height !== undefined) {
    line.length = r.perimeter;
    line.height = r.height;
  }
  return line;
}

export const workTotal = (w: WorkDraft) =>
  w.pricing === 'total' ? round2(w.total ?? 0) : linesTotals(w.lines, w.unit, w.price).total;

export const draftTotal = (d: SectionDraft) =>
  d.singlePrice
    ? round2(d.singleTotal ?? 0)
    : round2(d.works.filter(w => w.selected).reduce((acc, w) => acc + workTotal(w), 0));

/** Lo que impide guardar. */
export function draftProblems(d: SectionDraft): string[] {
  if (d.singlePrice) return (d.singleTotal ?? 0) > 0 ? [] : ['Escribe el precio total del apartado.'];
  return d.works.filter(w => w.selected).flatMap(w => {
    if (!w.concept.trim()) return ['Hay un trabajo sin nombre.'];
    if (w.pricing === 'total') return (w.total ?? 0) > 0 ? [] : [`${w.concept}: falta el precio total.`];
    if (w.lines.length === 0) return [`${w.concept}: elige una estancia o pon solo el precio total.`];
    const { hasMeasured, qty } = linesTotals(w.lines, w.unit, w.price);
    const out: string[] = [];
    const empty = w.lines.find(l => (l.mode === 'total' ? (l.amount ?? 0) <= 0 : lineQty(l, w.unit) === 0));
    if (empty) out.push(`${w.concept}, ${empty.room || 'sin estancia'}: falta ${empty.mode === 'total' ? 'el precio' : 'la medida'}.`);
    else if (hasMeasured && qty <= 0) out.push(`${w.concept}: las medidas suman cero o menos.`);
    if (hasMeasured && (w.price ?? 0) <= 0) out.push(`${w.concept}: falta el precio por ${formatUnit(w.unit)}.`);
    return out;
  });
}

/** Grupos con el trabajo general y alguno detallado marcados a la vez (posible cobro doble). */
export const doubledGroups = (d: SectionDraft): string[] =>
  [...new Set(d.works.filter(w => w.selected && w.general).map(w => w.group))]
    .filter(g => d.works.some(w => w.selected && !w.general && w.group === g));

export const clean = <T extends object>(o: T): T =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

/** Documentos a guardar. Firestore no admite undefined, así que se quitan. */
export function draftToItems(d: SectionDraft): BudgetItem[] {
  const selected = d.works.filter(w => w.selected);
  const now = Date.now();
  if (d.singlePrice) {
    const total = round2(d.singleTotal ?? 0);
    return [clean<BudgetItem>({
      id: now, firebaseId: d.singleItemId, concept: sectionLabel(d.section), qty: 1, unit: 'ud', price: total, total,
      tipo: 'tareas', section: d.section, guildName: sectionLabel(d.section), order: 0, vatRate: d.vatRate, pricing: 'section',
      includes: selected.map(w => ({ workId: w.workId, concept: w.concept.trim() })),
    })];
  }
  return selected.map((w, i) => {
    const t = linesTotals(w.lines, w.unit, w.price);
    const total = workTotal(w);
    const measured = w.pricing === 'lines' && t.hasMeasured;
    return clean<BudgetItem>({
      id: now + i, firebaseId: w.firebaseId, concept: w.concept.trim(), description: w.description?.trim() || undefined,
      qty: measured ? t.qty : 1,
      unit: measured ? w.unit : 'ud',
      price: measured ? w.price ?? 0 : total,
      total,
      tipo: 'tareas', section: d.section, guildName: sectionLabel(d.section), group: w.group, workId: w.workId, order: w.order,
      vatRate: d.vatRate, pricing: w.pricing, measure: w.measure, general: w.general || undefined,
      workUnit: w.unit, workPrice: w.price ?? undefined,
      lines: w.pricing === 'lines' ? w.lines.map(l => clean({ ...l, room: l.room.trim() })) : undefined,
    });
  });
}

// --- Documento para el cliente ---

export interface DocSection {
  id: SectionId;
  code: string;
  label: string;
  total: number;
  works: { code: string; item: BudgetItem }[];
}

export function docSections(items: BudgetItem[]): DocSection[] {
  return SECTIONS
    .map(s => ({ s, own: items.filter(i => i.section === s.id).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)) }))
    .filter(({ own }) => own.length > 0)
    .map(({ s, own }, si) => {
      const code = String(si + 1).padStart(2, '0');
      return {
        id: s.id, code, label: s.label,
        total: round2(own.reduce((a, i) => a + i.total, 0)),
        works: own.map((item, i) => ({ code: `${code}.${String(i + 1).padStart(2, '0')}`, item })),
      };
    });
}

/** Columnas con algún dato: las que nadie ha rellenado no se pintan. */
export function docColumns(items: BudgetItem[]) {
  const lines = items.flatMap(i => (i.pricing === 'lines' ? i.lines ?? [] : [])).filter(l => l.mode === 'measures');
  return {
    measures: lines.length > 0,
    /** Cantidad y precio por unidad. */
    qty: lines.length > 0 || items.some(i => i.pricing === 'quote'),
    length: lines.some(l => l.length !== undefined),
    width: lines.some(l => l.width !== undefined),
    height: lines.some(l => l.height !== undefined),
  };
}
