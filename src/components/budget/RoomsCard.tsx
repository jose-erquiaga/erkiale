import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { ProjectRoom } from '../../types';
import { ROOM_SUGGESTIONS } from '../../data/works';
import { newId } from '../../lib/budgetSections';
import { NumField, inputClass, labelClass, primaryButton, secondaryButton } from './ui';

/** Estancias de la obra: se miden una vez y rellenan las medidas de los trabajos. */
export function RoomsCard({ rooms, onSave }: { rooms: ProjectRoom[]; onSave: (rooms: ProjectRoom[]) => Promise<boolean> }) {
  const [draft, setDraft] = useState<ProjectRoom[] | null>(null);
  const [saving, setSaving] = useState(false);

  const add = (name: string) => setDraft(d => [...(d ?? []), { id: newId(), name }]);
  const patch = (id: string, change: Partial<ProjectRoom>) =>
    setDraft(d => (d ?? []).map(r => (r.id === id ? { ...r, ...change } : r)));

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      const ok = await onSave(draft.filter(r => r.name.trim()).map(r => ({ ...r, name: r.name.trim() })));
      if (ok) setDraft(null);
    } catch {
      alert('No se han podido guardar las estancias. Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bg-white rounded-3xl border border-slate-200 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-lg font-bold text-slate-900">Estancias de la obra</h4>
          <p className="text-sm text-slate-600">Opcional. Si pones las medidas aquí, se rellenan solas en cada trabajo.</p>
        </div>
        {!draft && <button type="button" onClick={() => setDraft(rooms)} className={secondaryButton}>{rooms.length ? 'Editar estancias' : 'Añadir estancias'}</button>}
      </div>

      {!draft && rooms.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {rooms.map(r => (
            <li key={r.id} className="px-3 py-1.5 rounded-lg bg-slate-100 text-sm text-slate-700">
              <span className="font-bold">{r.name}</span>
              {r.floor !== undefined && ` · ${String(r.floor).replace('.', ',')} m²`}
            </li>
          ))}
        </ul>
      )}

      {draft && (
        <div className="mt-5 space-y-3">
          {draft.map(r => (
            <div key={r.id} className="grid grid-cols-2 md:grid-cols-[2fr_1fr_1fr_1fr_auto] gap-3 items-end p-3 bg-slate-50 rounded-2xl">
              <label className="block col-span-2 md:col-span-1">
                <span className={labelClass}>Estancia</span>
                <input value={r.name} onChange={e => patch(r.id, { name: e.target.value })} className={inputClass} />
              </label>
              <NumField label="Suelo" suffix="m²" value={r.floor} onChange={floor => patch(r.id, { floor })} />
              <NumField label="Perímetro" suffix="m" value={r.perimeter} onChange={perimeter => patch(r.id, { perimeter })} />
              <NumField label="Altura" suffix="m" value={r.height} onChange={height => patch(r.id, { height })} />
              <button type="button" aria-label={`Quitar ${r.name || 'estancia'}`} onClick={() => setDraft(draft.filter(x => x.id !== r.id))} className="p-2.5 rounded-xl text-rose-600 hover:bg-rose-50 justify-self-end"><X size={18} /></button>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            {ROOM_SUGGESTIONS.filter(n => !draft.some(r => r.name === n)).map(n => (
              <button key={n} type="button" onClick={() => add(n)} className="px-3 py-1.5 rounded-lg border border-dashed border-slate-400 text-sm font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-700">+ {n}</button>
            ))}
            <button type="button" onClick={() => add('')} className="px-3 py-1.5 rounded-lg border border-dashed border-slate-400 text-sm font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-700 flex items-center gap-1"><Plus size={14} /> Otra</button>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setDraft(null)} className={secondaryButton}>Cancelar</button>
            <button type="button" onClick={save} disabled={saving} className={primaryButton}>{saving ? 'Guardando…' : 'Guardar estancias'}</button>
          </div>
        </div>
      )}
    </section>
  );
}
