import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as k from '../custom_components/kuehli/frontend/kuehli.js';
const quelle = (n) => fs.readFileSync(new URL(`../custom_components/kuehli/${n}`, import.meta.url), 'utf8');
const js = quelle('frontend/kuehli.js');
const en = (fn) => { k.setzeSprache('en'); try { return fn(); } finally { k.setzeSprache('de'); } };
/** Alle T`…` herauslesen, auch verschachtelte; eingesetzte Werte werden zu {} */
function texte(s) {
  const out = [];
  for (let i = s.indexOf('T`'); i >= 0; i = s.indexOf('T`', i + 2)) {
    if (/[\w$]/.test(s[i - 1]) || s[i + 2] === '…') continue;
    let t = '', j = i + 2;
    while (s[j] !== '`') {
      if (s[j] === '$' && s[j + 1] === '{') { let tiefe = 1; j += 2; while (tiefe) { if (s[j] === '{') tiefe++; if (s[j] === '}') tiefe--; j++; } t += '{}'; } else t += s[j++];
    }
    out.push(t);
  }
  return [...new Set(out)];
}
test('Jeder Text hat eine Übersetzung, und keine ist übrig', () => {
  const t = texte(js), py = ['pantry.py', 'websocket.py'].map(quelle).join('\n');
  const fehler = [...py.matchAll(/(?:PantryError\(|_find\([^"]*"\w+", \w+, )f?"([^"]+)"/g)].map((m) => m[1].replace(/\{[^}]+\}/g, '{}'));
  assert.ok(t.length > 150 && fehler.length > 15, `${t.length} ${fehler.length}`);
  assert.deepEqual([...t, ...fehler].filter((x) => !(x in k.EN)), []);
  assert.deepEqual(Object.keys(k.EN).filter((x) => !t.includes(x) && !fehler.includes(x)), []);
  for (const [a, b] of Object.entries(k.EN)) assert.equal(a.split('{}').length, b.split('{}').length, a);
});
test('Kein deutscher Text außerhalb von T', () => {
  const rest = js.replace(/export const EN = \{[\s\S]*?\n\};/, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/^const (BAD|HAUSHALT|TK|HALTBAR|FRISCH) = .*$/gm, '').replace(/const BILDER = \[[\s\S]*?\n\];/, '').replace(/T`/g, '\u0001');
  const html = [...rest.matchAll(/(?<=[>}])[^<>{}`$\u0001\n]*\p{L}{3,}[^<>{}`$\u0001\n]*(?=<)/gu)].map((m) => m[0]).filter((x) => !/[=;()]/.test(x));
  assert.deepEqual(html.filter((x) => x !== 'Kühli' && x.trim() !== 'Barcode' && !/^ \w+\.\w+ $/.test(x)), []);
});
test('Englisch: Daten, Mengen, Sprüche', () => en(() => {
  assert.deepEqual([-2, -1, 0, 1, 4, 20, 90, 900, Infinity].map((n) => k.mhdText(n)), ['expired 2 days ago', 'expired yesterday', 'today only', 'until tomorrow', '4 days left', '3 weeks left', '3 months left', 'keeps long', 'no date']);
  assert.equal(k.mhdText(-2, true), '2 days over'); assert.equal(k.mhdText(4, true), '4 days');
  assert.equal(k.mengeText(1500, 'ml'), '1.5 l'); assert.equal(k.mengeText(10, 'st'), '10 pcs'); assert.equal(k.mengeFest(1500, 'ml'), '1,5 l'); assert.equal(k.mengeFest(10, 'st'), '10 Stück'); assert.equal(k.mengeText(1500, 'ml'), '1.5 l');
  assert.deepEqual(k.groesse('10 pcs'), { art: 'st', wert: 10 }); assert.deepEqual(k.groesse('1,000 g'), { art: 'g', wert: 1000 }); assert.deepEqual(k.groesse('0.5 kg'), { art: 'g', wert: 500 });
  const c = (name, tage) => ({ key: name, name, tage, ort: 1, anzahl: 1, posten: [], p: { strict: false } });
  assert.equal(k.spruch([c('Yoghurt', -2)]).text, 'Yoghurt expired 2 days ago.'); assert.equal(k.spruch([c('Milk', 1), c('Eggs', 2)]).unter, 'And one more item within two days.');
  assert.equal(k.zettelStand([{ summary: 'x', status: 'needs_action' }]).titel, '1 item on the shopping list'); assert.equal(k.aufzaehlen(['a', 'b', 'c']), 'a, b and c');
  assert.equal(k.meldung('So viel ist nicht mehr da.'), 'There is not that much left.'); assert.equal(k.meldung('Milk gibt es schon.'), 'Milk already exists.'); assert.equal(k.meldung('Anderes'), 'Anderes');
}));
test('Sprache: de-Varianten deutsch, sonst englisch', () => { for (const [l, x] of [['de', 'ohne Datum'], ['de-CH', 'ohne Datum'], ['gsw', 'ohne Datum'], ['en-GB', 'no date'], ['fr', 'no date'], [undefined, 'ohne Datum']]) { k.setzeSprache(l); assert.equal(k.mhdText(Infinity), x); } k.setzeSprache('de'); });
test('Englische Namen bekommen Platz und Bild', () => en(() => {
  const o = [{ id: 1, name: 'Fridge' }, { id: 2, name: 'Freezer' }, { id: 3, name: 'Pantry' }], wo = (n) => { const p = k.platzFuer(n, o); return p.ort || p.neu; };
  for (const n of ['Milk', 'Yoghurt', 'Cheddar cheese', 'Eggs', 'Ground beef', 'Bell pepper', 'Ham', 'Chicken breast', 'Cream cheese']) assert.equal(wo(n), 1, n);
  for (const n of ['Frozen peas', 'Ice cream', 'Pizza', 'Fish fingers']) assert.equal(wo(n), 2, n);
  for (const n of ['Peanut butter', 'Rice', 'Canned tomatoes', 'Tomato sauce', 'Black pepper', 'UHT milk', 'Milk chocolate', 'Coconut milk', 'Flour', 'Olive oil', 'Spaghetti']) assert.equal(wo(n), 3, n);
  for (const n of ['Toilet paper', 'Diapers size 4', 'Toothpaste', 'Shampoo', 'Soap']) { assert.equal(wo(n), 'Bathroom', n); assert.ok(k.istHaus({ name: n })); }
  for (const n of ['AA batteries', 'Dish soap', 'Dishwasher tabs', 'Cat food', 'Garbage bags', 'Light bulb']) { assert.equal(wo(n), 'Household', n); assert.ok(k.istHaus({ name: n })); }
  for (const [n, b] of [['Milk', '🥛'], ['Eggs', '🥚'], ['Peanut butter', '🥜'], ['Diapers size 4', '👶'], ['AA batteries', '🔋'], ['Ground beef', '🥩'], ['Olive oil', '🫒'], ['Steak', '🥩'], ['Canned tomatoes', '🍅'], ['Dish soap', '🧼']]) assert.equal(k.bild(n), b, n);
}));
