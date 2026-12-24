import React, { useRef, useState } from 'react';
import { AlertCircle, ChevronLeft, FileText, Plus, X } from 'lucide-react';
import type { BudgetItem, QuoteFile, QuoteSource, SectionId } from '../../types';
import { sectionLabel } from '../../data/works';
import { formatMoney, newId } from '../../lib/budgetSections';
import {
  FILE_TYPES, MAX_READ_BYTES, MAX_STORED_BYTES, buildQuoteDraft, clientLine, normalizeQuote, quoteProblems,
  quoteToItems, quoteTotals, sourceMatches, sourceWarnings, type QuoteDraft, type QuoteLine,
} from '../../lib/externalQuote';
import { scanExternalQuote } from '../../services/geminiService';
import { NumField, SaveBar, inputClass, labelClass, primaryButton, useUnsavedWarning } from './ui';

interface QuoteEditorProps {
  section: SectionId;
  items: BudgetItem[];
  openSourceFile: (fileId: string) => void;
  onSave: (section: SectionId, items: BudgetItem[], newFiles: QuoteFile[], removedFileIds: string[]) => Promise<boolean>;
  onClose: () => void;
}

const today = () => new Date().toLocaleDateString('sv-SE');

/** Electricidad y fontanería: se sube el PDF de la empresa externa, se revisa y se guarda. */
export function QuoteEditor({ section, items, openSourceFile, onSave, onClose }: QuoteEditorProps) {
  const [draft, setDraft] = useState<QuoteDraft>(() => buildQuoteDraft(section, items));
  const [savedIds] = useState(() => new Set(draft.sources.filter(s => s.stored).map(s => s.id)));
  const [files, setFiles] = useState<QuoteFile[]>([]);
  const [reading, setReading] = useState('');
  const [readError, setReadError] = useState('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showProblems, setShowProblems] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useUnsavedWarning(dirty);

  const label = sectionLabel(section);
  const problems = quoteProblems(draft);
  const totals = quoteTotals(draft);

  const change = (fn: (d: QuoteDraft) => QuoteDraft) => { setDirty(true); setDraft(fn); };
  const patchLine = (id: string, patch: Partial<QuoteLine>) =>
    change(d => ({ ...d, lines: d.lines.map(l => (l.id === id ? { ...l, ...patch } : l)) }));
  const addLine = (sourceId?: string) =>
    change(d => ({ ...d, lines: [...d.lines, { id: newId(), sourceId, text: '', qty: null, cost: null }] }));
  const removeSource = (source: QuoteSource) => {
    if (!confirm(`¿Quitar «${source.fileName}» y sus partidas?`)) return;
    setFiles(f => f.filter(x => x.id !== source.id));
    change(d => ({ ...d, sources: d.sources.filter(s => s.id !== source.id), lines: d.lines.filter(l => l.sourceId !== source.id) }));
  };

  const readFile = async (file: File) => {
    setReadError('');
    if (!FILE_TYPES.includes(file.type)) { setReadError('Sube un PDF o una foto (JPG, PNG o WebP).'); return; }
    if (file.size > MAX_READ_BYTES) { setReadError('El archivo pesa más de 10 MB. Pide uno más ligero.'); return; }

    setReading(file.name);
    const source: QuoteSource = { id: newId(), fileName: file.name.slice(0, 300), stored: file.size <= MAX_STORED_BYTES };
    let lines: QuoteLine[] = [];
    try {
      const quote = normalizeQuote(await scanExternalQuote(file));
      if (quote.number && draft.sources.some(s => s.number === quote.number && s.provider === quote.provider)
        && !confirm(`El documento ${quote.number} de ${quote.provider} ya está en este apartado. ¿Añadirlo otra vez?`)) {
        setReading('');
        return;
      }
      Object.assign(source, { provider: quote.provider || undefined, number: quote.number || undefined, validUntil: quote.validUntil, baseTotal: quote.baseTotal });
      lines = quote.lines.map(l => ({ ...l, id: newId(), sourceId: source.id }));
      if (lines.length === 0) setReadError('No se han encontrado partidas en el documento. Escríbelas a mano debajo.');
      else if (quote.pricesIncludeVat) setReadError('Los precios de este documento parecen llevar el IVA incluido. Corrígelos: aquí van sin IVA.');
    } catch (error) {
      console.error('Quote scan:', error);
      setReadError(String(error).includes('429')
        ? 'Se ha agotado la cuota de la IA. Prueba más tarde o escribe las partidas a mano debajo.'
        : 'No se ha podido leer el documento. Queda adjunto: escribe las partidas a mano debajo.');
    }
    // Sin partidas leídas se deja una vacía para rellenar.
    if (lines.length === 0) lines = [{ id: newId(), sourceId: source.id, text: '', qty: null, cost: null }];
    try {
      if (source.stored) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        setFiles(f => [...f, { id: source.id, section, fileName: source.fileName, mimeType: file.type, bytes }]);
      }
    } catch {
      source.stored = false;
    }
    change(d => ({ ...d, sources: [...d.sources, source], lines: [...d.lines, ...lines] }));
    setReading('');
  };

  const close = () => {
    if (!dirty || confirm('Hay cambios sin guardar. ¿Salir y perderlos?')) onClose();
  };

  const save = async () => {
    if (problems.length > 0) { setShowProblems(true); return; }
    setSaving(true);
    try {
      // Un documento sin partidas no se conserva.
      const used = new Set(draft.lines.map(l => l.sourceId));
      const removed = [...savedIds].filter(id => !used.has(id));
      if (await onSave(section, quoteToItems(draft), files.filter(f => used.has(f.id)), removed)) onClose();
    } catch {
      alert('No se ha podido guardar. Tus cambios siguen en pantalla; inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  const manual = draft.lines.filter(l => !l.sourceId);

  return (
    <div className="space-y-6 pb-32">
      <div className="bg-white rounded-3xl border border-slate-200 p-6">
        <button type="button" onClick={close} className="flex items-center gap-1 text-sm font-bold text-slate-600 hover:text-slate-900 mb-3"><ChevronLeft size={16} /> Volver al presupuesto</button>
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <h3 className="text-2xl font-extrabold text-slate-900">{label}</h3>
            <p className="text-sm text-slate-600">Sube el PDF de la empresa externa y revisa lo que se ha leído.</p>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <NumField label="Margen" suffix="%" className="w-24" value={draft.margin} onChange={v => change(d => ({ ...d, margin: v ?? 0 }))} />
            <NumField label="IVA" suffix="%" className="w-24" value={draft.vatRate} onChange={v => change(d => ({ ...d, vatRate: v ?? 0 }))} />
            <input
              ref={input} type="file" accept={FILE_TYPES.join(',')} className="hidden" aria-label="Archivo de la empresa externa"
              onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) readFile(f); }}
            />
            <button type="button" disabled={reading !== ''} onClick={() => input.current?.click()} className={`${primaryButton} flex items-center gap-2`}><FileText size={16} /> {reading ? 'Leyendo…' : 'Subir PDF'}</button>
          </div>
        </div>
        <p className="mt-4 text-sm text-slate-600">El cliente no ve el nombre de la empresa, el coste ni el margen.</p>
        {reading && <p role="status" className="mt-3 text-sm font-semibold text-blue-700">Leyendo {reading}. Puede tardar unos segundos.</p>}
        {readError && <p role="alert" className="mt-3 flex gap-2 p-3 rounded-xl bg-amber-50 border border-amber-300 text-sm text-amber-900"><AlertCircle size={18} className="shrink-0" /> {readError}</p>}
      </div>

      {draft.sources.map(s => {
        const warnings = sourceWarnings(s, draft.lines, today());
        return (
          <section key={s.id} aria-label={s.fileName} className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h4 className="text-base font-bold text-slate-900">{s.provider || s.fileName}{s.number && <span className="font-medium text-slate-600"> · {s.number}</span>}</h4>
                {s.provider && <p className="text-sm text-slate-600 truncate">{s.fileName}</p>}
              </div>
              <div className="flex items-center gap-4">
                {savedIds.has(s.id) && <button type="button" onClick={() => openSourceFile(s.id)} className="text-sm font-bold text-blue-700 hover:underline">Ver original</button>}
                <button type="button" onClick={() => removeSource(s)} className="text-sm font-bold text-rose-700 hover:underline">Quitar</button>
              </div>
            </div>
            <div className="p-6 space-y-3">
              {warnings.length > 0 && <ul className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-sm text-amber-900 space-y-1">{warnings.map(w => <li key={w}>{w}</li>)}</ul>}
              {sourceMatches(s, draft.lines) && <p className="text-sm font-semibold text-emerald-700">Las partidas suman lo mismo que el documento: {formatMoney(s.baseTotal!)} € sin IVA.</p>}
              <Lines lines={draft.lines.filter(l => l.sourceId === s.id)} margin={draft.margin} onPatch={patchLine} onRemove={id => change(d => ({ ...d, lines: d.lines.filter(l => l.id !== id) }))} />
              <AddLine onClick={() => addLine(s.id)} />
            </div>
          </section>
        );
      })}

      <section aria-label="Partidas a mano" className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3">
        <h4 className="text-base font-bold text-slate-900">Partidas a mano</h4>
        <Lines lines={manual} margin={draft.margin} onPatch={patchLine} onRemove={id => change(d => ({ ...d, lines: d.lines.filter(l => l.id !== id) }))} />
        <AddLine onClick={() => addLine()} />
      </section>

      <SaveBar problems={showProblems ? problems : []} saving={saving} disabled={reading !== ''} saveLabel={`Guardar ${label.toLowerCase()}`} onCancel={close} onSave={save}>
        Coste {formatMoney(totals.cost)} € · Cliente <strong className="text-lg text-slate-900 tabular-nums">{formatMoney(totals.total)} €</strong> sin IVA
      </SaveBar>
    </div>
  );
}

const AddLine = ({ onClick }: { onClick: () => void }) => (
  <button type="button" onClick={onClick} className="flex items-center gap-1 text-sm font-bold text-blue-700 hover:underline"><Plus size={16} /> Añadir línea</button>
);

function Lines({ lines, margin, onPatch, onRemove }: {
  lines: QuoteLine[];
  margin: number;
  onPatch: (id: string, patch: Partial<QuoteLine>) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <>
      {lines.map(l => (
        <div key={l.id} data-line className="p-3 bg-slate-50 rounded-2xl flex flex-wrap items-end gap-3">
          <label className="block flex-1 min-w-64">
            <span className={labelClass}>Descripción para el cliente</span>
            <textarea rows={Math.min(5, Math.ceil(l.text.length / 55) || 1)} value={l.text} onChange={e => onPatch(l.id, { text: e.target.value })} className={`${inputClass} block`} />
          </label>
          <NumField label="Cantidad" className="w-20" value={l.qty} placeholder="—" onChange={v => onPatch(l.id, { qty: v ?? null })} />
          <NumField label={l.qty === null ? 'Coste total' : 'Coste/ud'} suffix="€" kind="money" className="w-32" value={l.cost} onChange={v => onPatch(l.id, { cost: v ?? null })} />
          <div className="w-28 text-right">
            <span className={labelClass}>Cliente</span>
            <span className="block py-2.5 text-sm font-bold text-slate-900 tabular-nums">{formatMoney(clientLine(l, margin).total)} €</span>
          </div>
          <button type="button" aria-label={`Quitar ${l.text || 'línea'}`} onClick={() => onRemove(l.id)} className="p-2.5 rounded-xl text-rose-600 hover:bg-rose-50"><X size={16} /></button>
        </div>
      ))}
    </>
  );
}
