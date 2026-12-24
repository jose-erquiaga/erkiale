import React from 'react';
import type { BudgetItem, SectionId } from '../../types';
import { SECTIONS } from '../../data/works';
import { docSections, formatMoney, formatUnit, vatRateOf } from '../../lib/budgetSections';

/** Botones de los apartados y resumen de lo que lleva cada uno. */
export function SectionsPanel({ items, onOpen }: { items: BudgetItem[]; onOpen: (section: SectionId) => void }) {
  const sections = docSections(items);
  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {SECTIONS.map(s => {
          const filled = sections.find(d => d.id === s.id);
          return (
            <button
              key={s.id} type="button" onClick={() => onOpen(s.id)}
              className={`text-left p-5 rounded-3xl border-2 transition-colors ${filled ? 'bg-blue-50 border-blue-500 hover:bg-blue-100' : 'bg-white border-slate-200 hover:border-blue-500'}`}
            >
              <span className="block text-lg font-bold text-slate-900">{s.label}</span>
              <span className="block mt-1 text-sm tabular-nums">
                {filled ? <strong className="text-blue-700">{formatMoney(filled.total)} €</strong> : <span className="text-slate-600">{s.kind === 'pdf' ? 'Subir PDF' : 'Sin rellenar'}</span>}
              </span>
            </button>
          );
        })}
      </div>

      {sections.map(s => (
        <section key={s.id} className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <h4 className="text-base font-bold text-slate-900">{s.label} <span className="font-medium text-slate-600">· IVA {vatRateOf(s.works[0].item)} %</span></h4>
            <div className="flex items-center gap-4">
              <strong className="text-slate-900 tabular-nums">{formatMoney(s.total)} €</strong>
              <button type="button" onClick={() => onOpen(s.id)} className="text-sm font-bold text-blue-700 hover:underline">Editar</button>
            </div>
          </div>
          <ul className="divide-y divide-slate-100">
            {s.works.map(({ code, item }) => (
              <li key={item.firebaseId ?? code} className="px-6 py-3 flex items-baseline gap-4 text-sm">
                <span className="text-slate-500 tabular-nums">{code}</span>
                <span className="flex-1 min-w-0">
                  <span className="font-semibold text-slate-900">{item.concept}</span>
                  <span className="block text-slate-600">
                    {item.pricing === 'section'
                      ? (item.includes ?? []).map(i => i.concept).join(', ') || 'Precio único'
                      : item.pricing === 'lines'
                        ? [...new Set((item.lines ?? []).map(l => l.room).filter(Boolean))].join(', ')
                        : item.source
                          ? [item.source.provider, item.source.number].filter(Boolean).join(' · ') || item.source.fileName
                          : 'Precio total'}
                  </span>
                </span>
                {(item.pricing === 'quote' || (item.pricing === 'lines' && item.lines?.some(l => l.mode === 'measures'))) && (
                  <span className="text-slate-600 whitespace-nowrap tabular-nums">{formatMoney(item.qty)} {formatUnit(item.unit)}</span>
                )}
                <span className="font-semibold text-slate-900 whitespace-nowrap tabular-nums">{formatMoney(item.total)} €</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
