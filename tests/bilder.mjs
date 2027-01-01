// Bilder für die README aus dem Test-HA aufnehmen, mit „en“ auf Englisch nach docs/bilder/en. Vorher: tests/ha.sh start, node tests/ha.mjs, node tests/fuellen.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process';
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', en = process.argv[2] === 'en', ZIEL = path.resolve(import.meta.dirname, en ? '../docs/bilder/en' : '../docs/bilder'), P = 9333;
const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'kuehli-')), w = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(ZIEL, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${P}`, `--user-data-dir=${profil}`, '--no-first-run', '--hide-scrollbars', `--lang=${en ? 'en-GB' : 'de'}`, 'about:blank'], { stdio: 'ignore' });
try {
  let ziel; for (let i = 0; i < 40 && !ziel; i++) { await w(250); ziel = await fetch(`http://127.0.0.1:${P}/json`).then((r) => r.json()).then((l) => l.find((x) => x.type === 'page')).catch(() => 0); }
  const ws = new WebSocket(ziel.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; });
  let nr = 0; const offen = new Map(); ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) offen.get(m.id)?.(m); };
  const cdp = (method, params = {}) => new Promise((r, n) => { const id = ++nr; offen.set(id, (m) => m.error ? n(new Error(m.error.message)) : r(m.result)); ws.send(JSON.stringify({ id, method, params })); });
  const js = async (x) => { const r = await cdp('Runtime.evaluate', { expression: `(async()=>{${x}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
  const größe = (b, h, mobil) => cdp('Emulation.setDeviceMetricsOverride', { width: b, height: h, deviceScaleFactor: 2, mobile: mobil });
  const foto = async (name) => { await w(500); fs.writeFileSync(path.join(ZIEL, `${name}.png`), Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64')); console.log(name); };
  const thema = (d) => cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: d ? 'dark' : 'light' }] });
  const holen = `const tief=(r,s)=>{const q=r.querySelector(s);if(q)return q;for(const e of r.querySelectorAll('*'))if(e.shadowRoot){const x=tief(e.shadowRoot,s);if(x)return x}};const k=tief(document,'kuehli-card'),s=k.shadowRoot,D=k.el.dlg,w=(ms)=>new Promise(r=>setTimeout(r,ms));const tap=async(q)=>{((D.open&&D.querySelector(q))||s.querySelector(q)).click();await w(350)};const oeffne=async(n)=>{k.zu();await w(200);k.offen=k.karten.find(x=>x.name===n).key;k.zeigen();await w(300)};`;
  await cdp('Page.enable'); await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.selectedLanguage='"${en ? 'en' : 'de'}"'}catch{}` }); await thema(false); await größe(1100, 1000, false);
  await cdp('Page.navigate', { url: 'http://localhost:8199/local/rein.html' });
  for (let i = 0; i < 40; i++) { await w(500); if (await js(`${holen.split('const k=')[0]}return !!tief(document,'kuehli-card')?.karten?.length`).catch(() => 0)) break; }
  await js(`${holen}for(const n of ${en ? "['Bananas','Coffee']" : "['Bananen','Kaffee']"})await k.liste(n);await k.ladeZettel()`);
  await foto('uebersicht');
  await größe(390, 844, true); await foto('handy');
  await js(`${holen}await oeffne('${en ? 'Milk' : 'Milch'}');D.scrollTop=0`); await foto('artikel');
  await js(`${holen}k.zu();await w(200);k.sucheAuf();k.neu('${en ? 'Chicken breast' : 'Hähnchenbrust'} 400 g');await w(300);D.querySelector('[data-a=tage][data-v="3"]').click();await w(300);D.scrollTop=0;k.shadowRoot.activeElement?.blur()`); await foto('einraeumen');
  await js(`${holen}k.zu();await w(200);k.zettelAuf();await w(500);k.shadowRoot.activeElement?.blur()`); await foto('zettel');
  await js(`${holen}k.zu();k.ort=String(k.d.locations.find(l=>l.name==='${en ? 'Bathroom' : 'Bad'}').id);k.malen()`); await foto('haushalt');
  await js(`${holen}k.ort=null;k.malen();window.scrollTo(0,0)`); await thema(true); await w(800); await foto('dunkel');
  // Titelbild und Icon
  await thema(false); const bild = (n) => `data:image/png;base64,${fs.readFileSync(path.join(ZIEL, `${n}.png`)).toString('base64')}`;
  const svg = await js(`${holen}return s.querySelector('.kopf svg').outerHTML`).catch(() => '');
  const froh = svg.replace(/<path d="M33 38l11-4M71 38l-11-4"[^>]*>/, '').replace(/(class="mund" d=")[^"]+/, '$1M38 62Q52 79 66 62');
  const seite = async (html, b, h, name, transparent) => { await größe(b, h, false); if (transparent) await cdp('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } }); await cdp('Page.navigate', { url: 'about:blank' }); await w(200); await js(`document.body.innerHTML=${JSON.stringify(html)}`); await foto(name); };
  await seite(`<style>body{margin:0;overflow:hidden;font-family:'Segoe UI',system-ui,sans-serif;color:#12303a}.a{position:relative;width:1280px;height:640px;background:linear-gradient(120deg,#dff3fa,#c9ead9)}.t{position:absolute;left:70px;top:120px;width:470px}.t svg{width:150px;display:block}h1{font-size:84px;margin:18px 0 6px;line-height:1}p{font-size:29px;line-height:1.35;margin:0;color:#33545f}img{position:absolute;border:9px solid #14242b;background:#14242b;box-shadow:0 30px 60px #0c2f3c47}.g{width:600px;left:600px;top:70px;border-radius:26px}.k{width:210px;left:1030px;top:160px;border-radius:32px}</style><div class="a"><div class="t">${froh}<h1>Kühli</h1><p>${en ? "What is left, what expires soon and what do you need?<br>Your supplies in Home Assistant." : 'Was ist noch da, was muss bald weg und was fehlt?<br>Dein Vorrat in Home Assistant.'}</p></div><img class="g" src="${bild('uebersicht')}"><img class="k" src="${bild('dunkel')}"></div>`, 1280, 640, 'titel');
  if (!en) await seite(`<style>body{margin:0;overflow:hidden}svg{width:128px;height:128px;display:block}</style>${froh}`, 128, 128, 'icon', true);
  if (!en) { const brand = path.resolve(ZIEL, '../../custom_components/kuehli/brand'); fs.renameSync(path.join(ZIEL, 'icon.png'), path.join(brand, 'icon.png')); }
  ws.close();
} finally { chrome.kill(); await w(800); fs.rmSync(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 }); }
