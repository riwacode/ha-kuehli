/* Kühli: Karte und Seite für den Vorrat. Die Daten liegen in der Integration „kuehli“. */
export const VERSION = '1.0.0';
const NIE = 'nie'; // im Formular: bewusst ohne Datum
const HTML = typeof HTMLElement === 'undefined' ? class {} : HTMLElement;

/* ---------- reine Logik (getestet in tests/) ---------- */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const plusTage = (n, jetzt = new Date()) => iso(new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() + n));
export const tageBis = (datum, jetzt = new Date()) => {
  if (!datum) return Infinity;
  const [j, m, t] = datum.slice(0, 10).split('-').map(Number);
  return Math.round((Date.UTC(j, m - 1, t) - Date.UTC(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate())) / 864e5);
};
export const mhdText = (n) => n === Infinity ? 'ohne Datum' : n < -1 ? `seit ${-n} Tagen drüber` : n === -1 ? 'seit gestern drüber'
  : n === 0 ? 'nur noch heute' : n === 1 ? 'bis morgen' : n < 14 ? `noch ${n} Tage` : n < 60 ? `noch ${Math.round(n / 7)} Wochen`
  : n < 700 ? `noch ${Math.round(n / 30.4)} Monate` : 'noch lange';
export const stufe = (n) => n < 0 ? 'weg' : n <= 2 ? 'jetzt' : n <= 7 ? 'bald' : 'gut';
export const zahl = (n) => Number(n).toLocaleString('de-DE', { maximumFractionDigits: 2 });
export const istBarcode = (s) => /^\d{8,14}$/.test(String(s).trim());
/* Packungsgröße am Posten („450 g“). Gerechnet wird in g, ml oder Stück. */
export const KEINE = '-'; // Artikel ohne sinnvolle Größe, nicht mehr danach fragen
const EINHEIT = { g: ['g', 1], kg: ['g', 1000], ml: ['ml', 1], cl: ['ml', 10], l: ['ml', 1000], 'stück': ['st', 1], stk: ['st', 1] };
export const wertVon = (s) => { const t = String(s ?? '').trim(); return /^\d+(?:[.,]\d+)?$/.test(t) ? Number(t.replace(',', '.')) : NaN; };
export function groesse(text) {
  const m = String(text ?? '').trim().match(/^(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|l|stück|stk)\b\.?\s*e?$/i);
  if (!m) return null;
  const [art, mal] = EINHEIT[m[2].toLowerCase()];
  const wert = (mal === 1 && /^\d{1,3}\.\d{3}$/.test(m[1]) ? Number(m[1].replace('.', '')) : wertVon(m[1])) * mal;
  return wert > 0 ? { art, wert } : null;
}
export const mengeText = (wert, art) => art === 'st' ? `${zahl(Math.round(wert * 10) / 10)} Stück`
  : Math.round(wert) >= 1000 ? `${zahl(wert / 1000)} ${art === 'g' ? 'kg' : 'l'}` : `${zahl(Math.round(wert))} ${art}`;
