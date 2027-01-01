// Prüft Kühli in einem echten, leeren Home Assistant (vorher: tests/ha.sh start)
import assert from 'node:assert/strict'; import fs from 'node:fs'; import { randomBytes } from 'node:crypto';
const URL_ = 'http://localhost:8199', DATEI = new URL('../.ha-test/zugang.json', import.meta.url), client_id = `${URL_}/`;
const post = async (pfad, body, token) => { const r = await fetch(URL_ + pfad, { method: 'POST', headers: { ...(body instanceof URLSearchParams ? {} : { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) }, body: body instanceof URLSearchParams ? body : JSON.stringify(body) }); if (!r.ok) throw new Error(`${pfad}: ${r.status} ${await r.text()}`); return r.json().catch(() => null); };
const tausche = (x) => post('/auth/token', new URLSearchParams({ client_id, ...x }));
let z = fs.existsSync(DATEI) && JSON.parse(fs.readFileSync(DATEI));
if (!z) {
  z = { username: 'test', password: randomBytes(12).toString('hex') };
  const { auth_code } = await post('/api/onboarding/users', { ...z, name: 'Test', client_id, language: 'de' });
  const t = await tausche({ grant_type: 'authorization_code', code: auth_code }); z.refresh_token = t.refresh_token;
  for (const s of ['core_config', 'analytics']) await post(`/api/onboarding/${s}`, {}, t.access_token);
  await post('/api/onboarding/integration', { client_id, redirect_uri: client_id }, t.access_token);
  fs.writeFileSync(DATEI, JSON.stringify(z));
}
const { access_token: token } = await tausche({ grant_type: 'refresh_token', refresh_token: z.refresh_token });
const api = async (m, p, b) => (await fetch(URL_ + p, { method: m, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: b && JSON.stringify(b) })).json();
const ws = new WebSocket(`${URL_.replace('http', 'ws')}/api/websocket`), warten = new Map(); let nr = 0, stand, stände = 0;
await new Promise((ok, nein) => { ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.type === 'auth_required') ws.send(JSON.stringify({ type: 'auth', access_token: token })); else if (m.type === 'auth_ok') ok(); else if (m.type === 'auth_invalid') nein(new Error('Anmeldung')); else if (m.type === 'event') { stand = m.event; stände++; } else if (m.type === 'result') { const [a, b] = warten.get(m.id); m.success ? a(m.result) : b(Object.assign(new Error(m.error.message), m.error)); } }; });
const ruf = (type, d) => new Promise((a, b) => { const id = ++nr; warten.set(id, [a, b]); ws.send(JSON.stringify({ id, type, ...d })); });
const k = (was, d) => ruf(`kuehli/${was}`, d), pause = (ms) => new Promise((r) => setTimeout(r, ms));
const scheitert = (p, text) => assert.rejects(p, (e) => (assert.match(e.message, text), true));

const einträge = async () => (await ruf('config_entries/get', { domain: 'kuehli' }));
for (const e of await einträge()) await api('DELETE', `/api/config/config_entries/entry/${e.entry_id}`);
const flow = await api('POST', '/api/config/config_entries/flow', { handler: 'kuehli' });
assert.equal((await api('POST', `/api/config/config_entries/flow/${flow.flow_id}`, {})).type, 'create_entry');
assert.equal((await api('POST', '/api/config/config_entries/flow', { handler: 'kuehli' })).reason, 'single_instance_allowed');
const [eintrag] = await einträge(); assert.equal(eintrag.state, 'loaded');
await ruf('kuehli/subscribe'); await pause(100); assert.equal(stand.locations.length, 3);
const liste = stand.config.list; assert.ok(liste.startsWith('todo.'));
const zettel = async (l = liste) => (await ruf('todo/item/list', { entity_id: l })).items.map((i) => `${i.summary}:${i.status}`);
const todo = (service, service_data, l = liste) => ruf('call_service', { domain: 'todo', service, service_data, target: { entity_id: l } });
assert.ok((await ruf('get_panels')).kuehli);

