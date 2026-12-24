import React from 'react';
import type { BudgetItem } from '../../types';
import { docColumns, docSections, formatMoney, formatUnit, lineQty, linesTotals } from '../../lib/budgetSections';

const num = 'py-1 pl-2 text-right tabular-nums whitespace-nowrap align-top';

/** Presupuesto por apartados para el cliente. Solo pinta las columnas y los datos rellenados. */
export function SectionsDocument({ items }: { items: BudgetItem[] }) {
  const cols = docColumns(items);
  const dims = (['length', 'width', 'height'] as const).filter(k => cols[k]);
  const names = { length: 'Longitud', width: 'Anchura', height: 'Altura' };
  // Uds + dimensiones + parciales, y cantidad + precio
  const measureCols = cols.measures ? dims.length + 2 : 0;
  const middle = measureCols + (cols.qty ? 2 : 0);
  const span = middle + 3;

  return (
    <table className="w-full text-[10px] text-slate-800 mb-8">
      <thead>
        <tr className="border-b border-slate-300 text-slate-600">
          <th className="py-1 pr-2 text-left align-top font-semibold w-12">Código</th>
          <th className="py-1 text-left align-top font-semibold">Resumen</th>
          {cols.measures && <th className={`${num} font-semibold`}>Uds</th>}
          {dims.map(k => <th key={k} className={`${num} font-semibold`}>{names[k]}</th>)}
          {cols.measures && <th className={`${num} font-semibold`}>Parciales</th>}
          {cols.qty && <th className={`${num} font-semibold`}>Cantidad</th>}
          {cols.qty && <th className={`${num} font-semibold`}>Precio</th>}
          <th className={`${num} font-semibold`}>Importe</th>
        </tr>
      </thead>
      {docSections(items).map(s => (
        <tbody key={s.id}>
          <tr data-group-header="true">
            <td colSpan={span} className="pt-4 pb-1 text-[12px] font-bold text-blue-700 uppercase">{s.code} {s.label}</td>
          </tr>
          {s.works.map(({ code, item }) => <WorkRows key={item.firebaseId ?? code} code={code} item={item} dims={dims} middle={middle} />)}
          <tr data-item-row="true" className="border-t border-slate-300">
            <td colSpan={span - 1} className="py-2 font-bold text-right">Total {s.label}</td>
            <td className={`${num} py-2 font-bold`}>{formatMoney(s.total)} €</td>
          </tr>
        </tbody>
      ))}
    </table>
  );
}

function WorkRows({ code, item, dims, middle }: { code: string; item: BudgetItem; dims: ('length' | 'width' | 'height')[]; middle: number }) {
  const lines = item.pricing === 'lines' ? item.lines ?? [] : [];
  const totals = linesTotals(lines, item.workUnit ?? item.unit, item.workPrice);
  const hasClosed = lines.some(l => l.mode === 'total');
  // El importe va en la cabecera si no hay nada que desglosar debajo.
  const inline = lines.length === 0;
  const single = item.pricing === 'section';
  const quote = item.pricing === 'quote';
  const showTotalRow = hasClosed && lines.length > 1;

  return (
    <>
      <tr data-item-row="true" className="border-t border-slate-100">
        <td className="pt-2 pr-2 align-top tabular-nums text-slate-600">{single ? '' : code}</td>
        <td colSpan={quote ? middle - 1 : middle + 1} className="pt-2 pb-1 align-top">
          {!single && <p className="font-bold text-slate-900">{item.concept}{totals.hasMeasured && <span className="font-medium text-slate-600"> ({formatUnit(item.workUnit ?? item.unit)})</span>}</p>}
          {!single && item.description && <p className="text-slate-600 leading-snug whitespace-pre-line">{item.description}</p>}
          {single && (item.includes ?? []).map(i => <p key={i.workId} className="leading-snug">{i.concept}</p>)}
        </td>
        {quote && <td className={`${num} pt-2`}>{formatMoney(item.qty)}</td>}
        {quote && <td className={`${num} pt-2`}>{formatMoney(item.price)} €</td>}
        <td className={`${num} pt-2 font-semibold`}>{inline && !single ? `${formatMoney(item.total)} €` : ''}</td>
      </tr>
      {lines.map(l => (
        <tr key={l.id} data-item-row="true">
          <td />
          <td className="py-1 pl-3 align-top">{l.room}</td>
          {middle > 0 && (l.mode === 'measures' ? (
            <>
              <td className={num}>{formatQty(l.uds ?? 1)}</td>
              {dims.map(k => <td key={k} className={num}>{l[k] !== undefined ? formatMoney(l[k]!) : ''}</td>)}
              <td className={num}>{formatMoney(lineQty(l, item.workUnit ?? item.unit))}</td>
              <td colSpan={2} />
            </>
          ) : <td colSpan={middle} />)}
          <td className={num}>{l.mode === 'total' ? `${formatMoney(l.amount ?? 0)} €` : ''}</td>
        </tr>
      ))}
      {totals.hasMeasured && (
        <tr data-item-row="true">
          <td colSpan={middle} />
          <td className={`${num} font-semibold`}>{formatMoney(totals.qty)}</td>
          <td className={num}>{formatMoney(item.workPrice ?? 0)} €</td>
          <td className={`${num} font-semibold`}>{formatMoney(totals.measuredAmount)} €</td>
        </tr>
      )}
      {showTotalRow && (
        <tr data-item-row="true">
          <td colSpan={middle + 2} className="py-1 text-right font-semibold">Total {item.concept.toLowerCase()}</td>
          <td className={`${num} font-semibold`}>{formatMoney(item.total)} €</td>
        </tr>
      )}
    </>
  );
}

const formatQty = (n: number) => String(n).replace('.', ',');