/* „Nutella 450 g“ → Name und Größe getrennt, sonst entsteht je Größe ein eigener Artikel */
export function trenne(name) {
  const m = String(name).trim().match(/^(.*?\S)[\s,(]+(\d+(?:[.,]\d+)?\s*(?:kg|g|ml|cl|l))\)?$/i), g = m && groesse(m[2]);
  return g ? { name: m[1].replace(/[\s,(]+$/, ''), groesse: mengeText(g.wert, g.art) } : { name: String(name).trim(), groesse: '' };
}
/* Angebrochenes zählt als Packung: 1,4 = eine volle und eine mit 40 % */
export const packungen = (n) => Math.ceil(n - 0.001);
export const letzte = (n) => n - (packungen(n) - 1);
/** Gesamtmenge mehrerer Posten; Posten ohne Größe machen daraus ein „mind.“ */
export function inhalt(posten) {
  const s = {}; let ohne = 0;
  for (const p of posten) { const g = groesse(p.notiz); if (g) s[g.art] = (s[g.art] || 0) + g.wert * p.menge; else ohne++; }
  const t = Object.entries(s).map(([a, w]) => mengeText(w, a)).join(' + ');
  return t && ohne ? `mind. ${t}` : t;
}
const gleich = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();

const BILDER = [
  [/windel|pampers|wickelunterlage|babypuder/, '👶'], [/feuchtt(ü|ue)ch|wischt(ü|ue)ch/, '🧻'], [/pflaster|verband/, '🩹'], [/\bkerzen?\b|teelicht/, '🕯️'], [/druckerpatrone|\btoner\b/, '🖨️'], [/grillkohle|brikett|anz(ü|ue)nder|feuerzeug|streichh/, '🔥'], [/staubsaugerbeutel/, '🗑️'],
  [/katze|katzen|kitten/, '🐱'], [/toilettenpapier|klopapier|k(ü|ue)chenrolle|k(ü|ue)chenpapier|taschent(ü|ue)ch|kosmetikt(ü|ue)ch|serviette/, '🧻'], [/batterie|akku|knopfzelle/, '🔋'], [/zahn(b(ü|ue)rste|pasta|creme|seide)|mundsp/, '🪥'],
  [/shampoo|duschgel|sp(ü|ue)lung|bodylotion|handcreme|deo\b|sonnencreme/, '🧴'], [/waschmittel|weichsp/, '🧺'], [/seife|reiniger|sp(ü|ue)lmittel|sp(ü|ue)l(maschinen)?tabs|schwamm|klarsp/, '🧼'], [/m(ü|ue)llbeutel|m(ü|ue)lls(ä|ae)ck/, '🗑️'], [/gl(ü|ue)hbirne|leuchtmittel/, '💡'],
  [/hafer.?milch|milch|kakao/, '🥛'], [/butter|margarine/, '🧈'], [/k(ä|ae)se|gouda|mozzarella|feta|parmesan/, '🧀'], [/joghurt|jogurt|quark|skyr|pudding/, '🥣'],
  [/pommes|fritten/, '🍟'], [/pizza/, '🍕'], [/kartoffel|kn(ö|oe)del/, '🥔'], [/\beis\b|speiseeis|eiscreme/, '🍨'], [/\beier?\b/, '🥚'],
  [/h(ä|ae)hn|huhn|pute|chicken|nugget/, '🍗'], [/hack|steak|rind|schwein|gulasch|fleisch/, '🥩'], [/speck|bacon|schinken|salami|aufschnitt|wurst|w(ü|ue)rst/, '🥓'],
  [/lachs|fisch|thun/, '🐟'], [/garnele|shrimp/, '🍤'], [/toast|brot(?!aufstrich)/, '🍞'], [/br(ö|oe)tchen|baguette/, '🥖'], [/nudel|spaghetti|pasta|penne|fusilli|lasagne/, '🍝'],
  [/reis/, '🍚'], [/apfelmus|apfel|(ä|ae)pfel/, '🍎'], [/banane/, '🍌'], [/zitrone|limette/, '🍋'], [/orange|mandarine/, '🍊'], [/erdbeer|marmelade|konfit/, '🍓'], [/traube/, '🍇'], [/beere/, '🫐'],
  [/tomate|ketchup|passata/, '🍅'], [/gurke/, '🥒'], [/paprika/, '🫑'], [/karotte|m(ö|oe)hre/, '🥕'], [/zwiebel/, '🧅'], [/knoblauch/, '🧄'], [/salat|spinat|kohl/, '🥬'], [/brokkoli/, '🥦'], [/mais/, '🌽'], [/pilz|champignon/, '🍄'], [/bohne|erbse|linse/, '🫘'],
  [/schoko|nutella|nuss-nougat/, '🍫'], [/keks|pl(ä|ae)tzchen/, '🍪'], [/honig/, '🍯'], [/mehl|m(ü|ue)sli|hafer|cornflakes/, '🌾'], [/salz|gew(ü|ue)rz|zucker/, '🧂'], [/kaffee/, '☕'], [/tee\b/, '🍵'],
  [/saft|schorle/, '🧃'], [/cola|limo|wasser|fanta|sprite|energy/, '🥤'], [/bier/, '🍺'], [/wein|sekt/, '🍷'], [/suppe|eintopf|br(ü|ue)he/, '🍲'], [/dose|konserve/, '🥫'], [/(ö|oe)l\b|essig/, '🫒'], [/chips|snack/, '🍿'],
];
export const bild = (name) => BILDER.find(([r]) => r.test(String(name).toLowerCase()))?.[1] || '';

const glatt = (t) => String(t).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** Alle Suchwörter müssen vorkommen, Umlaute auch als ae/oe/ue oder ohne Punkte */
export const passt = (name, suche) => {
  const n = glatt(name), kurz = glatt(String(name).normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
  return glatt(suche).split(/\s+/).filter(Boolean).every((w) => n.includes(w) || kurz.includes(w));
};

/* ---------- Wohin gehört was? ---------- */
const BAD = /windel|pampers|wickelunterlage|feuchtt(ü|ue)ch|babypuder|\bseife|\bpflaster|verband|kontaktlinsen|toilettenpapier|klopapier|shampoo|duschgel|duschbad|haarsp(ü|ue)lung|bodylotion|zahn(b(ü|ue)rste|pasta|creme|seide)|mundsp(ü|ue)l|\bdeo(dorant|spray|roller)?\b|rasier|wattest(ä|ae)b|wattepad|tampon|damenbinde|slipeinlage|handseife|fl(ü|ue)ssigseife|sonnencreme|handcreme/i;
const HAUSHALT = /staubsaugerbeutel|druckerpatrone|\btoner\b|\bkerzen?\b|feuerzeug|wischt(ü|ue)ch|(sp(ü|ue)l|putz)lappen|(wasser|luft)filter|filterkartusche|grillkohle|grillbrikett|anz(ü|ue)nder|streusalz|klebeband|desinfektion|blumenerde|taschent(ü|ue)ch|kosmetikt(ü|ue)ch|k(ü|ue)chenrolle|k(ü|ue)chenpapier|serviette|batterie|\bakkus?\b|knopfzelle|gl(ü|ue)hbirne|leuchtmittel|waschmittel|weichsp(ü|ue)l|fleckenentferner|reiniger|sp(ü|ue)lmittel|sp(ü|ue)l(maschinen)?tabs|klarsp(ü|ue)l|regeneriersalz|entkalker|schw(a|ä|ae)mme?\b|m(ü|ue)llbeutel|m(ü|ue)lls(ä|ae)ck|alufolie|frischhaltefolie|backpapier|gefrierbeutel|kaffeefilter|streichh(ö|oe)lz|teelicht|(katzen|hunde|nass|trocken|tier)futter|katzenstreu|katzensnack|katzenmilch|leckerli/i;
const TK = /\btk\b|\btk-|tiefk(ü|ue)hl|tiefgefroren|gefroren|\beis\b|speiseeis|eiscreme|eisw(ü|ue)rfel|pommes|fischst(ä|ae)bchen|kroketten|rahmspinat|blattspinat|\bpizza\b(?!.*(teig|sauce|so(ß|ss)e|gew(ü|ue)rz|k(ä|ae)se|schnitte))/i;
const HALTBAR = /aufback|\bh-(milch|sahne)|h-milch|haltbar|dose|konserve|passiert|passata|tomatenmark|kondensmilch|kaffeesahne|kokosmilch|milchpulver|milchreis|milchschoko|buttermilchpulver|erdnussbutter|butterkeks|apfelmus|thunfisch|r(ö|oe)stzwiebel|br(ü|ue)he|fond\b|pulver|gew(ü|ue)rz|so(ß|ss)enbinder|st(ä|ae)rke|mehl|zucker|salz|pfeffer|nudel|spaghetti|pasta|penne|reis\b|linsen|haferflocken|m(ü|ue)sli|cornflakes|(ö|oe)l\b|essig|honig|nutella|marmelade|konfit(ü|ue)re|kaffee|\btee\b|kakao|schoko|keks|chips|n(ü|ue)sse|kartoffel|zwiebel|knoblauch|toast|knäckebrot|zwieback|backpulver|hefe trocken|trockenhefe|wasser|cola|limo|saft|bier|wein\b|rotkohl|sauerkraut|kidneybohnen|brechbohnen|kichererbsen|pfirsich(schnitten|h(ä|ae)lften)|ananasst(ü|ue)ck|ketchup|haferdrink/i;
const FRISCH = /frisch|milch|joghurt|jogurt|quark|skyr|pudding|k(ä|ae)se|gouda|mozzarella|feta|parmesan|butter|margarine|sahne|schmand|cr(è|e)me fra(î|i)che|hack|fleisch|steak|gulasch|h(ä|ae)hnchen|pute|wurst|w(ü|ue)rst|salami|schinken|speck|aufschnitt|lachs|forelle|fisch|garnele|\beier?\b|salat|gurke|paprika|m(ö|oe)hre|karotte|brokkoli|zucchini|champignon|pilze|lauch|radieschen|erdbeer|himbeer|heidelbeer|trauben|tofu|knack\s*&?\s*back|bl(ä|ae)tterteig|pizzateig/i;
/** Haushalt statt Lebensmittel: was am Artikel steht, geht vor, sonst entscheidet der Name */
export const istHaus = (p) => p.house ?? (BAD.test(p.name) || HAUSHALT.test(p.name));
/** Platz vorschlagen: { ort } bei vorhandenem Lagerort, { neu } wenn es ihn noch nicht gibt; ohne Regel leer */
export function platzFuer(name, orte) {
  const n = String(name), finde = (re) => Number(orte.find((o) => re.test(o.name))?.id) || 0;
  const schrank = finde(/vorrat|speise/i) || finde(/^(?!.*(k(ü|ue)hl|gefrier)).*schrank/i), haushalt = /haushalt|abstell|hauswirtschaft|hwr|keller/i;
  const [regeln, neu, grund] = BAD.test(n) ? [finde(/\bbad|badezimmer/i), 'Bad', 'Das gehört ins Bad.']
    : HAUSHALT.test(n) ? [finde(haushalt), 'Haushalt', 'Das ist Haushaltsbedarf.']
    : TK.test(n) ? [finde(/gefrier|tiefk|truhe/i), 'Gefrierschrank', 'Tiefgekühltes bleibt gefroren.']
    : HALTBAR.test(n) ? [schrank, 'Vorratsschrank', 'Das hält ungekühlt.']
    : FRISCH.test(n) ? [finde(/k(ü|ue)hl/i), 'Kühlschrank', 'Frisches gehört gekühlt.'] : [0, '', ''];
  return !grund ? { ort: 0, neu: '', grund: '' } : { ort: regeln, neu: regeln ? '' : neu, grund };
}

/* 12-stelliger UPC und 13-stelliger EAN mit führender Null sind derselbe Artikel */
const kern = (c) => String(c).replace(/^0+/, '');
/** Produkt-IDs zu einer (auch angefangenen) EAN */
export const idsZuCode = (suche, codes) => {
  const q = String(suche).replace(/\s/g, '');
  return /^\d{4,14}$/.test(q) ? [...new Set(codes.filter((c) => istBarcode(q) ? kern(c.code) === kern(q) || c.code.includes(q) : c.code.includes(q)).map((c) => c.product_id))] : [];
};

/** Fasst die Posten je Artikel und Platz zusammen. */
export function regale(d, jetzt = new Date()) {
  const produkte = new Map(d.products.map((p) => [p.id, p])), karten = new Map();
  for (const e of d.stock) {
    const p = produkte.get(e.product_id), key = `${p.id}-${e.location_id}`;
    const k = karten.get(key) || { key, p, haus: istHaus(p), id: p.id, name: p.name, ort: e.location_id, menge: 0, anzahl: 0, offen: 0, posten: [] };
    k.menge += e.amount; k.anzahl += packungen(e.amount);
    if (e.open) k.offen += e.amount;
    k.posten.push({ zeile: e.id, notiz: e.size || '', menge: e.amount, tage: tageBis(e.date, jetzt), datum: e.date, offen: e.open });
    karten.set(key, k);
  }
  return [...karten.values()].map((k) => {
    k.posten.sort((a, b) => a.tage === b.tage ? 0 : a.tage - b.tage);
    return { ...k, tage: k.posten[0].tage };
  }).sort((a, b) => (a.tage === b.tage ? 0 : a.tage - b.tage) || a.name.localeCompare(b.name, 'de'));
}

/** Was Kühli sagt und wie er dabei schaut. */
export function spruch(karten, fehler) {
  if (fehler) return { text: 'Ich komme gerade nicht an meinen Vorrat.', unter: fehler, mund: 'flach' };
  if (!karten) return { text: 'Moment, ich schaue nach …', unter: '', mund: 'flach' };
  if (!karten.length) return { text: 'Mein Bauch ist leer.', unter: 'Räum mich ein, dann passe ich auf alles auf.', mund: 'hunger' };
  const weg = karten.filter((k) => k.tage < 0), jetzt = karten.filter((k) => k.tage >= 0 && k.tage <= 2);
  if (weg.length) {
    const k = weg[0], hart = k.p.strict;
    return { text: weg.length === 1 ? `${k.name} ist ${mhdText(k.tage)}.` : `${weg.length} Sachen sind drüber.`,
      unter: hart ? 'Verbrauchsdatum abgelaufen, bitte nicht mehr essen.' : 'Schau nach, ob es noch gut ist.', mund: 'sorge', meint: weg };
  }
  if (jetzt.length) return { text: `${jetzt[0].haus ? 'Brauch zuerst auf' : 'Iss zuerst'}: ${jetzt[0].name}.`, unter: jetzt.length > 1 ? `Und noch ${jetzt.length - 1} ${jetzt.length === 2 ? 'Sache' : 'Sachen'} bis übermorgen.` : ['Das hält nur noch heute.', 'Das hält bis morgen.', 'Das hält noch 2 Tage.'][jetzt[0].tage], mund: 'klein', meint: jetzt };
  return { text: 'Alles frisch hier drin!', unter: `Ich passe auf ${karten.length} ${karten.length === 1 ? 'Sache' : 'Sachen'} auf.`, mund: 'froh', meint: karten.slice(0, 6), titel: 'Das kommt als Nächstes dran' };
}

/** Rezeptideen aus dem Sensor des Bots, nur solange alle Zutaten aus dem Vorrat noch da und essbar sind. */
export function ideenAus(zustand, karten, weg = new Set()) {
  const g = zustand?.attributes?.gruppen;
  if (!Array.isArray(g)) return [];
  const da = (id) => (karten || []).some((k) => !k.haus && k.id === Number(id) && k.posten.some((p) => p.tage >= (k.p.strict ? 0 : -3)));
  return g.map((x) => ({ ...x, ideen: (x.ideen || []).filter((i) => !weg.has(i.key) && i.ids.every(da)) })).filter((x) => x.ideen.length);
}
/** Einkaufszettel: Offenes und Erledigtes, dazu die Zeile für die Karte */
export function zettelStand(items) {
  const offen = (items || []).filter((i) => i.status === 'needs_action'), fertig = (items || []).filter((i) => i.status === 'completed');
  return { offen, fertig, titel: offen.length ? `${offen.length} ${offen.length === 1 ? 'Sache' : 'Sachen'} auf dem Einkaufszettel` : 'Einkaufszettel', unter: offen.length ? offen.map((i) => i.summary).join(', ') : 'Noch nichts drauf. Schreib auf, was fehlt' };
}
export const aufzaehlen = (n) => n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} und ${n.at(-1)}`;

/** Antwort auf eine Suche: wo liegt es? */
export function fundort(karten, orte) {
  const wo = (k) => orte.find((l) => l.id === k.ort)?.name || 'ohne Platz';
  const namen = [...new Set(karten.map((k) => k.name))];
  if (!namen.length) return null;
  if (namen.length > 1) return { text: `${namen.length} Sachen gefunden.`, unter: aufzaehlen([...new Set(karten.map(wo))]), mund: 'froh', meint: karten, titel: 'Gefunden' };
  const t = inhalt(karten.flatMap((k) => k.posten));
  return { text: `${namen[0]}: ${aufzaehlen(karten.map(wo))}.`, unter: `${karten.reduce((s, k) => s + k.anzahl, 0)}× da${t ? `, ${t}` : ''}`, mund: 'froh', meint: karten, titel: 'Gefunden' };
}

/* ---------- Bilder ---------- */
const MUND = { froh: 'M38 62Q52 79 66 62', klein: 'M43 64Q52 71 61 64', flach: 'M44 66H60', sorge: 'M42 70Q52 61 62 70', hunger: 'M45 67a7 7 0 1 0 14 0a7 7 0 1 0-14 0' };
const kuehli = (m) => `<svg viewBox="0 0 104 140" aria-hidden="true"><g class="wackel"><rect x="28" y="128" width="10" height="8" rx="3" fill="#5b6b75"/><rect x="66" y="128" width="10" height="8" rx="3" fill="#5b6b75"/><rect x="16" y="6" width="72" height="124" rx="16" fill="#F4FBFF" stroke="#8FB9C9" stroke-width="3"/><path d="M16 86H88" stroke="#8FB9C9" stroke-width="3"/><path d="M78 24V44M78 96V112" stroke="#8FB9C9" stroke-width="5" stroke-linecap="round"/><g class="auge"><circle cx="40" cy="48" r="5" fill="#23343d"/><circle cx="64" cy="48" r="5" fill="#23343d"/></g>${m === 'sorge' ? '<path d="M33 38l11-4M71 38l-11-4" stroke="#23343d" stroke-width="3" stroke-linecap="round"/>' : ''}<circle cx="31" cy="60" r="5" fill="#FFB3B8"/><circle cx="73" cy="60" r="5" fill="#FFB3B8"/><path class="mund" d="${MUND[m] || MUND.klein}" fill="${m === 'hunger' ? '#23343d' : 'none'}" stroke="#23343d" stroke-width="3" stroke-linecap="round"/></g></svg>`;
const I = {
  plus: 'M12 5v14M5 12h14', zu: 'M6 6l12 12M18 6L6 18', scan: 'M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M8 9v6M11 9v6M14 9v6M16.5 9v6', suche: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l5 5',
  haken: 'M5 13l4 4L19 7', tonne: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', auf: 'M6 10h12v10H6zM6 10l3-6M18 10l3-4', zettel: 'M4 5h2l2 10h10l2-7H7M10 20h.01M16 20h.01', zurueck: 'M15 5l-7 7 7 7', minus: 'M5 12h14', topf: 'M5 10h14v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM2 11h3M19 11h3M9 3v3M12 2v4M15 3v3', senden: 'M4 12l16-8-6 16-3-6zM11 14l9-10', neu: 'M20 11a8 8 0 1 0-2 6M20 5v6h-6',
};
const icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`;
const essen = (name) => { const b = bild(name); return b ? `<span class="bild">${b}</span>` : `<span class="bild buchst">${esc(String(name).trim()[0]?.toUpperCase() || '?')}</span>`; };

const CSS = `
:host{display:block;--ink:#1d2f38;--leise:#566b76;--flaeche:#fff;--innen:#e9f6fb;--glas:#a9cfdd;--kachel:#fff;--rand:#d5e6ed;--tint:#0a7f96;--auf-tint:#fff;--weg:#b3261e;--weg-bg:#fde3e1;--jetzt:#8f4a00;--jetzt-bg:#ffe6c7;--bald:#6b5a00;--bald-bg:#fbf0bd;--gut:#1d6b3a;--gut-bg:#dcf3e2;color:var(--ink);font-family:var(--paper-font-body1_-_font-family,system-ui,sans-serif);-webkit-tap-highlight-color:transparent}
:host([dunkel]){--ink:#eef7fa;--leise:#a3b8c2;--flaeche:#1c1c1e;--innen:#15262d;--glas:#3f6473;--kachel:#22343c;--rand:#33474f;--tint:#5fd0e6;--auf-tint:#06232b;--weg:#ffb4ad;--weg-bg:#5a1f1b;--jetzt:#ffc98a;--jetzt-bg:#55350f;--bald:#f1df86;--bald-bg:#474012;--gut:#9be3b1;--gut-bg:#1b4429}
*{box-sizing:border-box;min-width:0}button,input{font:inherit;color:inherit}
button{border:0;background:none;padding:0;cursor:pointer;touch-action:manipulation;transition:transform .14s cubic-bezier(.23,1,.32,1)}button:active{transform:scale(.97)}button:disabled{opacity:.5;cursor:default}
:focus-visible{outline:3px solid var(--tint);outline-offset:2px}
.i{width:22px;height:22px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.huelle{--h:158px;--b:100px;--e:38px;container-type:inline-size}
.huelle{background:var(--flaeche);border-radius:16px;overflow:clip}
.meint{position:absolute;inset:0;border-radius:16px 16px 0 0}.meint:active{transform:none;background:#0001}.kopf{position:relative;display:flex;align-items:center;gap:18px;padding:18px;background:linear-gradient(135deg,color-mix(in srgb,#40C8E0 28%,var(--flaeche)),color-mix(in srgb,#30D158 22%,var(--flaeche)))}
.kopf>svg{width:96px;flex:none}.sagt{font-size:13px;color:var(--leise)}.kopf h2{margin:2px 0 4px;font-size:22px;line-height:1.2;font-weight:650;text-wrap:balance;overflow-wrap:anywhere}.kopf p{margin:0;font-size:15px;color:var(--leise)}
.wackel{transform-box:fill-box;transform-origin:bottom center;animation:w 4s ease-in-out infinite}.auge{transform-box:fill-box;transform-origin:center;animation:b 5s infinite}
.happs .wackel{animation:h .5s cubic-bezier(.34,1.56,.64,1)}
@keyframes w{0%,100%{transform:rotate(-1.5deg)}50%{transform:rotate(1.5deg)}}@keyframes b{0%,94%,100%{transform:scaleY(1)}97%{transform:scaleY(.1)}}@keyframes h{40%{transform:scale(1.08,.92)}70%{transform:scale(.95,1.06)}}
.idee{background:var(--innen);padding:12px 14px 0}.idee:empty{display:none}.idee button{display:flex;align-items:center;gap:12px;width:100%;min-height:64px;padding:9px 14px;border-radius:14px;background:var(--kachel);text-align:left}.idee .i{color:var(--tint);width:28px;height:28px}.idee b{display:block;font-size:16px;line-height:1.25;font-weight:600;overflow-wrap:anywhere}.idee small{display:block;font-size:14px;color:var(--leise)}.zettel span{min-width:0}.zettel small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.punkte{display:grid;gap:2px}.punkt{display:flex;align-items:center;gap:4px}.punkt>button:first-child{display:flex;align-items:center;gap:12px;flex:1;min-width:0;min-height:52px;text-align:left;font-size:17px}.punkt .kreis{display:grid;place-items:center;width:28px;height:28px;flex:none;border:2px solid var(--leise);border-radius:50%;color:transparent}.punkt .kreis .i{width:18px;height:18px}.punkt [aria-checked=true] .kreis{background:var(--tint);border-color:var(--tint);color:var(--auf-tint)}.punkt [aria-checked=true] .was{text-decoration:line-through;color:var(--leise)}.punkt .was{flex:1;overflow-wrap:anywhere}.punkt small{display:block;font-size:14px;color:var(--leise)}.punkt .rund{background:none;color:var(--leise)}.idee span{flex:1}
.gruppe{display:grid;gap:8px}.titel{display:flex;align-items:center;justify-content:space-between;gap:10px}.titel h4{margin:0!important;flex:1}.gericht{display:flex;align-items:center;gap:12px;width:100%;min-height:60px;padding:11px 14px;border-radius:14px;background:var(--innen);text-align:left;font-size:16px;line-height:1.35}.gericht>span{flex:1;overflow-wrap:anywhere}.gericht b{font-weight:650}.gericht small{color:var(--leise);font-size:14px;white-space:nowrap}.gericht .kauf{display:flex;gap:6px;margin-top:4px;white-space:normal;color:var(--jetzt)}.kauf .i{width:17px;height:17px}
.kocht .i{animation:w 1s ease-in-out infinite}.schritte{margin:0;padding-left:22px;display:grid;gap:9px;font-size:16px;line-height:1.4}.schritte li::marker{color:var(--tint);font-weight:650}.blatt h4{margin:0 0 4px;font-size:15px;font-weight:600}.posten small{color:var(--leise);font-size:15px;text-align:right}
input::placeholder{color:var(--leise);opacity:1}
.finden{position:relative;background:var(--innen);padding:12px 14px 0}.finden input[type=text]{padding:0 48px 0 46px;border-color:transparent;background:var(--kachel)}.finden>.i{position:absolute;left:27px;top:26px;color:var(--leise)}.finden button{position:absolute;right:17px;top:15px;display:grid;place-items:center;width:44px;height:44px;color:var(--leise)}.finden button[hidden]{display:none}
.leer .zwei{max-width:420px;margin:16px auto 0}.leer .neben{background:var(--kachel);color:var(--ink)}
.tuer{display:flex;gap:4px;padding:12px 14px 0;overflow-x:auto;scrollbar-width:none;background:var(--innen)}
.tuer button{flex:1 0 auto;min-height:44px;padding:0 14px;border-radius:12px;font-size:15px;color:var(--leise)}.tuer button[aria-pressed=true]{background:var(--kachel);color:var(--ink);font-weight:600}
.tuer small{font-size:13px;margin-left:5px;opacity:.8}
.fach{background:var(--innen);padding:14px 14px 90px}
.brett{display:grid;grid-template-columns:repeat(auto-fill,minmax(var(--b),1fr));grid-auto-rows:var(--h);gap:8px}
.ding{position:relative;display:flex;flex-direction:column;align-items:center;gap:5px;padding:12px 5px 9px;border-radius:14px;background:var(--kachel);text-align:center}
.bild{font-size:38px;line-height:44px;height:44px}.ding .bild{font-size:var(--e);line-height:calc(var(--e) + 6px);height:calc(var(--e) + 6px)}.buchst,.ding .buchst{width:44px;height:44px;line-height:44px;border-radius:12px;background:var(--innen);font-size:22px;font-weight:650;color:var(--tint)}.ding .buchst{width:calc(var(--e) + 6px);height:calc(var(--e) + 6px);line-height:calc(var(--e) + 6px);font-size:calc(var(--e) * .58)}
.ding b{text-wrap:balance;font-size:14px;line-height:1.2;font-weight:600;overflow-wrap:anywhere;hyphens:auto;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.inhalt{max-width:100%;overflow:hidden;text-overflow:ellipsis;font-size:13px;line-height:1.4;margin:-2px 0;color:var(--leise);white-space:nowrap}
.mal{position:absolute;top:6px;right:8px;font-size:14px;font-weight:650;color:var(--leise)}
.mhd{margin-top:auto;white-space:nowrap;padding:3px 8px;border-radius:9px;font-size:13px;line-height:1.2;font-weight:550}.weg{background:var(--weg-bg);color:var(--weg)}.jetzt{background:var(--jetzt-bg);color:var(--jetzt)}.bald{background:var(--bald-bg);color:var(--bald)}.gut{background:var(--gut-bg);color:var(--gut)}
.grund{margin:0 0 9px;font-size:15px}.feld .wahl+input{margin-top:8px}
.platz{margin:14px auto 0}.leer{padding:34px 16px;text-align:center;color:var(--leise)}
.unten{position:sticky;bottom:0;height:0}.unten button{position:absolute;bottom:18px;left:14px;width:calc(100% - 28px)}.ohne .finden,.ohne .tuer,.ohne .unten,.ohne .idee{display:none}.ohne .zettel{display:block}.ohne .zettel:empty{display:none}.ohne .fach{padding-bottom:14px}.ohne .neben{background:var(--kachel)}
.haupt{display:flex;align-items:center;justify-content:center;gap:9px;width:100%;min-height:54px;border-radius:16px;background:var(--tint);color:var(--auf-tint);font-size:17px;font-weight:650}
.neben{display:flex;align-items:center;justify-content:center;gap:8px;min-height:50px;padding:0 12px;border-radius:14px;background:var(--innen);font-size:15px;font-weight:550}.neben.rot{color:var(--weg);background:var(--weg-bg)}
dialog{border:0;padding:0;margin:auto auto 0;width:min(520px,100%);max-width:100%;max-height:92dvh;border-radius:22px 22px 0 0;background:var(--flaeche);color:var(--ink);overflow:auto;overscroll-behavior:contain}
dialog[open]{animation:rauf .28s cubic-bezier(.32,.72,0,1)}dialog::backdrop{background:#0007}@keyframes rauf{from{transform:translateY(100%)}}
@media(min-width:700px){dialog{margin:auto;border-radius:22px}@keyframes rauf{from{transform:scale(.96);opacity:0}}}
.blatt{padding:16px 18px calc(18px + env(safe-area-inset-bottom,0px));display:grid;gap:16px}.oben{display:flex;align-items:center;gap:12px}.oben h3{flex:1;margin:0;font-size:20px;line-height:1.2;overflow-wrap:anywhere}.oben p{margin:2px 0 0;font-size:15px;font-weight:400;color:var(--leise)}
.rund{display:grid;place-items:center;width:44px;height:44px;flex:none;border-radius:50%;background:var(--innen)}
.zwei{display:grid;grid-template-columns:1fr 1fr;gap:10px}.zwei .ganz{grid-column:1/-1}
.posten{list-style:none;margin:0;padding:0;font-size:15px}.posten li{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 0;border-top:1px solid var(--rand)}.posten li:first-child{border:0}
button.posten-knopf{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:48px;text-align:left}.posten-knopf small{display:block;text-align:left;font-size:14px}.posten-knopf .frage{color:var(--tint)}.posten .eng{padding:0}
.masse{display:flex;gap:6px}.masse input{flex:1;min-width:76px}.masse button{min-height:50px;min-width:44px;padding:0 9px;border-radius:12px;background:var(--innen);font-size:15px}.masse button[aria-pressed=true]{background:var(--tint);color:var(--auf-tint);font-weight:600}
.nachtrag{display:block;width:100%;min-height:44px;margin:0 0 12px;padding:8px 14px;border-radius:12px;background:var(--kachel);font-size:15px;color:var(--tint);text-align:left}
.feld{display:grid;gap:7px;border:0;margin:0;padding:0}.feld>span,.feld legend{padding:0;font-size:14px;color:var(--leise)}.feld legend{margin-bottom:7px}
input[type=text],input[type=date]{width:100%;min-height:50px;padding:0 14px;border:1.5px solid var(--rand);border-radius:14px;background:var(--flaeche);font-size:17px;color-scheme:light}:host([dunkel]) input{color-scheme:dark}
.zeile{display:flex;gap:8px}.wahl{display:flex;flex-wrap:wrap;gap:8px}.wahl button{min-height:44px;padding:0 14px;border-radius:12px;background:var(--innen);font-size:15px}.wahl button[aria-pressed=true]{background:var(--tint);color:var(--auf-tint);font-weight:600}
.menge{display:flex;align-items:center;gap:14px}.menge output{min-width:44px;text-align:center;font-size:24px;font-weight:650}
.treffer{display:grid;gap:2px}.treffer button{display:flex;align-items:center;gap:12px;min-height:56px;padding:4px 8px;border-radius:12px;text-align:left;font-size:16px}.treffer .bild{font-size:28px;width:44px;text-align:center}.treffer small{display:block;color:var(--leise);font-size:14px}
.schalter{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:48px;width:100%;text-align:left;font-size:16px}.schalter small{display:block;font-size:14px;color:var(--leise)}.schalter i{flex:none;width:51px;height:31px;border-radius:16px;background:var(--glas);padding:2px;transition:background .2s}.schalter i::after{content:"";display:block;width:27px;height:27px;border-radius:50%;background:#fff;transition:transform .2s cubic-bezier(.23,1,.32,1)}.schalter[aria-checked=true] i{background:#30B158}.schalter[aria-checked=true] i::after{transform:translateX(20px)}
.hinweis{margin:0;padding:11px 14px;border-radius:12px;background:var(--bald-bg);color:var(--bald);font-size:15px}.hinweis.weg{background:var(--weg-bg);color:var(--weg)}
.toast{position:fixed;inset:auto 0 calc(18px + env(safe-area-inset-bottom,0px));margin:0 auto;width:min(480px,calc(100% - 28px));display:flex;align-items:center;gap:12px;padding:8px 8px 8px 18px;min-height:56px;border:0;border-radius:16px;background:#1d2f38;color:#fff;font-size:15px;line-height:1.3}
.toast:not(:popover-open){display:none}.toast span{flex:1}.toast button{min-height:44px;padding:0 14px;border-radius:11px;background:#ffffff26;font-weight:600}
@container(max-width:459px){.tuer{display:grid;grid-template-columns:1fr 1fr}.tuer button{padding:0 8px}}
@container(max-width:340px){.kopf{gap:12px;padding:14px}.kopf>svg{width:70px}.kopf h2{font-size:19px}}
@container(min-width:460px) and (max-width:579px){.tuer{gap:2px}.tuer button{padding:0 5px}}
@container(min-width:460px){.fach{--h:166px;--b:120px;--e:48px}.ding b{font-size:15px}}
@container(min-width:760px){.fach{--h:188px;--b:148px;--e:62px}.ding b{font-size:17px}.ding .mhd{font-size:14px}.mal{font-size:16px}.kopf{padding:22px 26px;gap:26px}.kopf>svg{width:116px}.kopf h2{font-size:28px}.kopf p{font-size:17px}.tuer button{font-size:16px}.unten button{width:min(420px,calc(100% - 28px));left:50%;translate:-50% 0}}
@media(prefers-reduced-motion:reduce){*,*::backdrop{animation:none!important;transition:none!important}}`;

/* ---------- Karte ---------- */
export class KuehliCard extends HTML {
  setConfig(c) {
    this.cfg = { ...c }; this.ort = null; this.tipps = ''; this.filter = '';
    if (!this.shadowRoot) this.aufbau();
  }
  set hass(h) {
    this._hass = h;
    this.toggleAttribute('dunkel', !!h.themes?.darkMode);
    if (!this._abo && !this.fehler) this.laden();
    this.zustaende();
  }
  ruf(was, daten) { return this._hass.callWS({ type: `kuehli/${was}`, ...daten }); }
  /** Rezeptsensor und Einkaufsliste, welche das sind sagt die Integration */
  zustaende() {
    const c = this.d?.config || {}, s = this._hass.states;
    const z = c.recipe_topic ? s[c.recipe_sensor] : undefined, l = s[c.list];
    if (z !== this._rz) { this._rz = z; this.rezeptNeu(); }
    if (l !== this._l) { this._l = l; this.ladeZettel(); }
  }
  getCardSize() { return 10; }
  getGridOptions() { return { columns: 'full' }; }
  static getStubConfig() { return {}; }

  aufbau() {
    this.attachShadow({ mode: 'open' }).innerHTML = `<style>${CSS}</style><div class="huelle"><div class="kopf"></div><div class="idee"></div><div class="idee zettel"></div><div class="finden">${icon('suche')}<input id="filter" type="text" aria-label="Vorrat durchsuchen" placeholder="Name oder Barcode suchen" autocomplete="off" enterkeyhint="search"><button data-a="leeren" aria-label="Suche leeren" hidden>${icon('zu')}</button><button data-a="suchscan" aria-label="Barcode suchen" hidden>${icon('scan')}</button></div><div class="tuer" role="group" aria-label="Lagerort"></div><div class="fach"></div><div class="unten"><button class="haupt" data-a="einraeumen">${icon('plus')}Einräumen</button></div></div><dialog></dialog><div class="toast" popover="manual" role="status"><span></span><button data-a="rueck">Rückgängig</button></div>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this.el = { kopf: $('.kopf'), idee: $('.idee'), zettel: $('.zettel'), tuer: $('.tuer'), fach: $('.fach'), filter: $('#filter'), leeren: $('[data-a=leeren]'), scan: $('[data-a=suchscan]'), dlg: $('dialog'), toast: $('.toast') };
    this.shadowRoot.addEventListener('click', (e) => {
      if (e.target === this.el.dlg) return this.zu();
      const b = e.target.closest('[data-a]');
      if (b && !b.disabled) this.tun(b.dataset.a, b.dataset.v);
    });
    this.shadowRoot.addEventListener('input', (e) => this.eingabe(e.target));
    this.el.filter.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const c = e.target.value.trim(); e.target.blur(); if (istBarcode(c)) this.sucheCode(c); } if (e.key === 'Escape') this.tun('leeren'); });
    this.el.dlg.addEventListener('close', () => { if (this.el.dlg.open) return; this.form = null; this.offen = null; this.kochbuch = false; this.uebersicht = null; this.zettel = false; });
    this.el.dlg.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.id === 'fehlendes') { e.preventDefault(); return this.tun('aufschreiben'); }
      if (e.key !== 'Enter' || e.target.id !== 'suche') return;
      e.preventDefault();
      const w = e.target.value.trim();
      if (istBarcode(w)) this.barcode(w); else if (w) this.neu(w);
    });
    this.malen();
  }
  connectedCallback() {
    this._taste = (e) => this.scannerTaste(e);
    this._sicht = () => { if (document.hidden) return; if (!this._abo && this._hass) this.laden(); this.auffrischen(); };
    window.addEventListener('keydown', this._taste, true);
    document.addEventListener('visibilitychange', this._sicht);
    this._takt = setInterval(this._sicht, 60000);
    if (this._hass && !this._abo) this.laden();
  }
  disconnectedCallback() {
    window.removeEventListener('keydown', this._taste, true);
    document.removeEventListener('visibilitychange', this._sicht);
    clearInterval(this._takt); clearTimeout(this._tt); clearTimeout(this._wt); this._wartet = null; this.scanEnde?.();
    this._abo?.then((ende) => ende?.()).catch(() => {}); this._abo = null;
  }

  /** Vorrat abonnieren: jede Änderung kommt von selbst, auch von anderen Geräten */
  laden() {
    const abo = this._abo = this._hass.connection.subscribeMessage((d) => { if (this._abo === abo) this.neuerStand(d); }, { type: 'kuehli/subscribe' });
    abo.catch(() => { if (this._abo === abo) { this._abo = null; this.neuerStand({ error: 'Home Assistant antwortet nicht.' }); } });
  }
  neuerStand(d) {
    this.fehler = d.error || null;
    if (!d.error) { this.d = { ...d, codes: d.barcodes }; this.zustaende(); this.ladeZettel(); }
    this.auffrischen();
  }
  /** Neu rechnen, auch ohne neuen Stand: um Mitternacht ändern sich die Tage */
  auffrischen() {
    if (this.d) this.karten = regale(this.d);
    if (this.shadowRoot) this.malen();
  }

  malen() {
    const suche = this.filter.trim(), funde = suche ? this.funde(suche) : [];
    const s = (!this.fehler && fundort(funde, this.d?.locations || [])) || spruch(this.fehler && !this.karten ? null : this.karten, this.fehler);
    const kopf = `${kuehli(s.mund)}<div role="status"><div class="sagt">Kühli sagt</div><h2>${esc(s.text)}</h2><p>${esc(s.unter)}</p></div>${s.meint ? '<button class="meint" data-a="meint" aria-label="Zeigen, was Kühli meint"></button>' : ''}`;
    this.gemeint = s;
    this.setze(this.el.kopf, kopf);
    this.shadowRoot.querySelector('.huelle').classList.toggle('ohne', !this.d);
    this.setze(this.el.idee, this.ideeHtml());
    this.setze(this.el.zettel, this.zettelZeile());
    const q = this.filter.trim(), alle = q ? funde : this.karten || [];
    this.el.leeren.hidden = !this.filter; this.el.scan.hidden = !!this.filter || !this._hass?.auth?.external?.config?.hasBarCodeScanner;
    const orte = this.d?.locations || [];
    const knopf = (v, n, z) => `<button data-a="ort" data-v="${v}" aria-pressed="${String(this.ort ?? '') === String(v)}">${esc(n)}<small>${z}</small></button>`;
    this.setze(this.el.tuer, knopf('', 'Alles', alle.length) + orte.map((l) => knopf(l.id, l.name, alle.filter((k) => k.ort === l.id).length)).join(''));
    const da = this.ort ? alle.filter((k) => k.ort === Number(this.ort)) : alle;
    this.setze(this.el.fach, `${this.fehler && !this.karten ? `<div class="leer"><button class="neben" style="margin:auto" data-a="neuladen">Nochmal versuchen</button></div>`
      : !this.karten ? '<div class="leer">Ich mache mal die Tür auf …</div>'
      : !da.length && q ? this.nichtDa(q)
      : !da.length ? `<div class="leer">${this.ort ? 'Hier liegt noch nichts.' : 'Noch nichts drin. Fang mit dem an, was als Erstes schlecht wird.'}</div>`
      : `${q ? '' : this.nachtragHtml(da)}<div class="brett">${da.map((k) => `<button class="ding" data-a="zeigen" data-v="${k.key}" aria-label="${esc(`${k.name}, ${k.anzahl} Stück${inhalt(k.posten) ? `, ${inhalt(k.posten)}` : ''}, ${mhdText(k.tage)}`)}">${k.anzahl !== 1 ? `<span class="mal">${k.anzahl}×</span>` : ''}${essen(k.name)}<b lang="de">${esc(k.name)}</b>${q || inhalt(k.posten) ? `<span class="inhalt">${esc(q ? orte.find((l) => l.id === k.ort)?.name : inhalt(k.posten))}</span>` : ''}<span class="mhd ${stufe(k.tage)}">${mhdText(k.tage).replace(/^seit (\d+) Tagen/, '$1 Tage').replace('gestern drüber', 'gestern').replace(/^noch (?=\d)/, '')}</span></button>`).join('')}</div>`}${this.ort && !q && this.d ? '<button class="neben platz" data-a="platz">Platz umbenennen oder löschen</button>' : ''}`);
  }
  /** Tipp auf Kühli: genau das öffnen, wovon er gerade spricht; bei mehreren erst die Übersicht */
  meint() {
    const s = this.gemeint, da = (s?.meint || []).map((k) => this.karten.find((x) => x.key === k.key)).filter(Boolean);
    if (!da.length) return this.zu();
    if (da.length === 1) { this.offen = da[0].key; return this.zeigen(); }
    this.uebersicht = da.map((k) => k.key); this.offen = null;
    this.auf(`<div class="oben"><h3>${esc(s.titel || 'Das sollte bald weg')}</h3>${this.zuKnopf}</div><div class="treffer">${da.map((k) => `<button data-a="zeigen" data-v="${k.key}">${essen(k.name)}<span style="flex:1">${esc(k.name)}<small>${esc([this.ortName(k.ort), `${k.anzahl}×`, inhalt(k.posten)].filter(Boolean).join(', '))}</small></span><span class="mhd ${stufe(k.tage)}" style="margin:0">${mhdText(k.tage)}</span></button>`).join('')}</div>`);
  }
  nichtDa(q) {
    if (this.ort) return `<div class="leer">Hier liegt das nicht. Unter „Alles“ siehst du, wo es ist.</div>`;
    const ids = idsZuCode(q, this.d.codes), p = this.d.products.find((x) => istBarcode(q) ? ids.includes(x.id) : gleich(x.name, q));
    const text = p ? `${p.name} ist gerade leer.${this.ortName(p.location_id) ? ` Sonst liegt es hier: ${this.ortName(p.location_id)}.` : ''}` : istBarcode(q) ? 'Diesen Barcode kenne ich noch nicht.' : `„${q}“ habe ich nicht.`;
    return `<div class="leer">${esc(text)}<div class="zwei"><button class="neben${p || !istBarcode(q) ? '' : ' ganz'}" data-a="suchrein">${icon('plus')}Einräumen</button>${p || !istBarcode(q) ? `<button class="neben" data-a="suchzettel" data-v="${esc(p?.name || q)}">${icon('zettel')}Einkaufszettel</button>` : ''}${p ? `<button class="neben ganz" data-a="artikel" data-v="${p.id}">Artikel bearbeiten</button>` : ''}</div></div>`;
  }
  ortName(id) { return this.d?.locations.find((l) => l.id === id)?.name || ''; }
  /** Alles zur Suche: Name oder EAN */
  funde(q) {
    const ids = idsZuCode(q, this.d?.codes || []);
    return (this.karten || []).filter((k) => passt(k.name, q) || ids.includes(k.id));
  }
  /** Gescannt in der Suche: einziger Treffer geht gleich auf */
  sucheCode(code) {
    this.filter = this.el.filter.value = code; this.ort = null; this.malen();
    const f = this.funde(code);
    if (f.length === 1) { this.uebersicht = null; this.offen = f[0].key; this.zeigen(); } else if (this.el.dlg.open) this.zu();
  }
  ohneGroesse(karten = this.karten || []) { return karten.flatMap((k) => k.haus ? [] : k.posten.filter((p) => !p.notiz).map((p) => p.zeile)); }
  nachtragHtml(da) {
    const n = this.ohneGroesse(da).length;
    return n ? `<button class="nachtrag" data-a="nachtragen">${n === 1 ? 'Bei einer Sache fehlt' : `Bei ${n} Sachen fehlt`} die Packungsgröße. Jetzt eintragen</button>` : '';
  }
  /* --- Rezeptideen (kommen von einem Bot über MQTT) --- */
  /** Weggelegtes sofort ausblenden, der Bot bestätigt später */
  ideenDa() { return ideenAus(this._rz, this.karten, this._weg); }
  weglegen(ids) {
    const keys = this.ideenDa().filter((x) => !ids || x.ids.some((i) => ids.includes(Number(i)))).flatMap((x) => x.ideen.map((i) => i.key));
    if (!keys.length) return;
    this._weg = new Set([...(this._weg || []), ...keys]); this.malen(); this.ideen();
    const zurueck = () => { keys.forEach((k) => this._weg.delete(k)); this.malen(); if (this.kochbuch === 'ideen') this.ideen(); this.sag('Der Rezept-Bot antwortet gerade nicht, die Ideen sind noch da.'); };
    this._hass.callService('mqtt', 'publish', { topic: this.d.config.recipe_topic, payload: JSON.stringify({ aktion: 'weg', ...(ids && { ids }), nr: `${Date.now()}` }) })
      .then(() => setTimeout(() => { if (this._rz?.attributes?.gruppen?.some((g) => g.ideen.some((i) => keys.includes(i.key)))) zurueck(); }, 15000), zurueck);
  }
  ideeHtml() {
    if (!this._rz || this._rz.state === 'unavailable' || !this.karten?.length) return '';
    if (this._wartet) return `<button class="kocht" disabled>${icon('topf')}<span role="status"><b>Ich blättere im Kochbuch …</b><small>Das dauert ein paar Sekunden</small></span></button>`;
    const g = this.ideenDa(), n = g.reduce((s, x) => s + x.ideen.length, 0);
    if (!n) return `<button data-a="kochen">${icon('topf')}<span><b>Was koche ich?</b><small>Ich schaue durch deinen ganzen Vorrat, Fälliges zuerst</small></span></button>`;
    return `<button data-a="ideen">${icon('topf')}<span><b>${n === 1 ? 'Eine Rezeptidee' : `${n} Rezeptideen`}</b><small>für ${esc(aufzaehlen([...new Set(g.flatMap((x) => x.namen))]))}</small></span></button>`;
  }
  ideen(vorn) {
    const g = this.ideenDa().sort((a, b) => b.ids.includes(vorn) - a.ids.includes(vorn));
    if (!g.length) return this.zu();
    this.kochbuch = 'ideen'; this.offen = null;
    this.auf(`<div class="oben"><h3>Was kochen wir?</h3>${this.zuKnopf}</div>${g.map((x) => `<section class="gruppe"><div class="titel"><h4>${x.alles ? 'Aus deinem ganzen Vorrat' : `Für ${esc(aufzaehlen(x.namen))}`}</h4><button class="rund" data-a="ideeweg" data-v="${x.ids.map(Number).join(',')}" aria-label="Ideen für ${esc(aufzaehlen(x.namen))} weglegen">${icon('tonne')}</button><button class="rund" data-a="andere" data-v="${x.ids.map(Number).join(',')}" aria-label="Andere Ideen für ${esc(aufzaehlen(x.namen))}">${icon('neu')}</button></div>
      ${x.ideen.map((i) => `<button class="gericht" data-a="rezept" data-v="${esc(i.key)}"><span><b>${esc(i.titel)}</b> ${esc(i.text)}${i.fehlt.length ? `<small class="kauf">${icon('zettel')}Einkaufen: ${esc(i.fehlt.join(', '))}</small>` : ''}</span>${i.dauer ? `<small>${Number(i.dauer)} Min</small>` : ''}</button>`).join('')}</section>`).join('')}${g.length > 1 ? `<button class="neben" data-a="ideeweg">${icon('tonne')}Alle weglegen</button>` : ''}`);
  }
  rezeptNeu() {
    const w = this._wartet, a = this._rz?.attributes;
    if (w && a?.antwort === w.nr) {
      clearTimeout(this._wt); this._wartet = null;
      if (a.fehler) { this.zurueckZu(); this.sag(`${a.fehler}.`); }
      else if (w.blatt && this.kochbuch) w.key ? this.rezept(w.key) : this.ideen(w.vorn);
      else if (w.key) this.sag('Ist in der WhatsApp-Gruppe.');
    }
    if (this.shadowRoot) this.malen();
  }
  /* Nach einem Fehler nicht im Warteblatt hängen bleiben */
  zurueckZu() { if (this.kochbuch) this.ideenDa().length ? this.ideen() : this.zu(); }
  rezept(key) {
    const r = this._rz?.attributes?.rezepte?.[key];
    if (!r) return this.auftrag({ aktion: 'rezept', key }, true);
    this.kochbuch = 'rezept'; this.offen = null;
    const reihe = (z) => `<li><span>${esc(z.name)}</span><small>${esc(z.menge)}${z.von ? `<br>von ${esc(z.von)}` : ''}</small></li>`;
    const da = r.zutaten.filter((z) => z.da), weg = r.zutaten.filter((z) => !z.da);
    this.auf(`<div class="oben"><button class="rund" data-a="ideen" aria-label="Zurück">${icon('zurueck')}</button><h3>${esc(r.titel)}<p>${esc(r.text)}</p></h3>${this.zuKnopf}</div>
      <p style="margin:0;color:var(--leise)">${r.dauer ? `${Number(r.dauer)} Min, ` : ''}für ${Number(r.portionen) || 2}</p>
      ${r.pruefen?.length ? `<p class="hinweis">MHD vorbei, vorher prüfen: ${esc(aufzaehlen(r.pruefen))}</p>` : ''}
      <div><h4>Hast du da</h4><ul class="posten">${da.map(reihe).join('')}</ul></div>
      ${weg.length ? `<div><h4>Musst du einkaufen</h4><ul class="posten">${weg.map(reihe).join('')}</ul></div><button class="neben" data-a="fehlt" data-v="${esc(key)}">${icon('zettel')}Fehlendes auf den Einkaufszettel</button>` : ''}
      <div><h4>So geht’s</h4><ol class="schritte">${r.schritte.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div>
      <button class="neben" data-a="whatsapp" data-v="${esc(key)}">${icon('senden')}In die WhatsApp-Gruppe</button>`);
  }
  /** Auftrag an den Bot; blatt = im Fenster warten und danach das Ergebnis zeigen */
  async auftrag(daten, blatt) {
    if (this._wartet) return;
    const nr = `${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
    this._wartet = { nr, key: daten.key, vorn: daten.ids?.[0], blatt };
    if (blatt) { this.kochbuch ||= 'ideen'; this.offen = null; this.auf(`<div class="oben"><h3>Ich blättere im Kochbuch …</h3>${this.zuKnopf}</div><p style="margin:0" role="status">Das dauert ein paar Sekunden.</p>`); }
    this.malen();
    const ende = (t) => { clearTimeout(this._wt); this._wartet = null; this.malen(); this.zurueckZu(); this.sag(t); };
    this._wt = setTimeout(() => ende('Der Rezept-Bot antwortet gerade nicht. Versuch es später nochmal.'), 90000);
    try { await this._hass.callService('mqtt', 'publish', { topic: this.d.config.recipe_topic, payload: JSON.stringify({ ...daten, nr }) }); } catch { ende('Der Rezept-Bot ist gerade nicht erreichbar.'); }
  }
  async fehlt(key) {
    const r = this._rz?.attributes?.rezepte?.[key], neu = [];
    if (!r) return this.zu();
    for (const n of new Set(r.fehlt)) if (await this.liste(n)) neu.push(n);
    this._rueck = neu.length ? { runter: neu } : null;
    this.sag(neu.length ? `${aufzaehlen(neu)} ${neu.length > 1 ? 'stehen' : 'steht'} auf dem Einkaufszettel.` : 'Steht schon alles auf dem Einkaufszettel.', !!neu.length);
  }

  /* Nur bei echter Änderung schreiben, sonst springen Fokus und Animation */
  setze(el, html) { if (el._h !== html) { el._h = html; el.innerHTML = html; } }

  tun(a, v) {
    const f = this.form;
    switch (a) {
      case 'meint': return this.meint();
      case 'suchscan': return this.appScanner((c) => this.sucheCode(c), 'Was suchst du?');
      case 'ort': this.ort = v || null; return this.malen();
      case 'leeren': this.filter = this.el.filter.value = ''; this.malen(); return this.el.filter.focus();
      case 'suchrein': { const q = this.filter.trim(); return this.d && (istBarcode(q) ? this.barcode(q) : this.neu(q)); }
      case 'zettelauf': return this.zettelAuf();
      case 'aufschreiben': return this.einmal(() => this.aufschreiben());
      case 'haken': return this.haken(v);
      case 'streichen': return this.einmal(() => this.streichen(v));
      case 'aufraeumen': return this.einmal(async () => { await this.dienst('remove_completed_items', {}); await this.ladeZettel(); });
      case 'suchzettel': return this.einmal(() => this.aufZettel(v));
      case 'neuladen': this._abo = null; return this.laden();
      case 'zu': return this.zu();
      case 'rueck': return this.rueckgaengig();
      case 'ideen': return this.ideen();
      case 'kochen': return this.auftrag({ aktion: 'neu' }, true);
      case 'andere': return this.auftrag({ aktion: 'neu', ids: v.split(',').map(Number), andere: true }, true);
      case 'ideeweg': return this.weglegen(v ? v.split(',').map(Number) : null);
      case 'damit': return this.auftrag({ aktion: 'neu', ids: [Number(v)] }, true);
      case 'rezept': return this.rezept(v);
      case 'fehlt': return this.einmal(() => this.fehlt(v));
      case 'whatsapp': this.sag('Kommt gleich in die WhatsApp-Gruppe.'); return this.auftrag({ aktion: 'senden', key: v }, false);
      case 'zeigen': this.offen = v; return this.zeigen();
      case 'einraeumen': return this.sucheAuf();
      case 'scan': return this.appScanner();
      case 'nimm': return this.waehle(this.d.products.find((p) => p.id === Number(v)), f?.code);
      case 'neu': return this.neu(this.tipps.trim());
      case 'mehr': f.menge = Math.min(99, f.menge + 1); return this.formular();
      case 'weniger': f.menge = Math.max(1, f.menge - 1); return this.formular();
      case 'tage': f.datum = v === 'nie' ? NIE : plusTage(Number(v)); return this.blattNeu();
      case 'lager': f.ort = Number(v); f.ortneu = null; f.ortfest = true; f.grund = ''; return this.blattNeu();
      case 'ortneu': f.ort = 0; f.ortneu = ''; f.ortfest = true; f.grund = ''; this.formular(); return this.el.dlg.querySelector('#neuort').focus();
      case 'haus': f.haus = !f.haus; f.hausfest = true; if (f.haus) { f.hart = false; f.datum ||= NIE; } return this.blattNeu();
      case 'immer': f.immer = !f.immer; return this.formular();
      case 'hart': f.hart = !f.hart; return this.blattNeu();
      case 'rein': return this.einmal(() => this.rein());
      case 'einheit': f.ge = v; return this.blattNeu();
      case 'groesse': this.setzeGroesse(f, v); return this.blattNeu();
      case 'posten': return this.postenAuf(Number(v));
      case 'nachtragen': { const da = this.ort ? this.karten.filter((k) => k.ort === Number(this.ort)) : this.karten, [erste, ...reihe] = this.ohneGroesse(da); return erste && this.postenAuf(erste, reihe); }
      case 'fuermehr': f.n = Math.min(f.p.menge, f.n + 1); return this.posten();
      case 'fuerweniger': f.n = Math.max(1, f.n - 1); return this.posten();
      case 'voll': f.rest = Number(v); f.genau = ''; return this.posten();
      case 'sichern': return this.einmal(() => this.sichern());
      case 'keinegroesse': return this.einmal(() => this.sichern(KEINE));
      case 'spaeter': return this.weiter(f);
      case 'zurueckartikel': this.form = null; this.offen = f.key; return this.zeigen();
      case 'verbraucht': return this.einmal(() => this.raus(false));
      case 'weggeworfen': return this.einmal(() => this.raus(true));
      case 'geoeffnet': return this.einmal(() => this.oeffnen());
      case 'zettel': return this.einmal(() => this.aufZettel());
      case 'artikel': return this.artikelAuf(Number(v));
      case 'artikelsichern': return this.einmal(() => this.artikelSichern());
      case 'artikelweg': return this.einmal(() => this.artikelWeg());
      case 'platz': return this.platzAuf();
      case 'platzsichern': return this.einmal(() => this.platzSichern());
      case 'platzweg': return this.einmal(() => this.platzWeg());
      case 'immerda': return this.einmal(() => this.immerDa());
    }
  }
  /* Verhindert Doppelbuchungen beim schnellen Tippen */
  async einmal(fn) {
    if (this.arbeitet) return;
    this.arbeitet = true;
    this.el.dlg.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    try { await fn(); } catch (e) { this.sag((e instanceof Error || e?.code === 'kuehli') && e.message || 'Das hat nicht geklappt.'); } finally {
      this.arbeitet = false;
      this.el.dlg.querySelectorAll('button').forEach((b) => { b.disabled = false; });
    }
  }
  auf(html) { this.zettel = false; this.shadowRoot.append(this.el.toast); this.el.dlg.innerHTML = `<div class="blatt">${html}</div>`; if (!this.el.dlg.open) this.el.dlg.showModal(); }
  zu() { this.el.dlg.close(); }
  zuKnopf = `<button class="rund" data-a="zu" aria-label="Schließen">${icon('zu')}</button>`;

  /* --- Produkt ansehen --- */
  zeigen() {
    const k = this.karten.find((x) => x.key === this.offen);
    if (!k) return this.zu();
    const ort = this.d.locations.find((l) => l.id === k.ort)?.name || '';
    this.auf(`<div class="oben">${this.uebersicht?.includes(k.key) ? `<button class="rund" data-a="meint" aria-label="Zurück zur Übersicht">${icon('zurueck')}</button>` : ''}${essen(k.name)}<h3>${esc(k.name)}<p>${esc(ort)}, ${k.anzahl}×${inhalt(k.posten) ? `, ${esc(inhalt(k.posten))}` : ''}</p></h3>${this.zuKnopf}</div>
      ${k.tage < 0 ? `<p class="hinweis weg">${k.p.strict ? 'Das Verbrauchsdatum ist vorbei. Bitte nicht mehr essen.' : k.haus ? 'Das Datum ist vorbei. Schau nach, ob es noch brauchbar ist.' : 'Das MHD ist vorbei. Oft ist es trotzdem noch gut: anschauen, riechen, probieren.'}</p>` : ''}
      <ul class="posten">${k.posten.map((p) => `<li class="eng"><button class="posten-knopf" data-a="posten" data-v="${p.zeile}"><span>${this.postenText(p)}<small>${[p.offen && 'offen', p.tage !== Infinity && p.datum.slice(0, 10).split('-').reverse().join('.')].filter(Boolean).join(', ')}${p.notiz ? '' : ' <span class="frage">Größe eintragen</span>'}</small></span><span class="mhd ${stufe(p.tage)}" style="margin:0">${mhdText(p.tage)}</span></button></li>`).join('')}</ul>
      <button class="haupt" data-a="verbraucht">${icon('haken')}Eins aufgebraucht</button>
      <div class="zwei"><button class="neben" data-a="geoeffnet"${k.offen >= k.menge ? ' disabled' : ''}>${icon('auf')}Angebrochen</button><button class="neben rot" data-a="weggeworfen">${icon('tonne')}Weggeworfen</button>
      ${!k.haus && this._rz && this._rz.state !== 'unavailable' && k.tage >= (k.p.strict ? 0 : -3) ? `<button class="neben ganz" data-a="damit" data-v="${k.id}">${icon('topf')}Was koche ich damit?</button>` : ''}
      <button class="neben ganz" data-a="zettel">${icon('zettel')}Auf den Einkaufszettel</button></div>
      <button class="schalter" role="switch" aria-checked="${k.p.min > 0}" data-a="immerda"><span>Immer da haben<small>Ist es leer, kommt es auf den Einkaufszettel</small></span><i></i></button>
      <button class="neben" data-a="artikel" data-v="${k.id}">Artikel bearbeiten</button>`);
  }
  postenText(p) {
    const g = groesse(p.notiz), n = packungen(p.menge), rest = letzte(p.menge);
    const voll = `${rest < 0.999 ? n - 1 : n}×${g ? ` ${mengeText(g.wert, g.art)}` : ''}`;
    if (rest >= 0.999) return voll;
    const teil = g ? `noch ${mengeText(g.wert * rest, g.art)} von ${mengeText(g.wert, g.art)}` : `noch ${Math.round(rest * 100)} % voll`;
    return n > 1 ? `${voll} und ${teil}` : teil;
  }
  async raus(verdorben) {
    const k = this.karten.find((x) => x.key === this.offen);
    /* Weggeworfen wird der älteste Posten, aufgebraucht zuerst Angebrochenes. Immer genau eine Packung, auch wenn nur noch ein Rest drin ist. */
    const p = verdorben ? k.posten[0] : k.posten.find((x) => x.offen) || k.posten[0];
    const r = await this.ruf('book', { steps: [{ op: 'consume', entry: p.zeile }] });
    this._rueck = { tx: r.tx };
    const text = `${k.name} ${verdorben ? 'weggeworfen' : 'aufgebraucht'}.${r.listed.length ? ' Steht auf dem Einkaufszettel.' : ''}${r.list_error ? ' Der Einkaufszettel war nicht erreichbar.' : ''}`;
    if (this.offen) this.zeigen();
    this.happs(); this.sag(text, true);
  }

  /* --- Größe und Rest eines Postens --- */
  setzeGroesse(f, text) {
    const m = String(text || '').match(/^([\d.,]+)\s*(\S+)$/);
    if (m) { f.gw = m[1]; f.ge = m[2]; }
  }
  /** Eingabe → „450 g“, leer = keine Angabe */
  groesseAus(f) {
    if (!String(f.gw ?? '').trim()) return '';
    const g = groesse(f.gw) || (wertVon(f.gw) > 0 && groesse(`${String(f.gw).trim()} ${f.ge}`));
    if (!g) throw new Error('Die Größe verstehe ich nicht. Schreib zum Beispiel 450.');
    return mengeText(g.wert, g.art);
  }
  masse(f) {
    return `<fieldset class="feld"><legend>Wie viel ist in einer Packung?</legend><div class="masse"><input id="inhalt" type="text" inputmode="decimal" autocomplete="off" aria-label="Inhalt einer Packung" placeholder="450" value="${esc(f.gw)}">${['g', 'kg', 'ml', 'l', 'Stück'].map((e) => `<button data-a="einheit" data-v="${e}" aria-pressed="${f.ge === e}">${e}</button>`).join('')}</div>
      ${f.vorschlag?.length ? `<div class="wahl">${f.vorschlag.map((t) => `<button data-a="groesse" data-v="${esc(t)}" aria-pressed="${`${f.gw} ${f.ge}` === t}">${esc(t)}</button>`).join('')}</div>` : ''}</fieldset>`;
  }
  /** Bekannte Größen: gescannter Barcode zuerst, dann Vorrat, frühere Einkäufe und Open Food Facts */
  async groessen(id, code) {
    const codes = this.d.codes.filter((c) => c.product_id === id || c.code === code).sort((a, b) => (b.code === code) - (a.code === code));
    const aus = (l) => l.map((x) => x.size);
    const roh = [...aus(codes.filter((c) => !code || c.code === code)), ...aus(this.d.stock.filter((e) => e.product_id === id)), ...(this.d.products.find((p) => p.id === id)?.sizes || [])];
    const offen = code ? (codes.some((c) => c.code === code && groesse(c.size)) ? [] : [code]) : codes.filter((c) => !groesse(c.size)).map((c) => c.code).slice(0, 3);
    const neu = [];
    for (const c of offen) neu.push((await this.nachschlagen(c)).size);
    return [...new Set((code ? [...neu, ...roh] : [...roh, ...neu]).map(groesse).filter(Boolean).map((g) => mengeText(g.wert, g.art)))].slice(0, 5);
  }
  /** Name und Größe zu einem Barcode, je Barcode nur einmal gefragt */
  async nachschlagen(code) {
    this._off ||= new Map();
    if (!this._off.has(code)) try { this._off.set(code, await this.ruf('lookup', { code })); } catch { /* nicht erreichbar: ohne Vorschlag */ }
    return this._off.get(code) || { name: '', size: '' };
  }
  /** Vorschläge nachladen, ohne eine angefangene Eingabe zu überschreiben */
  async vorschlagen(f, id, code) {
    const v = await this.groessen(id, code).catch(() => []);
    if (this.form !== f || !v.length || this.arbeitet) return;
    const tippt = this.shadowRoot.activeElement?.id;
    f.vorschlag = v;
    if (!f.gw && !f.fest && tippt !== 'inhalt') this.setzeGroesse(f, v[0]);
    this.nachmalen();
  }
  /** Blatt neu zeichnen, ohne Eingabefeld und Cursor zu verlieren */
  nachmalen() {
    const feld = this.shadowRoot.activeElement, id = feld?.id, stelle = id && feld.type === 'text' ? feld.selectionStart : null, y = this.el.dlg.scrollTop;
    this.blattNeu();
    this.el.dlg.scrollTop = y;
    if (!id) return;
    const x = this.el.dlg.querySelector(`#${id}`); x?.focus({ preventScroll: true });
    if (stelle !== null) x?.setSelectionRange(stelle, stelle);
  }
  blattNeu() { return this.form?.art ? this.artikel() : this.form?.p ? this.posten() : this.formular(); }
  postenAuf(zeile, reihe = null) {
    const k = this.karten.find((x) => x.posten.some((p) => p.zeile === zeile)), p = k?.posten.find((x) => x.zeile === zeile);
    if (!p) return reihe?.length ? this.postenAuf(reihe[0], reihe.slice(1)) : this.zu();
    this.offen = null;
    const g = groesse(p.notiz), f = this.form = { p, k, key: k.key, reihe, n: p.menge, gw: '', ge: 'g', rest: letzte(p.menge), genau: '', fest: p.notiz === KEINE, datum: p.datum || NIE, ort: k.ort };
    if (g) this.setzeGroesse(f, mengeText(g.wert, g.art));
    this.posten();
    this.vorschlagen(f, k.id);
  }
  posten() {
    const f = this.form, p = f.p, mehrere = !p.offen && p.menge > 1.001;
    let g = null; try { g = groesse(this.groesseAus(f)); } catch { /* noch beim Tippen */ }
    const rest = [[1, 'Voll'], [0.75, 'Dreiviertel'], [0.5, 'Halb'], [0.25, 'Viertel']];
    this.auf(`<div class="oben">${f.reihe ? essen(f.k.name) : `<button class="rund" data-a="zurueckartikel" aria-label="Zurück">${icon('zurueck')}</button>`}<h3>${esc(f.k.name)}<p>${f.reihe ? `${f.reihe.length ? `Danach noch ${f.reihe.length}` : 'Das ist die letzte'}` : this.postenText(p)}</p></h3>${this.zuKnopf}</div>
      ${this.masse(f)}
      ${mehrere ? `<div class="feld"><span>Für wie viele der ${packungen(p.menge)} Packungen gilt das?</span><div class="menge"><button class="rund" data-a="fuerweniger" aria-label="Weniger">${icon('minus')}</button><output>${packungen(f.n)}</output><button class="rund" data-a="fuermehr" aria-label="Mehr">${icon('plus')}</button></div></div>` : ''}
      ${!mehrere || f.n === 1 ? `<fieldset class="feld"><legend>Wie viel ist noch drin?</legend><div class="wahl">${rest.map(([v, t]) => `<button data-a="voll" data-v="${v}" aria-pressed="${!f.genau && Math.abs(f.rest - v) < 0.001}">${t}</button>`).join('')}</div>${g ? `<label class="feld"><span>Oder genau, in ${g.art === 'st' ? 'Stück' : g.art}</span><input id="genau" type="text" inputmode="decimal" autocomplete="off" placeholder="${zahl(Math.round(g.wert * f.rest))}" value="${esc(f.genau)}"></label>` : ''}</fieldset>` : ''}
      ${f.reihe ? '' : `<fieldset class="feld"><legend>Haltbar bis</legend><input id="datum" type="date" aria-label="Haltbar bis" value="${f.datum === NIE ? '' : esc(f.datum)}"><div class="wahl"><button data-a="tage" data-v="nie" aria-pressed="${f.datum === NIE}">Ohne Datum</button></div></fieldset>
      <fieldset class="feld"><legend>Wo liegt es?</legend><div class="wahl">${this.d.locations.map((l) => `<button data-a="lager" data-v="${l.id}" aria-pressed="${f.ort === l.id}">${esc(l.name)}</button>`).join('')}</div></fieldset>`}
      <button class="haupt" data-a="sichern">${icon('haken')}Speichern</button>
      ${f.reihe ? `<div class="zwei"><button class="neben" data-a="keinegroesse">Braucht keine Größe</button><button class="neben" data-a="spaeter">Später</button></div>` : ''}`);
  }
  weiter(f) { return f.reihe?.length ? this.postenAuf(f.reihe[0], f.reihe.slice(1)) : f.reihe ? this.zu() : (this.form = null, this.offen = this.karten.some((k) => k.key === f.key) ? f.key : null, this.offen ? this.zeigen() : this.zu()); }
  async sichern(fest) {
    const f = this.form, neu = fest || this.groesseAus(f) || (f.p.notiz === KEINE ? KEINE : null), g = groesse(neu);
    const einzeln = f.p.offen || f.p.menge <= 1.001 || f.n === 1;
    let rest = f.rest;
    if (einzeln && !fest && String(f.genau).trim()) {
      if (!g) throw new Error('Dafür brauche ich zuerst die Packungsgröße.');
      const w = wertVon(f.genau);
      if (!(w >= 0)) throw new Error('Den Rest verstehe ich nicht. Schreib zum Beispiel 200.');
      rest = w / g.wert;
      if (rest > 1.001) throw new Error(`Mehr als ${mengeText(g.wert, g.art)} passt nicht in die Packung.`);
      if (rest < 0.005) throw new Error('Ist sie leer? Dann tippe beim Artikel auf „Eins aufgebraucht“.');
    }
    if (!f.datum) throw new Error('Bis wann ist es haltbar?');
    /* Größe am Barcode merken, von dem der Vorschlag kam */
    const c = g && this.d.codes.find((x) => x.product_id === f.k.id && !x.size && (() => { const o = groesse(this._off?.get(x.code)?.size); return o && o.art === g.art && o.wert === g.wert; })());
    const r = await this.ruf('measure', {
      entry_id: f.p.zeile, size: neu, ...(c && { code: c.code }), ...(!fest && { date: f.datum === NIE ? null : f.datum, location_id: f.ort }),
      ...(!f.p.offen && !fest && f.n < f.p.menge - 0.001 && { count: f.n }), ...(einzeln && !fest && Math.abs(rest - letzte(f.p.menge)) > 0.001 && { rest }),
    });
    this._rueck = r.changed ? { tx: r.tx } : null;
    f.key = `${f.k.id}-${f.ort}`;
    /* Von drei Gläsern erst eins eingetragen: der Rest kommt gleich als Nächstes */
    if (f.reihe && !fest && this.ohneGroesse().includes(f.p.zeile) && neu) f.reihe = [f.p.zeile, ...f.reihe];
    this.weiter(f);
    this.sag(r.changed ? `${f.k.name}: gespeichert.` : 'Es hat sich nichts geändert.', r.changed);
  }
  async oeffnen() {
    const k = this.karten.find((x) => x.key === this.offen);
    const r = await this.ruf('book', { steps: [{ op: 'open', entry: k.posten.find((p) => !p.offen).zeile }] });
    this._rueck = { tx: r.tx };
    if (this.offen) this.zeigen();
    this.sag(`${k.name} ist angebrochen.`, true);
  }
  async immerDa() {
    const k = this.karten.find((x) => x.key === this.offen);
    await this.ruf('update_product', { product_id: k.id, min: k.p.min > 0 ? 0 : 1 });
    if (this.offen) this.zeigen();
  }

  /* --- Artikel und Plätze pflegen --- */
  artikelAuf(id) {
    const p = this.d.products.find((x) => x.id === id);
    if (!p) return this.zu();
    this.form = { art: p, text: p.name, haus: istHaus(p), hart: p.strict, key: this.offen }; this.offen = null;
    this.artikel();
  }
  artikel() {
    const f = this.form, n = this.d.stock.filter((e) => e.product_id === f.art.id).reduce((s, e) => s + packungen(e.amount), 0);
    this.auf(`<div class="oben">${f.key ? `<button class="rund" data-a="zurueckartikel" aria-label="Zurück">${icon('zurueck')}</button>` : ''}<h3>Artikel bearbeiten</h3>${this.zuKnopf}</div>
      <label class="feld"><span>Name</span><input id="umname" type="text" maxlength="100" value="${esc(f.text)}" autocomplete="off"></label>
      <button class="schalter" role="switch" aria-checked="${f.haus}" data-a="haus"><span>Kein Lebensmittel<small>Kommt nie in ein Rezept</small></span><i></i></button>
      ${f.haus ? '' : `<button class="schalter" role="switch" aria-checked="${f.hart}" data-a="hart"><span>Verbrauchsdatum<small>Für Hackfleisch, Geflügel und frischen Fisch</small></span><i></i></button>`}
      <button class="haupt" data-a="artikelsichern">${icon('haken')}Speichern</button>
      ${f.sicher ? `<p class="hinweis weg">${n ? `${n}× im Vorrat verschwindet mit. ` : ''}Das lässt sich nicht rückgängig machen.</p>` : ''}
      <button class="neben rot" data-a="artikelweg">${icon('tonne')}${f.sicher ? 'Ja, endgültig löschen' : 'Artikel löschen'}</button>`);
  }
  async artikelSichern() {
    const f = this.form;
    await this.ruf('update_product', { product_id: f.art.id, name: f.text, house: f.haus, strict: !f.haus && f.hart });
    this.weiter(f); this.sag(`${f.text.trim()}: gespeichert.`);
  }
  async artikelWeg() {
    const f = this.form;
    if (!f.sicher) { f.sicher = true; return this.artikel(); }
    await this.ruf('delete_product', { product_id: f.art.id });
    this.zu(); this.sag(`${f.art.name} gelöscht.`);
  }
  platzAuf() {
    const name = this.ortName(Number(this.ort)), voll = this.karten.some((k) => k.ort === Number(this.ort));
    this.offen = null; this.form = null;
    this.auf(`<div class="oben"><h3>Platz bearbeiten</h3>${this.zuKnopf}</div>
      <label class="feld"><span>Name</span><input id="platzname" type="text" maxlength="100" value="${esc(name)}" autocomplete="off"></label>
      <button class="haupt" data-a="platzsichern">${icon('haken')}Speichern</button>
      ${voll ? '<p style="margin:0;color:var(--leise)">Löschen geht erst, wenn hier nichts mehr liegt.</p>' : `<button class="neben rot" data-a="platzweg">${icon('tonne')}Platz löschen</button>`}`);
  }
  async platzSichern() {
    const name = this.el.dlg.querySelector('#platzname').value.trim();
    if (!name) throw new Error('Wie heißt der Platz?');
    await this.ruf('rename_location', { location_id: Number(this.ort), name });
    this.zu(); this.sag(`${name}: gespeichert.`);
  }
  async platzWeg() {
    const name = this.ortName(Number(this.ort));
    await this.ruf('delete_location', { location_id: Number(this.ort) });
    this.ort = null; this.zu(); this.malen(); this.sag(`${name} gelöscht.`);
  }

  /* --- Einkaufszettel --- */
  async punkte() { return (await this._hass.callWS({ type: 'todo/item/list', entity_id: this.d.config.list })).items; }
  dienst(name, daten) { return this._hass.callService('todo', name, daten, { entity_id: this.d.config.list }); }
  /** true = neu eingetragen, false = stand schon drauf. Erledigtes mit gleichem Namen wird wieder offen statt doppelt. */
  async liste(name) {
    const da = (await this.punkte()).filter((i) => gleich(i.summary, name));
    if (da.some((i) => i.status === 'needs_action')) return false;
    await (da.length ? this.dienst('update_item', { item: da[0].uid || da[0].summary, status: 'needs_action' }) : this.dienst('add_item', { item: name }));
    return true;
  }
  async ladeZettel() {
    if (!this._l || this._l.state === 'unavailable' || this._hakt) return this.zettelMalen();
    const nr = this._znr = (this._znr || 0) + 1;
    try { const p = await this.punkte(); if (nr === this._znr && !this._hakt) this._z = p; } catch { /* alter Stand bleibt stehen */ }
    this.zettelMalen();
  }
  zettelZeile() {
    if (!this._l || this._l.state === 'unavailable' || !this._z) return '';
    const s = zettelStand(this._z);
    return `<button data-a="zettelauf">${icon('zettel')}<span><b>${s.titel}</b><small>${esc(s.unter)}</small></span></button>`;
  }
  zettelMalen() {
    if (!this.shadowRoot) return;
    this.setze(this.el.zettel, this.zettelZeile());
    if (this.zettel) this.setze(this.el.dlg.querySelector('.punkte'), this.punkteHtml());
  }
  punkteHtml() {
    const s = zettelStand(this._z);
    const zeile = (i) => { const id = esc(i.uid || i.summary), zu = i.status === 'completed'; return `<div class="punkt"><button role="checkbox" aria-checked="${zu}" data-a="haken" data-v="${id}"><span class="kreis">${icon('haken')}</span><span class="was">${esc(i.summary)}${i.description ? `<small>${esc(i.description)}</small>` : ''}</span></button>${zu ? '' : `<button class="rund" data-a="streichen" data-v="${id}" aria-label="${esc(i.summary)} streichen">${icon('zu')}</button>`}</div>`; };
    return `${s.offen.map(zeile).join('') || '<p style="margin:0;color:var(--leise)">Alles da, nichts zu kaufen.</p>'}${s.fertig.length ? `<div class="titel" style="margin-top:12px"><h4>Erledigt</h4><button class="neben" data-a="aufraeumen">${icon('tonne')}Erledigtes löschen</button></div>${s.fertig.map(zeile).join('')}` : ''}`;
  }
  zettelAuf() {
    this.offen = null; this.form = null; this.kochbuch = false; this.uebersicht = null;
    this.auf(`<div class="oben"><h3>Einkaufszettel</h3>${this.zuKnopf}</div><div class="zeile"><input id="fehlendes" type="text" aria-label="Was fehlt?" placeholder="Was fehlt?" autocomplete="off" enterkeyhint="done"><button class="rund" style="width:50px;height:50px;border-radius:14px" data-a="aufschreiben" aria-label="Aufschreiben">${icon('plus')}</button></div><div class="punkte"></div>`);
    this.zettel = true; this.zettelMalen(); this.ladeZettel();
  }
  async aufschreiben() {
    const feld = this.el.dlg.querySelector('#fehlendes'), name = feld?.value.trim();
    if (!name) return feld?.focus();
    const neu = await this.liste(name);
    feld.value = ''; await this.ladeZettel(); feld.focus();
    if (!neu) this.sag(`${name} steht schon drauf.`);
  }
  /** Sofort umschalten, im Laden tippt man schnell hintereinander */
  async haken(id) {
    const i = this._z?.find((x) => (x.uid || x.summary) === id);
    if (!i) return;
    const vor = i.status; i.status = vor === 'completed' ? 'needs_action' : 'completed';
    this._hakt = (this._hakt || 0) + 1; this.zettelMalen();
    try { await this.dienst('update_item', { item: id, status: i.status }); } catch { i.status = vor; this.sag('Das hat nicht geklappt. Der Einkaufszettel ist gerade nicht erreichbar.'); }
    this._hakt--; await this.ladeZettel();
  }
  async streichen(id) {
    const i = this._z?.find((x) => (x.uid || x.summary) === id);
    if (!i) return;
    await this.dienst('remove_item', { item: id });
    this._rueck = { rauf: { item: i.summary, ...(i.description && { description: i.description }) } };
    await this.ladeZettel(); this.sag(`${i.summary} gestrichen.`, true);
  }
  async aufZettel(frei) {
    const k = frei ? { name: frei } : this.karten.find((x) => x.key === this.offen);
    const neu = await this.liste(k.name);
    this._rueck = neu ? { runter: k.name } : null;
    this.sag(neu ? `${k.name} steht auf dem Einkaufszettel.` : `${k.name} stand schon drauf.`, neu);
  }

  /* --- Einräumen --- */
  sucheAuf(hinweis = '', code = '') {
    this.form = code ? { code } : null; this.offen = null; this.tipps = '';
    const app = this._hass?.auth?.external?.config?.hasBarCodeScanner;
    this.auf(`<div class="oben"><h3>Was kommt rein?</h3>${this.zuKnopf}</div>${hinweis ? `<p class="hinweis">${esc(hinweis)}</p>` : ''}
      <div class="zeile"><input id="suche" type="text" aria-label="Name oder Barcode" placeholder="Name oder Barcode" autocomplete="off" enterkeyhint="done">${app ? `<button class="rund" style="width:50px;height:50px;border-radius:14px" data-a="scan" aria-label="Barcode scannen">${icon('scan')}</button>` : ''}</div><div class="treffer"></div>`);
    this.treffer(); this.el.dlg.querySelector('#suche').focus();
  }
  treffer() {
    const q = this.tipps.trim(), name = trenne(q).name;
    const p = (this.d?.products || []).filter((x) => passt(x.name, name)).sort((a, b) => a.name.localeCompare(b.name, 'de')).slice(0, 7);
    const neu = q && !istBarcode(q) && !(this.d?.products || []).some((x) => gleich(x.name, name));
    this.el.dlg.querySelector('.treffer').innerHTML = p.map((x) => `<button data-a="nimm" data-v="${x.id}">${essen(x.name)}<span>${esc(x.name)}</span></button>`).join('') + (neu ? `<button data-a="neu"><span class="bild" style="color:var(--tint)">${icon('plus')}</span><span>${esc(this.tipps.trim())}<small>Neu anlegen</small></span></button>` : '');
  }
  eingabe(t) {
    if (t.id === 'filter') { this.filter = t.value; if (t.value.trim()) this.ort = null; this.malen(); }
    if (t.id === 'suche') { this.tipps = t.value; this.treffer(); }
    if (t.id === 'name' && this.form) {
      const f = this.form, vor = JSON.stringify([f.ort, f.ortneu, f.haus]);
      f.name = t.value; this.einordnen(f);
      if (vor !== JSON.stringify([f.ort, f.ortneu, f.haus])) this.nachmalen();
    }
    if (t.id === 'umname' && this.form) this.form.text = t.value;
    if (t.id === 'neuort' && this.form) { this.form.ortneu = t.value; this.form.ortfest = true; }
    if (t.id === 'inhalt' && this.form) { this.form.gw = t.value; this.el.dlg.querySelectorAll('[data-a=groesse]').forEach((b) => b.setAttribute('aria-pressed', false)); }
    if (t.id === 'genau' && this.form) { this.form.genau = t.value; this.el.dlg.querySelectorAll('[data-a=voll]').forEach((b) => b.setAttribute('aria-pressed', false)); }
    if (t.id === 'datum' && this.form) { this.form.datum = t.value; this.el.dlg.querySelectorAll('[data-a=tage]').forEach((b) => b.setAttribute('aria-pressed', false)); }
  }
  neu(roh, code = this.form?.code) {
    const { name, groesse: gr } = trenne(roh);
    const da = this.d.products.find((p) => gleich(p.name, name));
    if (da) return this.waehle(da, code, gr);
    this.offen = null;
    this.form = { neu: true, name, code, menge: 1, datum: '', immer: true, hart: false, gw: '', ge: 'g' };
    this.einordnen(this.form);
    this.setzeGroesse(this.form, gr);
    this.formular();
    if (code && !gr) this.vorschlagen(this.form, 0, code);
  }
  /** Platz und Art aus dem Namen ableiten, solange nichts von Hand gewählt ist */
  einordnen(f) {
    if (!f.hausfest) { const h = istHaus({ name: f.name }); if (h && !f.datum) f.datum = NIE; else if (!h && f.haus && f.datum === NIE) f.datum = ''; f.haus = h; }
    if (f.ortfest) return;
    const p = platzFuer(f.name, this.d.locations);
    f.ort = p.ort || (p.neu ? 0 : (this.ort || this.d.locations.find((l) => /vorrat/i.test(l.name))?.id || this.d.locations[0]?.id));
    f.ortneu = p.neu || null; f.grund = p.grund || 'Da bin ich mir nicht sicher. Wähl bitte den Platz.';
  }
  waehle(p, code, gr = '') {
    this.offen = null;
    this.form = { id: p.id, name: p.name, code, menge: 1, datum: p.undated ? NIE : '', ort: p.location_id, grund: 'Da liegt es sonst auch.', gw: '', ge: 'g' };
    this.setzeGroesse(this.form, gr);
    this.formular();
    this.vorschlagen(this.form, p.id, code);
  }
  formular() {
    const f = this.form, chips = [[3, '3 Tage'], [7, '1 Woche'], [14, '2 Wochen'], [30, '1 Monat'], [180, '6 Monate'], [365, '1 Jahr'], ['nie', 'Ohne Datum']];
    this.auf(`<div class="oben"><button class="rund" data-a="einraeumen" aria-label="Zurück">${icon('zurueck')}</button><h3>${f.neu ? 'Neu im Vorrat' : esc(f.name)}</h3>${this.zuKnopf}</div>
      ${f.neu ? `<label class="feld"><span>Name</span><input id="name" type="text" value="${esc(f.name)}" autocomplete="off"></label>` : ''}
      <div class="feld"><span>Wie viele?</span><div class="menge"><button class="rund" data-a="weniger" aria-label="Weniger">${icon('minus')}</button><output>${f.menge}</output><button class="rund" data-a="mehr" aria-label="Mehr">${icon('plus')}</button></div></div>
      ${this.masse(f)}
      <fieldset class="feld"><legend>Haltbar bis</legend><input id="datum" type="date" aria-label="Haltbar bis" value="${f.datum === NIE ? '' : esc(f.datum)}"><div class="wahl">${chips.map(([v, t]) => `<button data-a="tage" data-v="${v}" aria-pressed="${f.datum === (v === 'nie' ? NIE : plusTage(v))}">${t}</button>`).join('')}</div></fieldset>
      <fieldset class="feld"><legend>Wohin?</legend>${f.grund ? `<p class="grund">${esc(f.grund)}${f.ortneu ? ` Den Platz „${esc(f.ortneu)}“ lege ich neu an.` : ''}</p>` : ''}<div class="wahl">${this.d.locations.map((l) => `<button data-a="lager" data-v="${l.id}" aria-pressed="${f.ort === l.id}">${esc(l.name)}</button>`).join('')}<button data-a="ortneu" aria-pressed="${typeof f.ortneu === 'string'}">Neuer Platz</button></div>${typeof f.ortneu === 'string' ? `<input id="neuort" type="text" aria-label="Name des neuen Platzes" placeholder="z. B. Bad" autocomplete="off" value="${esc(f.ortneu)}">` : ''}</fieldset>
      ${f.neu ? `<button class="schalter" role="switch" aria-checked="${f.immer}" data-a="immer"><span>Immer da haben<small>Ist es leer, kommt es auf den Einkaufszettel</small></span><i></i></button><button class="schalter" role="switch" aria-checked="${!!f.haus}" data-a="haus"><span>Kein Lebensmittel<small>Kommt nie in ein Rezept</small></span><i></i></button>${f.haus ? '' : `<button class="schalter" role="switch" aria-checked="${f.hart}" data-a="hart"><span>Verbrauchsdatum<small>Für Hackfleisch, Geflügel und frischen Fisch</small></span><i></i></button>`}` : ''}
      <button class="haupt" data-a="rein">${icon('haken')}Rein damit</button>`);
  }
  async rein() {
    const f = this.form, name = f.name.trim();
    if (!name) throw new Error('Wie heißt es denn?');
    if (!f.datum) throw new Error('Bis wann ist es haltbar?');
    const platz = String(f.ortneu ?? '').trim();
    if (!f.ort && !platz) throw new Error('Wohin soll es?');
    const note = this.groesseAus(f) || null;
    const r = await this.ruf('add', {
      name, amount: f.menge, date: f.datum === NIE ? null : f.datum, size: note, keep: !!f.immer, house: f.neu ? !!f.haus : null, strict: !!f.hart,
      ...(f.id && { product_id: f.id }), ...(f.code && { code: f.code }), ...(f.ort ? { location_id: f.ort } : { location: platz }),
    });
    this._rueck = { tx: r.tx };
    const text = `${f.menge}× ${r.product}${note ? ` (${note})` : ''} eingeräumt: ${r.location}.${r.checked.length ? ' Vom Einkaufszettel abgehakt.' : ''}${r.list_error ? ' Der Einkaufszettel war nicht erreichbar.' : ''}`;
    this.form = null;
    this.happs(); this.sucheAuf(); this.sag(text, true);
  }

  /* --- Scannen --- */
  async barcode(code) {
    if (!this.d) return;
    const f = this.form;
    if (f?.name !== undefined) {
      if (f.code === code) { f.menge = Math.min(99, f.menge + 1); return this.formular(); }
      return this.sag(`Erst ${f.name || 'das hier'} einräumen, dann weiter scannen.`);
    }
    const p = this.d.products.find((x) => x.id === this.d.codes.find((c) => kern(c.code) === kern(code))?.product_id);
    if (p) return this.waehle(p, code);
    if (this._sucht) return;
    this._sucht = true;
    this.auf(`<div class="oben"><h3>Ich schlage nach …</h3>${this.zuKnopf}</div><p style="margin:0">Barcode ${esc(code)}</p>`);
    const { name } = await this.nachschlagen(code);
    this._sucht = false;
    if (!this.el.dlg.open) return;
    if (name) return this.neu(name, code);
    this.sucheAuf('Den Barcode kenne ich noch nicht. Such den Artikel oder gib den Namen ein, dann merke ich ihn mir.', code);
  }
  /* Handscanner tippen den Code sehr schnell und schließen mit Enter ab */
  scannerTaste(e) {
    const jetzt = e.timeStamp;
    if (jetzt - (this._letzte || 0) > 60) this._puffer = '';
    this._letzte = jetzt;
    if (/^\d$/.test(e.key)) { this._puffer += e.key; return; }
    if (e.key !== 'Enter') { if (e.key.length === 1) this._puffer = ''; return; }
    const code = this._puffer; this._puffer = '';
    if (!istBarcode(code)) return;
    const ziel = e.composedPath()[0];
    /* Fremde Eingabefelder auf derselben Seite in Ruhe lassen */
    if (/^(INPUT|TEXTAREA)$/.test(ziel?.tagName) && ziel.getRootNode() !== this.shadowRoot) return;
    e.preventDefault(); e.stopPropagation();
    if (ziel?.id === 'name' && this.form) { this.form.name = ziel.value = ziel.value.replace(code, ''); }
    if (ziel?.id === 'filter') return this.sucheCode(code);
    this.barcode(code);
  }
  /* Kamera-Scanner der Home-Assistant-App */
  appScanner(fertig = (c) => this.barcode(c), title = 'Was kommt rein?') {
    const x = this._hass.auth.external, alt = x._commandHandler;
    this.scanEnde = () => { x._commandHandler = alt; this.scanEnde = null; };
    x._commandHandler = (m) => {
      if (m.command !== 'bar_code/scan_result' && m.command !== 'bar_code/aborted') return alt ? alt.call(x, m) : false;
      x.fireMessage({ id: m.id, type: 'result', success: true, result: null });
      if (m.command === 'bar_code/scan_result') { x.fireMessage({ type: 'bar_code/close' }); fertig(String(m.payload.rawValue)); }
      this.scanEnde?.();
      return true;
    };
    x.fireMessage({ type: 'bar_code/scan', payload: { title, description: 'Halte den Barcode vor die Kamera.' } });
  }

  /* --- Meldungen --- */
  sag(text, rueck = false) {
    const t = this.el.toast;
    if (!rueck) this._rueck = null;
    t.querySelector('span').textContent = text;
    t.querySelector('button').hidden = !rueck;
    t.querySelector('button').style.display = rueck ? '' : 'none';
    /* Im offenen Blatt muss die Meldung selbst im Dialog liegen, sonst ist sie nicht antippbar */
    (this.el.dlg.open ? this.el.dlg : this.shadowRoot).append(t);
    if (t.matches(':popover-open')) t.hidePopover();
    t.showPopover();
    clearTimeout(this._tt); this._tt = setTimeout(() => t.isConnected && t.matches(':popover-open') && t.hidePopover(), rueck ? 8000 : 4500);
  }
  rueckgaengig() {
    const r = this._rueck;
    if (!r) return;
    this._rueck = null;
    return this.einmal(async () => {
      const e = r.tx && await this.ruf('undo', { tx: r.tx });
      for (const item of [r.runter || []].flat()) await this.dienst('remove_item', { item });
      if (r.rauf) await this.dienst('add_item', r.rauf);
      if (!r.tx) await this.ladeZettel();
      if (this.offen) this.zeigen();
      this.sag(`Rückgängig gemacht.${e?.list_error ? ' Nur der Einkaufszettel war nicht erreichbar.' : ''}`);
    });
  }
  happs() { this.el.kopf.classList.remove('happs'); void this.el.kopf.offsetWidth; this.el.kopf.classList.add('happs'); setTimeout(() => this.el.kopf.classList.remove('happs'), 600); }
}

/* ---------- Eigene Seite in der Seitenleiste ---------- */
class KuehliPanel extends HTML {
  set narrow(n) { this._schmal = n; this.menue(); }
  /** Nur nötig, wenn die Seitenleiste nicht zu sehen ist */
  menue() { const b = this.shadowRoot?.querySelector('button'); if (b) b.hidden = !this._schmal && this._hass?.dockedSidebar !== 'always_hidden'; }
  set hass(h) {
    if (!this.karte) {
      this.attachShadow({ mode: 'open' }).innerHTML = '<style>:host{display:block;min-height:100%;background:var(--primary-background-color)}header{display:flex;align-items:center;gap:8px;min-height:56px;padding:env(safe-area-inset-top,0px) 12px 0}header button{width:44px;height:44px;border:0;border-radius:50%;background:none;color:var(--primary-text-color);cursor:pointer}header button[hidden]{display:none}header button svg{width:24px;height:24px;display:block;margin:auto;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}h1{margin:0 4px;font-size:20px;font-weight:500;color:var(--primary-text-color)}main{max-width:1100px;margin:auto;padding:4px 12px calc(16px + env(safe-area-inset-bottom,0px))}</style><header><button aria-label="Menü"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button><h1>Kühli</h1></header><main></main>';
      this.shadowRoot.querySelector('button').addEventListener('click', () => this.dispatchEvent(new Event('hass-toggle-menu', { bubbles: true, composed: true })));
      this.karte = document.createElement('kuehli-card'); this.karte.setConfig({});
      this.shadowRoot.querySelector('main').append(this.karte);
    }
    this._hass = h; this.karte.hass = h; this.menue();
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('kuehli-card')) {
  customElements.define('kuehli-card', KuehliCard);
  customElements.define('kuehli-panel', KuehliPanel);
  (window.customCards ||= []).push({ type: 'kuehli-card', name: 'Kühli', description: 'Vorrat, Haltbarkeit und Einkaufszettel' });
}
