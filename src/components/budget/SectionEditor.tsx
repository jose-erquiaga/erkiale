import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, ChevronLeft, Hammer, Plus, X } from 'lucide-react';
import type { BudgetItem, ProjectRoom, SectionId, WorkLine } from '../../types';
import { sectionLabel, type Work } from '../../data/works';
import {
  buildDraft, doubledGroups, draftFromWork, draftProblems, draftToItems, draftTotal, formatMoney, formatUnit,
  lineForRoom, lineQty, linesTotals, newId, workTotal, type SectionDraft, type WorkDraft,
} from '../../lib/budgetSections';
import { NumField, Segmented, inputClass, labelClass, primaryButton, secondaryButton } from './ui';
import { WorkForm, type WorkFormData } from './WorkForm';

interface SectionEditorProps {
  section: SectionId;
  works: Work[];
  items: BudgetItem[];
  rooms: ProjectRoom[];
  saveWork: (work: Work) => Promise<boolean>;
  onSave: (section: SectionId, items: BudgetItem[]) => Promise<boolean>;
  onClose: () => void;
}

export function SectionEditor({ section, works, items, rooms, saveWork, onSave, onClose }: SectionEditorProps) {
  // El borrador se crea al abrir: un cambio de fondo no pisa lo que se está escribiendo.
  const [draft, setDraft] = useState<SectionDraft>(() => buildDraft(section, works, items));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showProblems, setShowProblems] = useState(false);
  /** 'new' o el workId del trabajo en edición. */
  const [form, setForm] = useState<string | null>(null);

  const label = sectionLabel(section);
  const groups = useMemo(() => [...new Set(draft.works.map(w => w.group))], [draft.works]);
  const selectedCount = draft.works.filter(w => w.selected).length;
  const problems = draftProblems(draft);
  const doubled = draft.singlePrice ? [] : doubledGroups(draft);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const update = (change: Partial<SectionDraft>) => { setDirty(true); setDraft(d => ({ ...d, ...change })); };
  const patchWork = (workId: string, change: Partial<WorkDraft>) => {
    setDirty(true);
    setDraft(d => ({ ...d, works: d.works.map(w => (w.workId === workId ? { ...w, ...change } : w)) }));
  };

  const close = () => {
    if (!dirty || confirm('Hay cambios sin guardar. ¿Salir y perderlos?')) onClose();
  };

  const save = async () => {
    if (problems.length > 0) { setShowProblems(true); return; }
    if (draft.singlePrice && draft.works.some(w => w.selected && (w.lines.length > 0 || (w.total ?? 0) > 0))
      && !confirm('Con un precio único no se guardan las medidas ni los precios de cada trabajo. ¿Continuar?')) return;
    setSaving(true);
    try {
      if (await onSave(section, draftToItems(draft))) onClose();
    } catch {
      alert('No se ha podido guardar. Tus cambios siguen en pantalla; inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  const submitForm = async (data: WorkFormData, forever: boolean) => {
    const editing = form !== 'new' ? draft.works.find(w => w.workId === form) : undefined;
    const groupOrders = draft.works.filter(w => w.group === data.group).map(w => w.order);
    const order = editing && editing.group === data.group ? editing.order : Math.max(0, ...groupOrders) + 0.01;
    const id = editing?.workId ?? `${forever ? 'propio' : 'obra'}-${newId()}`;
    const { name, ...rest } = data;

    if (forever) {
      try {
        const known = works.find(w => w.id === id);
        await saveWork({ ...known, id, section, name, ...rest, order: known && known.group === data.group ? known.order : order });
      } catch {
        alert('No se ha podido guardar el trabajo en la lista. Inténtalo de nuevo.');
        return;
      }
    }
    setDirty(true);
    setDraft(d => {
      const base = editing ?? { ...draftFromWork({ id, section, name, order, ...rest }), selected: true };
      const next: WorkDraft = { ...base, ...rest, concept: name, order };
      const others = d.works.filter(w => w.workId !== id);
      return { ...d, works: [...others, next].sort((a, b) => a.order - b.order) };
    });
    setForm(null);
  };

  const hideWork = async (workId: string) => {
    const known = works.find(w => w.id === workId);
    if (!known || !confirm(`¿Quitar «${known.name}» de la lista? Los presupuestos ya hechos no cambian.`)) return;
    try {
      await saveWork({ ...known, hidden: true });
      setDraft(d => ({ ...d, works: d.works.filter(w => w.workId !== workId || w.selected) }));
      setForm(null);
    } catch {
      alert('No se ha podido quitar el trabajo. Inténtalo de nuevo.');
    }
  };

  const formFor = (w?: WorkDraft): WorkFormData => ({
    name: w?.concept ?? '', description: w?.description ?? '', group: w?.group ?? groups[0] ?? label,
    unit: w?.unit ?? 'm2', price: w?.price ?? null, measure: w?.measure ?? 'floor',
  });

  return (
    <div className="space-y-6 pb-28">
      <div className="bg-white rounded-3xl border border-slate-200 p-6">
        <button type="button" onClick={close} className="flex items-center gap-1 text-sm font-bold text-slate-600 hover:text-slate-900 mb-3"><ChevronLeft size={16} /> Volver al presupuesto</button>
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <h3 className="text-2xl font-extrabold text-slate-900">{label}</h3>
            <p className="text-sm text-slate-600">Marca los trabajos que se van a hacer.</p>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <span className={labelClass}>Precio</span>
              <Segmented
                label="Cómo se pone el precio"
                value={draft.singlePrice ? 'single' : 'works'}
                options={[{ value: 'works', label: 'Por trabajo' }, { value: 'single', label: 'Único para todo' }]}
                onChange={v => update({ singlePrice: v === 'single' })}
              />
            </div>
            <NumField label="IVA" suffix="%" className="w-24" value={draft.vatRate} onChange={v => update({ vatRate: v ?? 0 })} />
          </div>
        </div>
        {draft.singlePrice && (
          <div className="mt-5 p-4 bg-blue-50 border border-blue-200 rounded-2xl flex flex-wrap items-end gap-4">
            <NumField label={`Precio total de ${label.toLowerCase()} (sin IVA)`} suffix="€" kind="money" className="w-64" value={draft.singleTotal} onChange={v => update({ singleTotal: v ?? null })} />
            <p className="text-sm text-slate-700 max-w-md pb-1">El cliente verá la lista de trabajos marcados y este importe, sin medidas ni precios sueltos.</p>
          </div>
        )}
      </div>

      {groups.map(group => (
        <section key={group} className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
          <h4 className="px-6 py-4 bg-slate-50 border-b border-slate-200 text-base font-bold text-slate-900">{group}</h4>
          {doubled.includes(group) && (
            <p className="mx-6 mt-4 flex gap-2 p-3 rounded-xl bg-amber-50 border border-amber-300 text-sm text-amber-900">
              <AlertCircle size={18} className="shrink-0" /> Has marcado el trabajo general y también alguno detallado. Comprueba que no se cobra dos veces.
            </p>
          )}
          <ul className="divide-y divide-slate-100">
            {draft.works.filter(w => w.group === group).map(w => (
              <li key={w.workId} className="px-6 py-4">
                {form === w.workId ? (
                  <WorkForm
                    initial={formFor(w)} groups={groups} isNew={false} onSubmit={submitForm} onCancel={() => setForm(null)}
                    onHide={works.some(x => x.id === w.workId) ? () => hideWork(w.workId) : undefined}
                  />
                ) : (
                  <>
                    <div className="flex items-center gap-3">
                      <label className="flex-1 flex items-center gap-3 cursor-pointer min-w-0">
                        <input type="checkbox" checked={w.selected} onChange={e => patchWork(w.workId, { selected: e.target.checked })} className="w-5 h-5 shrink-0 accent-blue-600" />
                        <span className={`text-sm ${w.selected ? 'font-bold text-slate-900' : 'font-medium text-slate-700'}`}>{w.concept}</span>
                      </label>
                      <span className="text-sm text-slate-600 whitespace-nowrap tabular-nums">
                        {w.selected && !draft.singlePrice
                          ? <strong className="text-slate-900">{formatMoney(workTotal(w))} €</strong>
                          : w.price !== null ? `${formatMoney(w.price)} €/${formatUnit(w.unit)}` : 'Precio a mano'}
                      </span>
                      <button type="button" onClick={() => setForm(w.workId)} aria-label={`Editar ${w.concept}`} title="Editar trabajo" className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"><Hammer size={16} /></button>
                    </div>
                    {w.selected && !draft.singlePrice && <WorkDetail work={w} rooms={rooms} onChange={c => patchWork(w.workId, c)} />}
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}

      {form === 'new'
        ? <WorkForm initial={formFor()} groups={groups} isNew onSubmit={submitForm} onCancel={() => setForm(null)} />
        : <button type="button" onClick={() => setForm('new')} className="w-full py-4 rounded-2xl border-2 border-dashed border-slate-300 text-sm font-bold text-slate-700 hover:border-blue-500 hover:text-blue-700 flex items-center justify-center gap-2"><Plus size={18} /> Añadir trabajo</button>}

      <div className="fixed bottom-0 left-64 right-0 z-40 bg-white border-t border-slate-200 px-12 py-4">
        {showProblems && problems.length > 0 && (
          <ul role="alert" className="mb-3 text-sm text-rose-700 font-semibold space-y-0.5">
            {problems.slice(0, 4).map(p => <li key={p}>{p}</li>)}
            {problems.length > 4 && <li>Y {problems.length - 4} más.</li>}
          </ul>
        )}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-slate-600">
            {selectedCount} {selectedCount === 1 ? 'trabajo' : 'trabajos'} · <strong className="text-lg text-slate-900 tabular-nums">{formatMoney(draftTotal(draft))} €</strong> sin IVA
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={close} className={secondaryButton}>Cancelar</button>
            <button type="button" onClick={save} disabled={saving || form !== null} className={primaryButton}>{saving ? 'Guardando…' : `Guardar ${label.toLowerCase()}`}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function WorkDetail({ work, rooms, onChange }: { work: WorkDraft; rooms: ProjectRoom[]; onChange: (change: Partial<WorkDraft>) => void }) {
  const totals = linesTotals(work.lines, work.unit, work.price);
  const patchLine = (id: string, change: Partial<WorkLine>) =>
    onChange({ lines: work.lines.map(l => (l.id === id ? { ...l, ...change } : l)) });

  return (
    <div className="mt-4 ml-8 space-y-4">
      <Segmented
        label={`Precio de ${work.concept}`}
        value={work.pricing}
        options={[{ value: 'lines', label: 'Por estancias' }, { value: 'total', label: 'Solo precio total' }]}
        onChange={pricing => onChange({ pricing })}
      />

      {work.pricing === 'total' ? (
        <NumField label="Precio total (sin IVA)" suffix="€" kind="money" className="w-48" value={work.total} onChange={v => onChange({ total: v ?? null })} />
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {[...rooms, { id: 'general', name: 'General' } as ProjectRoom].map(r => {
              const active = work.lines.some(l => l.room === r.name);
              return (
                <button
                  key={r.id} type="button" aria-pressed={active}
                  onClick={() => onChange({ lines: active ? work.lines.filter(l => l.room !== r.name) : [...work.lines, lineForRoom(work, r)] })}
                  className={`px-3 py-1.5 rounded-lg border text-sm font-semibold transition-colors ${active ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-slate-300 text-slate-700 hover:border-blue-500'}`}
                >
                  {active ? '✓ ' : ''}{r.name}
                </button>
              );
            })}
            <button type="button" onClick={() => onChange({ lines: [...work.lines, lineForRoom(work, '')] })} className="px-3 py-1.5 rounded-lg border border-dashed border-slate-400 text-sm font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-700">+ Otra línea</button>
          </div>

          {work.lines.map(l => (
            <div key={l.id} className="p-3 bg-slate-50 rounded-2xl flex flex-wrap items-end gap-3">
              <label className="block w-44">
                <span className={labelClass}>Estancia o zona</span>
                <input value={l.room} onChange={e => patchLine(l.id, { room: e.target.value })} className={inputClass} />
              </label>
              {l.mode === 'total' ? (
                <NumField label="Precio total" suffix="€" kind="money" className="w-36" value={l.amount} onChange={amount => patchLine(l.id, { amount })} />
              ) : (
                <>
                  <NumField label="Uds" className="w-16" value={l.uds} placeholder="1" onChange={uds => patchLine(l.id, { uds })} />
                  {work.unit === 'm2' && <NumField label="Largo o m²" className="w-24" value={l.length} onChange={length => patchLine(l.id, { length })} />}
                  {work.unit === 'm2' && <NumField label="Ancho" className="w-20" value={l.width} onChange={width => patchLine(l.id, { width })} />}
                  {work.unit === 'm2' && <NumField label="Alto" className="w-20" value={l.height} onChange={height => patchLine(l.id, { height })} />}
                  {work.unit === 'ml' && <NumField label="Metros" className="w-24" value={l.length} onChange={length => patchLine(l.id, { length })} />}
                  <span className="pb-2.5 text-sm font-bold text-slate-900 whitespace-nowrap tabular-nums">= {formatMoney(lineQty(l, work.unit))} {formatUnit(work.unit)}</span>
                </>
              )}
              <div className="flex items-center gap-1 ml-auto">
                <button type="button" onClick={() => patchLine(l.id, { mode: l.mode === 'total' ? 'measures' : 'total' })} className="px-2 py-2.5 text-sm font-semibold text-blue-700 hover:underline whitespace-nowrap">
                  {l.mode === 'total' ? 'Poner medidas' : 'Solo precio'}
                </button>
                <button type="button" aria-label={`Quitar ${l.room || 'línea'}`} onClick={() => onChange({ lines: work.lines.filter(x => x.id !== l.id) })} className="p-2.5 rounded-xl text-rose-600 hover:bg-rose-50"><X size={16} /></button>
              </div>
            </div>
          ))}

          {totals.hasMeasured && (
            <div className="flex flex-wrap items-end gap-3">
              <NumField label={`Precio por ${formatUnit(work.unit)}`} suffix="€" kind="money" className="w-36" value={work.price} onChange={v => onChange({ price: v ?? null })} />
              <span className="pb-2.5 text-sm text-slate-700 tabular-nums">× {formatMoney(totals.qty)} {formatUnit(work.unit)} = <strong>{formatMoney(totals.measuredAmount)} €</strong></span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