// Einräumen hakt den Zettel ab, Rückgängig macht beides zurück
await todo('add_item', { item: 'milch' });
let r = await k('add', { name: 'Milch', amount: 2, date: '2027-01-03', location_id: 1, size: '1 l', code: '4000000000013', keep: true, house: false });
assert.deepEqual(r.checked, ['Milch']); assert.deepEqual(await zettel(), ['milch:completed']); assert.equal(stand.stock[0].amount, 2);
await k('undo', { tx: r.tx }); assert.deepEqual(await zettel(), ['milch:needs_action']); assert.equal(stand.stock.length, 0);
r = await k('add', { name: 'Milch', amount: 1, date: '2027-01-03', location_id: 1, size: '1 l' });
// Letzte Packung weg: wieder auf den Zettel, Erledigtes wird offen statt doppelt
const e = stand.stock[0].id; r = await k('book', { steps: [{ op: 'consume', entry: e }] });
assert.deepEqual(r.listed, ['Milch']); assert.deepEqual(await zettel(), ['milch:needs_action']);
await k('undo', { tx: r.tx }); assert.equal(stand.stock[0].amount, 1); assert.deepEqual(await zettel(), []);
// Zwei Geräte gleichzeitig: nur eine Buchung gewinnt
const beide = await Promise.allSettled([1, 2].map(() => k('book', { steps: [{ op: 'consume', entry: e }] })));
assert.deepEqual(beide.map((x) => x.status).sort(), ['fulfilled', 'rejected']);
// Unsinn wird abgelehnt
for (const d of [{ name: '', amount: 1, date: null, location_id: 1 }, { name: 'x', amount: 0, date: null, location_id: 1 }, { name: 'x', amount: 1, date: '2027-02-30', location_id: 1 }, { name: 'x', amount: 1, date: null, location_id: 1, code: '12' }, { name: 'x', amount: true, date: null, location_id: 1 }]) await assert.rejects(k('add', d), { code: 'invalid_format' });
await scheitert(k('add', { name: 'x', amount: 1, date: null, location_id: 99 }), /Platz gibt es nicht/);
await scheitert(k('load', { data: { products: [], locations: [], barcodes: [], stock: [] } }), /schon ein Vorrat/);
// Sensor und Eingabe über die Oberfläche von HA
const heute = new Date(); const tag = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
await k('add', { name: 'Hack', amount: 1, date: tag(1), location_id: 1, strict: true }); await k('add', { name: 'Batterien', amount: 1, date: null, location: 'Keller', house: true }); await pause(200);
const states = await api('GET', '/api/states'), s = states.find((x) => x.entity_id.startsWith('sensor.kuhli')); assert.equal(s.state, '1'); assert.equal(s.attributes.items[0].name, 'Hack');
assert.equal(stand.locations.at(-1).name, 'Keller');
// Andere Einkaufsliste wählen, offene Karten bekommen das mit
const lf = await api('POST', '/api/config/config_entries/flow', { handler: 'local_todo' }); await api('POST', `/api/config/config_entries/flow/${lf.flow_id}`, { todo_list_name: `Zweite ${Date.now()}` }); await pause(500);
const andere = (await api('GET', '/api/states')).findLast((x) => x.entity_id.startsWith('todo.zweite')).entity_id;
let of = await api('POST', '/api/config/config_entries/options/flow', { handler: eintrag.entry_id }); await api('POST', `/api/config/config_entries/options/flow/${of.flow_id}`, { shopping_list: andere }); await pause(1500);
assert.equal(stand.config.list, andere); assert.equal(stand.stock.length, 2, 'Vorrat überlebt das Neuladen');
await k('update_product', { product_id: stand.products.find((p) => p.name === 'Hack').id, min: 1 });
r = await k('book', { steps: [{ op: 'consume', entry: stand.stock[0].id }] }); assert.deepEqual(r.listed, ['Hack']); assert.deepEqual(await zettel(andere), ['Hack:needs_action']);
// Liste weg: Buchung gilt trotzdem
for (const x of await ruf('config_entries/get', { domain: 'local_todo' })) await api('DELETE', `/api/config/config_entries/entry/${x.entry_id}`);
r = await k('add', { name: 'Reis', amount: 1, date: null, location_id: 3 }); assert.equal(r.list_error, true); assert.equal(stand.stock.length, 2);
of = await api('POST', '/api/config/config_entries/options/flow', { handler: eintrag.entry_id }); await api('POST', `/api/config/config_entries/options/flow/${of.flow_id}`, {}); await pause(1500); assert.equal(stand.config.list, liste);
// Entfernen: offene Karten erfahren es, der Vorrat ist danach weg, neu einrichten geht
await api('DELETE', `/api/config/config_entries/entry/${eintrag.entry_id}`); await pause(300); assert.match(stand.error, /nicht eingerichtet/);
const f2 = await api('POST', '/api/config/config_entries/flow', { handler: 'kuehli' }); await api('POST', `/api/config/config_entries/flow/${f2.flow_id}`, {}); await pause(300);
assert.equal(stand.error, undefined); assert.equal(stand.stock.length, 0);
console.log('alles in Ordnung,', stände, 'Stände empfangen'); ws.close();
