import test from 'node:test'; import assert from 'node:assert/strict';
import { tageBis, mhdText, stufe, regale, spruch, bild, esc, istBarcode } from '../custom_components/kuehli/frontend/kuehli.js';
const h = new Date(2026, 11, 31, 23, 30);
test('Tage bis MHD, auch spät abends und über Neujahr', () => { assert.equal(tageBis('2027-01-01', h), 1); assert.equal(tageBis('2026-12-31', h), 0); assert.equal(tageBis('2026-12-29', h), -2); assert.equal(tageBis(null, h), Infinity); });
test('Texte und Stufen', () => { assert.equal(mhdText(-2), 'seit 2 Tagen drüber'); assert.equal(mhdText(1), 'bis morgen'); assert.equal(mhdText(Infinity), 'ohne Datum'); assert.deepEqual([-1, 0, 5, 8, Infinity].map(stufe), ['weg', 'jetzt', 'bald', 'gut', 'gut']); });
test('Bestand je Platz, Ältestes zuerst, Angebrochenes zählt als Packung', () => {
  const e = (id, amount, date, location_id, open = false) => ({ id, product_id: 1, amount, date, location_id, open, size: null });
  const k = regale({ products: [{ id: 1, name: 'Milch', house: null }], stock: [e(1, 2, '2027-01-09', 2), e(2, 0.4, '2027-01-02', 2, true), e(3, 1, null, 3)] }, h);
  assert.equal(k.length, 2); assert.equal(k[0].anzahl, 3); assert.equal(k[0].offen, 0.4); assert.equal(k[0].posten[0].zeile, 2); assert.equal(k[0].tage, 2); assert.equal(k[1].tage, Infinity); assert.equal(k[0].haus, false);
});
test('Verbrauchsdatum warnt anders als MHD', () => { const k = (d) => [{ name: 'X', tage: -1, p: { strict: d === 2 } }]; assert.match(spruch(k(2)).unter, /nicht mehr essen/); assert.match(spruch(k(1)).unter, /noch gut/); });
test('Bilder, Escape, Barcode', () => { assert.equal(bild('Frische Vollmilch'), '🥛'); assert.equal(bild('Backpulver'), ''); assert.equal(bild('Reis'), '🍚'); assert.ok(!esc('<img onerror="x">').includes('<')); assert.ok(istBarcode('4000000000013')); assert.ok(!istBarcode('123')); });
test('Rezeptideen nur, solange alle Zutaten da und essbar sind', async () => {
  const { ideenAus, aufzaehlen } = await import('../custom_components/kuehli/frontend/kuehli.js');
  const k = (id, tage, strict = false) => ({ id, p: { strict }, posten: [{ tage }] });
  const z = { attributes: { gruppen: [{ namen: ['A'], ideen: [{ key: 'x', ids: [1, 2] }, { key: 'y', ids: [1] }] }] } };
  const key = (karten) => ideenAus(z, karten).flatMap((g) => g.ideen.map((i) => i.key)).join('');
  assert.equal(key([k(1, 1), k(2, 9)]), 'xy'); assert.equal(key([k(1, 1)]), 'y'); assert.equal(key([k(1, -1, true)]), ''); assert.equal(key([k(1, -2)]), 'y');
  assert.equal(ideenAus(z, [k(1, 1), k(2, 9)], new Set(['x']))[0].ideen.length, 1); assert.deepEqual(ideenAus(z, [k(1, 1)], new Set(['y'])), []);
  assert.deepEqual(ideenAus(undefined, []), []); assert.deepEqual(ideenAus({ attributes: {} }, []), []);
  assert.equal(aufzaehlen(['a', 'b', 'c']), 'a, b und c');
});
test('Einkaufszettel: Zeile für die Karte', async () => {
  const { zettelStand } = await import('../custom_components/kuehli/frontend/kuehli.js');
  const i = (summary, status = 'needs_action') => ({ summary, status });
  assert.equal(zettelStand([i('Milch')]).titel, '1 Sache auf dem Einkaufszettel');
  const s = zettelStand([i('Milch'), i('Eier'), i('Nutella', 'completed')]);
  assert.equal(s.titel, '2 Sachen auf dem Einkaufszettel'); assert.equal(s.unter, 'Milch, Eier'); assert.equal(s.fertig.length, 1);
  assert.equal(zettelStand(undefined).titel, 'Einkaufszettel');
});
test('Packungsgrößen lesen, zusammenzählen, vom Namen trennen', async () => {
  const { groesse, mengeText, inhalt, trenne, packungen, letzte } = await import('../custom_components/kuehli/frontend/kuehli.js');
  assert.deepEqual(['450 g', '1,5 l', '1.5L', '400 g e', '70 cl', '1.000 g', '10 Stück'].map((t) => { const g = groesse(t); return mengeText(g.wert, g.art); }), ['450 g', '1,5 l', '1,5 l', '400 g', '700 ml', '1 kg', '10 Stück']);
  for (const t of ['', '-', null, 'viel', '0 g', '6 x 1 l', '12 graue']) assert.equal(groesse(t), null);
  const p = (menge, notiz) => ({ menge, notiz });
  assert.equal(inhalt([p(1, '825 g'), p(2, '400 g')]), '1,63 kg'); assert.equal(inhalt([p(0.4, '1 l'), p(1, '')]), 'mind. 400 ml'); assert.equal(inhalt([p(3, ''), p(1, '-')]), '');
  assert.deepEqual(trenne('Nutella 750g'), { name: 'Nutella', groesse: '750 g' }); assert.deepEqual(trenne('fettarme H-Milch (1.5%)'), { name: 'fettarme H-Milch (1.5%)', groesse: '' }); assert.equal(trenne('Milch (1 l)').name, 'Milch'); assert.equal(trenne('Weizenmehl 405').groesse, '');
  assert.equal(packungen(1.4), 2); assert.equal(packungen(3), 3); assert.ok(Math.abs(letzte(1.4) - 0.4) < 1e-9); assert.equal(letzte(2), 1);
});
test('Suche: mehrere Wörter, Umlaute in jeder Schreibweise', async () => {
  const { passt } = await import('../custom_components/kuehli/frontend/kuehli.js');
  for (const q of ['soßen', 'sossenbinder', 'binder hell', '', 'Hell SOß']) assert.ok(passt('Soßenbinder hell', q), q);
  for (const q of ['öl', 'oel', 'ol']) assert.ok(passt('Sonnenblumenöl', q), q); assert.ok(!passt('Soßenbinder hell', 'dunkel'));
});
test('Wohin gehört was: gekühlt, gefroren, Schrank, Bad, Haushalt', async () => {
  const { platzFuer, istHaus, bild } = await import('../custom_components/kuehli/frontend/kuehli.js');
  const o = [{ id: 2, name: 'Kühlschrank' }, { id: 3, name: 'Gefrierschrank' }, { id: 4, name: 'Vorratsschrank' }];
  const wo = (n, l = o) => { const p = platzFuer(n, l); return p.ort || p.neu; };
  for (const n of ['TK Brötchen', 'TK-Aufbackbrötchen', 'Tiefkühl Erbsen', 'Pizza Salami', 'Vanille Eis', 'Pommes', 'Rahmspinat']) assert.equal(wo(n), 3, n);
  for (const n of ['Aufbackbrötchen', 'fettarme H-Milch (1.5%)', 'Milchschokolade', 'Butterkekse', 'Thunfisch in Öl', 'Paprikapulver', 'Pizzagewürz', 'Weizenmehl 405', 'Rotkohl Apfelrotkohl', 'Wachs- Brechbohnen', 'Jasminreis', 'Meersalz', 'Soßenbinder hell', 'Pfirsichschnitten', 'Nutella']) assert.equal(wo(n), 4, n);
  for (const n of ['Frische Brötchen', 'Frische Vollmilch', 'Hackfleisch', 'Gouda', 'Eier', 'Erdbeeren', 'Knack & Back Brötchen', 'Reibekäse']) assert.equal(wo(n), 2, n);
  for (const n of ['Toilettenpapier', 'Kokos Shampoo', 'Zahnpasta', 'Windeln Größe 4', 'Pampers', 'Feuchttücher', 'Pflaster']) assert.equal(wo(n), 'Bad', n);
  for (const n of ['Taschentücher', 'Batterien AA', 'Katzenfutter Huhn', 'Zitronenreiniger', 'Müllbeutel', 'Staubsaugerbeutel', 'Druckerpatrone schwarz', 'Kerzen', 'Wasserfilter', 'Grillkohle']) { assert.equal(wo(n), 'Haushalt', n); assert.ok(istHaus({ name: n })); }
  assert.equal(wo('Batterien AA', [...o, { id: 7, name: 'Abstellraum' }]), 7); assert.equal(wo('Dings'), '');
  for (const n of ['Eier', 'Bunter Pfeffer', 'Petersilie', 'Backpulver', 'Deutsche Markenbutter', 'Milch']) assert.ok(!istHaus({ name: n }), n);
  assert.ok(!istHaus({ name: 'Batterien', house: false })); assert.ok(istHaus({ name: 'Dings', house: true })); assert.ok(istHaus({ name: 'Batterien', house: null }));
  assert.equal(bild('Katzenfutter Huhn'), '🐱'); assert.equal(bild('Kokos Shampoo'), '🧴');
});
test('Suche per EAN, auch angefangen und mit führender Null; Kühli weiß, was er meint', async () => {
  const { idsZuCode, fundort } = await import('../custom_components/kuehli/frontend/kuehli.js');
  const c = [{ product_id: 1, code: '4000000000013' }, { product_id: 2, code: '0012345678905' }];
  assert.deepEqual(idsZuCode('4000000000013', c), [1]); assert.deepEqual(idsZuCode('0013', c), [1]); assert.deepEqual(idsZuCode('012345678905', c), [2]); assert.deepEqual(idsZuCode('405', c), []); assert.deepEqual(idsZuCode('Milch', c), []);
  const k = (name, tage, ort = 2) => ({ key: name, name, tage, ort, anzahl: 1, posten: [], p: { strict: false } });
  assert.deepEqual(spruch([k('A', -2), k('B', -1), k('C', 1)]).meint.map((x) => x.name), ['A', 'B']); assert.deepEqual(spruch([k('C', 1), k('D', 9)]).meint.map((x) => x.name), ['C']); assert.equal(spruch([k('D', 9)]).meint.length, 1); assert.equal(spruch([]).meint, undefined);
  assert.equal(fundort([k('Batterien', Infinity, 3)], [{ id: 3, name: 'Abstellraum' }]).text, 'Batterien: Abstellraum.'); assert.equal(fundort([], []), null);
});
