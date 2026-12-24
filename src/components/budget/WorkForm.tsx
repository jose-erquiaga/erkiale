import React, { useState } from 'react';
import type { MeasureKind } from '../../types';
import { UNITS } from '../../data/works';
import { NumField, inputClass, labelClass, primaryButton, secondaryButton } from './ui';

export interface WorkFormData {
  name: string;
  description: string;
  group: string;
  unit: string;
  price: number | null;
  measure: MeasureKind;
}

const MEASURES: Record<string, { value: MeasureKind; label: string }[]> = {
  m2: [{ value: 'floor', label: 'La superficie del suelo' }, { value: 'walls', label: 'Las paredes (perímetro × altura)' }],
  ml: [{ value: 'perimeter', label: 'El perímetro' }],
};

const measureFor = (unit: string, current: MeasureKind): MeasureKind => {
  const options = MEASURES[unit];
  if (!options) return 'units';
  return options.some(o => o.value === current) ? current : options[0].value;
};

/** Alta o edición de un trabajo de la lista. */
export function WorkForm({ initial, groups, isNew, onSubmit, onCancel, onHide }: {
  initial: WorkFormData;
  groups: string[];
  isNew: boolean;
  onSubmit: (data: WorkFormData, forever: boolean) => void;
  onCancel: () => void;
  onHide?: () => void;
}) {
  const [data, setData] = useState(initial);
  const set = (change: Partial<WorkFormData>) => setData(d => ({ ...d, ...change }));
  const ready = data.name.trim() !== '';
  const submit = (forever: boolean) => onSubmit({ ...data, name: data.name.trim(), description: data.description.trim() }, forever);

  return (
    <div className="p-4 bg-blue-50 border border-blue-200 rounded-2xl space-y-3">
      <div className="grid md:grid-cols-2 gap-3">
        <label className="block">
          <span className={labelClass}>Nombre del trabajo</span>
          <input autoFocus value={data.name} onChange={e => set({ name: e.target.value })} className={inputClass} />
        </label>
        <label className="block">
          <span className={labelClass}>Grupo</span>
          <select value={data.group} onChange={e => set({ group: e.target.value })} className={inputClass}>
            {groups.map(g => <option key={g}>{g}</option>)}
          </select>
        </label>
      </div>
      <label className="block">
        <span className={labelClass}>Descripción para el cliente (opcional)</span>
        <textarea rows={2} value={data.description} onChange={e => set({ description: e.target.value })} className={inputClass} />
      </label>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <label className="block">
          <span className={labelClass}>Unidad</span>
          <select value={data.unit} onChange={e => set({ unit: e.target.value, measure: measureFor(e.target.value, data.measure) })} className={inputClass}>
            {UNITS.map(u => <option key={u.value} value={u.value}>{u.label}</option>)}
          </select>
        </label>
        <NumField label="Precio por unidad" suffix="€" kind="money" value={data.price} placeholder="A mano" onChange={v => set({ price: v ?? null })} />
        {MEASURES[data.unit] && (
          <label className="block col-span-2 md:col-span-1">
            <span className={labelClass}>Medida de la estancia que usa</span>
            <select value={data.measure} onChange={e => set({ measure: e.target.value as MeasureKind })} className={inputClass}>
              {MEASURES[data.unit].map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </label>
        )}
      </div>
      <div className="flex flex-wrap gap-2 justify-end">
        {onHide && <button type="button" onClick={onHide} className="mr-auto px-3 py-2.5 text-sm font-bold text-rose-700 hover:underline">Quitar de la lista</button>}
        <button type="button" onClick={onCancel} className={secondaryButton}>Cancelar</button>
        <button type="button" disabled={!ready} onClick={() => submit(false)} className={`${secondaryButton} disabled:opacity-50`}>Solo en esta obra</button>
        <button type="button" disabled={!ready} onClick={() => submit(true)} className={primaryButton}>{isNew ? 'Añadir para siempre' : 'Cambiar para siempre'}</button>
      </div>
    </div>
  );
}
