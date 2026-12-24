import React, { useEffect, useState } from 'react';
import { parseNumber } from '../../lib/budgetSections';

export const inputClass = 'w-full px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100';
export const labelClass = 'block text-xs font-semibold text-slate-600 mb-1';
export const primaryButton = 'px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 transition-colors disabled:bg-slate-300 disabled:cursor-not-allowed';
export const secondaryButton = 'px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 text-sm font-bold hover:bg-slate-50 transition-colors';

const toText = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n).replace('.', ','));

/** Campo numérico que admite coma decimal. Vacío = sin valor. */
export function NumField({ value, onChange, kind = 'measure', label, suffix, placeholder, className = '' }: {
  value: number | null | undefined;
  onChange: (value: number | undefined) => void;
  kind?: 'money' | 'measure';
  label: string;
  suffix?: string;
  placeholder?: string;
  className?: string;
}) {
  const [text, setText] = useState(toText(value));
  const invalid = text.trim() !== '' && parseNumber(text, kind) === undefined;

  // Solo se reescribe si el valor cambia desde fuera, no mientras se teclea.
  useEffect(() => {
    if (parseNumber(text, kind) !== (value ?? undefined)) setText(toText(value));
  }, [value]);

  return (
    <label className={`block ${className}`}>
      <span className={labelClass}>{label}</span>
      <span className="relative block">
        <input
          type="text"
          inputMode="decimal"
          value={text}
          placeholder={placeholder}
          aria-invalid={invalid}
          onFocus={e => e.target.select()}
          onChange={e => {
            setText(e.target.value);
            onChange(parseNumber(e.target.value, kind));
          }}
          className={`${inputClass} text-right ${suffix ? 'pr-9' : ''} ${invalid ? 'border-rose-500' : ''}`}
        />
        {suffix && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 pointer-events-none">{suffix}</span>}
      </span>
    </label>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex p-1 bg-slate-100 rounded-xl">
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-colors ${value === o.value ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Avisa si se cierra la pestaña con cambios sin guardar. */
export function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
}

/** Barra fija con el total, lo que falta por rellenar y los botones. */
export function SaveBar({ problems, saving, disabled, saveLabel, onCancel, onSave, children }: {
  problems: string[];
  saving: boolean;
  disabled?: boolean;
  saveLabel: string;
  onCancel: () => void;
  onSave: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed bottom-0 left-64 right-0 z-40 bg-white border-t border-slate-200 px-12 py-4">
      {problems.length > 0 && (
        <ul role="alert" className="mb-3 text-sm text-rose-700 font-semibold space-y-0.5">
          {problems.slice(0, 4).map((p, i) => <li key={i}>{p}</li>)}
          {problems.length > 4 && <li>Y {problems.length - 4} más.</li>}
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-slate-600">{children}</p>
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className={secondaryButton}>Cancelar</button>
          <button type="button" onClick={onSave} disabled={saving || disabled} className={primaryButton}>{saving ? 'Guardando…' : saveLabel}</button>
        </div>
      </div>
    </div>
  );
}
