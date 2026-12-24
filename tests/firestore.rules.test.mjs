// Pruebas de firestore.rules contra el emulador, por su API REST (sin dependencias).
// Se lanzan con `npm run test:rules` (necesita Java 21).
import test from 'node:test';
import assert from 'node:assert/strict';

const HOST = process.env.FIRESTORE_EMULATOR_HOST;
assert.ok(HOST, 'Lánzalo con npm run test:rules');
const PROJECT = 'demo-erkiale';
const BASE = `http://${HOST}/v1/projects/${PROJECT}/databases/(default)/documents`;

const ADMIN = 'jose.erquiaga@gmail.com';
const USER = 'milnelas77@gmail.com';
const STRANGER = 'otra.persona@gmail.com';

const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
// El emulador acepta tokens sin firmar.
function token(email) {
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({
    iss: `https://securetoken.google.com/${PROJECT}`, aud: PROJECT,
    sub: email, user_id: email, email, email_verified: true,
    iat: now, exp: now + 3600, auth_time: now,
    firebase: { sign_in_provider: 'google.com', identities: {} },
  })}.`;
}

const encode = v =>
  typeof v === 'string' ? { stringValue: v }
  : typeof v === 'number' ? { doubleValue: v }
  : Buffer.isBuffer(v) ? { bytesValue: v.toString('base64') }
  : assert.fail(`tipo no previsto: ${typeof v}`);

async function call(method, path, bearer, data) {
  const res = await fetch(`${BASE}/${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(bearer && { authorization: `Bearer ${bearer}` }) },
    body: data && JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, encode(v)])) }),
  });
  await res.text();
  return res.status;
}

const as = email => email && token(email);
const write = (email, path, data) => call('PATCH', path, as(email), data);
const read = (email, path) => call('GET', path, as(email));
const remove = (email, path) => call('DELETE', path, as(email));
// "owner" se salta las reglas: solo para preparar datos.
const seed = async (path, data) => assert.equal(await call('PATCH', path, 'owner', data), 200);

const PROJECT_DOC = { name: 'Obra', status: 'En curso', ownerId: 'u1' };
const ITEM = { concept: 'Alicatado', qty: 1, unit: 'ud', price: 10, total: 10 };
const PDF = { section: 'fontaneria', fileName: 'f.pdf', mimeType: 'application/pdf', content: Buffer.from('%PDF') };
const EXPENSE = { concept: 'Cemento', date: '2026-12-24', provider: 'X', tipo: 'material', total: 5, paymentMethod: 'tarjeta' };
const CLIENT = { name: 'Ana', cif: '', address: '', email: '', phone: '' };
const EVENT = { projectId: 'erkiale', type: 'planning', task: 'Visita', startDate: '2026-12-24' };

const DOCS = {
  'projects/p1': PROJECT_DOC,
  'projects/p1/budget_items/a': ITEM,
  'projects/p1/invoice_items/a': ITEM,
  'projects/p1/source_pdfs/a': PDF,
  'projects/p1/expense_items/a': EXPENSE,
  'clients/a': CLIENT,
  'company_expenses/a': EXPENSE,
  'calendar_events/a': EVENT,
  'settings/works': { nota: 'x' },
};

for (const [path, data] of Object.entries(DOCS)) {
  test(`${path}: solo entran las cuentas de la app`, async () => {
    await seed(path, data);
    for (const who of [null, STRANGER]) {
      assert.equal(await read(who, path), 403, `lectura de ${who}`);
      assert.equal(await write(who, `${path}-nuevo`, data), 403, `alta de ${who}`);
      assert.equal(await remove(who, path), 403, `borrado de ${who}`);
    }
    for (const who of [ADMIN, USER]) {
      assert.equal(await read(who, path), 200, `lectura de ${who}`);
      assert.equal(await write(who, `${path}-${who === ADMIN ? 'admin' : 'user'}`, data), 200, `alta de ${who}`);
    }
    assert.equal(await remove(USER, path), 200);
  });
}

test('los datos mal formados se rechazan', async () => {
  const bad = {
    'projects/x1': { ...PROJECT_DOC, status: 'Otro' },
    'projects/x1/budget_items/a': { ...ITEM, total: -1 },
    'projects/x1/invoice_items/a': { ...ITEM, qty: 0 },
    'projects/x1/expense_items/a': { ...EXPENSE, paymentMethod: 'trueque' },
    'projects/x1/source_pdfs/a': { ...PDF, mimeType: 'text/html' },
    'clients/x1': { name: 'Ana' },
    'calendar_events/x1': { ...EVENT, type: 'otro' },
  };
  for (const [path, data] of Object.entries(bad)) assert.equal(await write(USER, path, data), 403, path);
});

test('no se puede cambiar el dueño de una obra', async () => {
  await seed('projects/p2', PROJECT_DOC);
  assert.equal(await write(USER, 'projects/p2', { ...PROJECT_DOC, name: 'Otra' }), 200);
  assert.equal(await write(USER, 'projects/p2', { ...PROJECT_DOC, ownerId: 'u2' }), 403);
});

test('un PDF original no se modifica, solo se añade o se borra', async () => {
  await seed('projects/p3/source_pdfs/a', PDF);
  assert.equal(await write(USER, 'projects/p3/source_pdfs/a', { ...PDF, fileName: 'otro.pdf' }), 403);
});

test('gremios: todos crean, solo el administrador cambia o borra', async () => {
  const g = { name: 'Albañilería', order: 1 };
  assert.equal(await write(USER, 'guilds/g1', g), 200);
  assert.equal(await write(USER, 'guilds/g1', { ...g, order: 2 }), 403);
  assert.equal(await remove(USER, 'guilds/g1'), 403);
  assert.equal(await write(ADMIN, 'guilds/g1', { ...g, order: 2 }), 200);
  assert.equal(await remove(ADMIN, 'guilds/g1'), 200);
});

test('lo que no está previsto queda cerrado', async () => {
  assert.equal(await write(ADMIN, 'otra_coleccion/a', { x: 'y' }), 403);
  assert.equal(await read(ADMIN, 'otra_coleccion/a'), 403);
});
