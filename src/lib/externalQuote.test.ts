import assert from 'node:assert/strict';
import test from 'node:test';
import * as Q from './externalQuote';
import { docColumns, vatSummary } from './budgetSections';

// Los dos documentos reales de ejemplo, tal y como los debe devolver la lectura.
const ELECTRICIDAD = {
  provider: 'Electricista de prueba', number: '593-2026', date: '2026-07-17', validUntil: '2026-08-30', baseTotal: 2245.9, pricesIncludeVat: false,
  lines: ([
    ['ENCHUFE 2P+TT', 23, 35.6, 818.8], ['ENCHUFE 2P+TT ESTANCO', 2, 39.6, 79.2], ['PUNTO DE LUZ SIMPLE', 4, 31.5, 126],
    ['PUNTO DE LUZ CONMUTADO', 2, 42.4, 84.8], ['PUNTO DE LUZ CON DOBLE CRUZAMIENTO', 1, 95.7, 95.7],
    ['LÍNEA DE ALIMENTACIÓN DE CUADRO PRINCIPAL A CUADRO SECUNDARIO', 1, 128.4, 128.4], ['DOWNLIGHT 12W LED EMPOTRAR', 5, 28.4, 142],
    ['DOWNLIGHT 18W LED EMPOTRAR', 2, 29.6, 59.2], ['TOMA RJ 45', 2, 48.3, 96.6], ['TOMA DE T.V. Y DERIVADOR', 2, 44.2, 88.4],
    ['INSTALACIÓN SUPERFICE CON TUBO PVC', 1, 236.8, 236.8], ['CUADRO DE MANDO Y PROTECCIÓN SECUNDARIO', 1, 290, 290],
  ] as const).map(([text, qty, unitPrice, amount]) => ({ text, qty, unitPrice, amount })),
};
const FONTANERIA = {
  provider: 'Fontanero de prueba', number: '48', date: '2025-12-16', validUntil: null, baseTotal: 93, pricesIncludeVat: false,
  lines: [{ text: 'Cambio de 2 llaves de escuadra por 2 llaves nuevas de la\nmarca grohe, con adaptador para latiguillos.', qty: null, unitPrice: null, amount: 93 }],
};

const draft = (section: 'electricidad' | 'fontaneria', raw: unknown) => {
  const q = Q.normalizeQuote(raw);
  const d = Q.buildQuoteDraft(section, []);
  d.sources = [{ id: 's', fileName: 'a.pdf', provider: q.provider, baseTotal: q.baseTotal, validUntil: q.validUntil, stored: true }];
  d.lines = q.lines.map((l, i) => ({ ...l, id: `l${i}`, sourceId: 's' }));
  return d;
};

test('electricidad: entra tal cual, con cantidades', () => {
  const d = draft('electricidad', ELECTRICIDAD);
  assert.deepEqual(Q.quoteTotals(d), { cost: 2245.9, total: 2245.9 });
  assert.deepEqual(Q.sourceWarnings(d.sources[0], d.lines, '2026-08-30'), []);
  assert.match(Q.sourceWarnings(d.sources[0], d.lines, '2026-12-24')[0], /caducó el 30\/08\/2026/);
  const items = Q.quoteToItems(d);
  assert.deepEqual([items[0].concept, items[0].qty, items[0].price, items[0].total, items[0].pricing], ['Enchufe 2P+TT', 23, 35.6, 818.8, 'quote']);
  assert.equal(docColumns(items).qty, true);
  assert.equal(docColumns(items).measures, false);
});

test('fontanería: texto, importe y 10 %', () => {
  const d = draft('fontaneria', FONTANERIA);
  const items = Q.quoteToItems(d);
  assert.equal(items[0].total, 102.3);
  assert.equal(items[0].pricing, 'total');
  assert.equal(vatSummary(items).total, 123.78);
  assert.equal(docColumns(items).qty, false);
  assert.doesNotMatch(items[0].concept, /\n/);
});

test('mayúsculas a texto normal sin romper siglas', () => {
  for (const [a, b] of [
    ['DOWNLIGHT 12W LED EMPOTRAR', 'Downlight 12W LED empotrar'], ['TOMA RJ 45', 'Toma RJ 45'],
    ['TOMA DE T.V. Y DERIVADOR', 'Toma de T.V. y derivador'], ['INSTALACIÓN CON TUBO PVC', 'Instalación con tubo PVC'],
    ['Punto de luz', 'Punto de luz'],
  ]) assert.equal(Q.sentenceCase(a), b);
});

test('si la lectura no cuadra, avisa', () => {
  const d = draft('electricidad', { ...ELECTRICIDAD, lines: ELECTRICIDAD.lines.slice(1) });
  assert.match(Q.sourceWarnings(d.sources[0], d.lines, '2026-08-01')[0], /suman 1\.427,10 € y el documento pone 2\.245,90 €/);
  // cantidad × precio distinto del importe impreso: manda el importe
  assert.deepEqual(Q.normalizeQuote({ lines: [{ text: 'x', qty: 2, unitPrice: 10, amount: 25 }] }).lines, [{ text: 'x', qty: null, cost: 25 }]);
  for (const bad of [null, 'x', {}, { lines: 'x' }, { lines: [null, {}, { text: '' }] }]) assert.deepEqual(Q.normalizeQuote(bad).lines, []);
});

test('guardar y reabrir', () => {
  const d = draft('fontaneria', FONTANERIA);
  d.margin = 12.5;
  const long = 'Instalación completa de fontanería en baño, '.repeat(12).trim();
  d.lines.push({ id: 'm', text: long, qty: 3, cost: 10 });
  const items = Q.quoteToItems(d);
  assert.ok(items.every(i => i.concept.length <= 300 && i.qty > 0));
  JSON.stringify(items, (_, v) => { assert.notEqual(v, undefined); return v; });
  const back = Q.buildQuoteDraft('fontaneria', items);
  assert.equal(back.margin, 12.5);
  assert.equal(back.lines[1].text, long);
  assert.equal(back.lines[1].sourceId, undefined);
  assert.deepEqual(Q.quoteTotals(back), Q.quoteTotals(d));
  assert.equal(Q.quoteProblems({ ...d, lines: [{ id: 'a', text: 'Dto', qty: null, cost: -5 }, { id: 'b', text: '', qty: null, cost: 1 }] }).length, 2);
});
