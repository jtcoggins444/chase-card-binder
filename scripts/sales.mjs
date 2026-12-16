// Chase Card Binder - daily look for sales and discount codes at card sites (the Store finder's shops, shops Taylor
// added in the app, and a few big singles sellers). Reads each site's home page and a sale page, keeps the lines that
// announce a sale or a code (announcement bars, banners, "/discount/CODE" links), and sends a phone alert (ntfy) for
// sales it hasn't seen before. Writes data/sales.json for the app:
//   {t, s: [[domain, name, [[kind, text, pct, code, firstSeen], ...], error], ...]}   kind: sale | ship | signup
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const Root = join(dirname(fileURLToPath(import.meta.url)), '..'), Data = join(Root, 'data');
const log = m => console.log(new Date().toISOString().slice(11, 19) + '  ' + m);
const H = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'en-US,en;q=0.9' };
// big singles sellers watched for sales even though their stock isn't in the Store finder
const EXTRA = [['granddadcards.shop', 'Granddad Cards'], ['tcgplayer.com', 'TCGplayer'], ['trollandtoad.com', 'Troll and Toad'], ['coolstuffinc.com', 'CoolStuffInc'], ['gamenerdz.com', 'GameNerdz']];

const prevPath = join(Data, 'sales.json'), first = !existsSync(prevPath);
const prev = first ? { s: [] } : JSON.parse(readFileSync(prevPath, 'utf8'));
const prevItems = new Map(prev.s.map(([d, , items]) => [d, new Map((items || []).map(it => [key(it[1], it[2], it[3]), it]))]));

// sites: Store finder shops (stores.json has the defaults plus the ones added in the app), then EXTRA
const names = new Map();
try { for (const s of JSON.parse(readFileSync(join(Data, 'stores.json'), 'utf8')).s) names.set(s[0], s[1] && s[1] !== s[0] ? s[1] : ''); } catch (e) { }
try {
  const conf = readFileSync(join(Root, 'firebase-config.js'), 'utf8');
  const k = (conf.match(/apiKey:\s*["']([^"']+)/) || [])[1], pid = (conf.match(/projectId:\s*["']([^"']+)/) || [])[1];
  const j = await (await fetch(`https://firestore.googleapis.com/v1/projects/${pid}/databases/(default)/documents/alerts?key=${k}`)).json();
  for (const d of j.documents || []) { const f = d.fields?.cfg?.mapValue?.fields || {}; for (const k2 of ['stores', 'salesSites']) for (const x of String(f[k2]?.stringValue || '').split(',')) { const dom = x.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, ''); if (/^[a-z0-9.-]+\.[a-z]{2,}$/.test(dom) && !names.has(dom)) names.set(dom, ''); } }
} catch (e) { log('Could not read sites added in the app: ' + e.message); }
for (const [d, n] of EXTRA) if (!names.get(d)) names.set(d, n);
if (process.env.SITES) { names.clear(); for (const d of process.env.SITES.split(',')) names.set(d.trim(), ''); }

function key(text, pct, code) { return (code || '') + '|' + (pct || '') + '|' + String(text).toLowerCase().replace(/\b(ends?|ending|only|left|in)\b.*?\b(days?|hours?|hrs?|minutes?)\b/g, '').replace(/[^a-z%$]+/g, ' ').trim().slice(0, 80); }
const ent = s => s.replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&#x27;|&rsquo;|&#8217;/g, "'").replace(/&quot;|&ldquo;|&rdquo;/g, '"').replace(/&ndash;|&mdash;/g, '-').replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n));
function lines(html) {
  return ent(html.replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<\/?(div|p|li|h\d|br|section|header|footer|a|button|span|td|tr|nav|ul|ol|strong|b|em|label|option)\b[^>]*>/gi, '\n').replace(/<[^>]+>/g, ' '))
    .split('\n').map(s => s.replace(/\s+/g, ' ').trim()).filter(s => s.length >= 8 && s.length <= 220);
}
const OFF = /(?<![\d.])(\d{1,2}(?:\.\d+)?)\s?%\s*(off|discount|savings?)\b|\bsave\s+(\d{1,2}(?:\.\d+)?)\s?%|(?<![\d.])(\d{1,2}(?:\.\d+)?)\s?%\s+(store credit|cash ?back|bonus)/i;
const STRONG = /\d{1,2}\s?%\s*(off|discount)|\bsave\s+\d{1,2}\s?%|\$\s?\d+\s*off\b|\bbogo\b|buy \d+,? get|\d\s?%\s*(store credit|cash ?back|back in)|\b(bonus|extra) store credit\b|\b(black friday|cyber monday|boxing day|christmas|holiday|anniversary|new year'?s?|labor day|memorial day|4th of july|flash|site-?wide|storewide|singles)\s+(sale|deal|savings|special)s?\b|\b(sale|deals?)\s+(on|ends?|starts?|is live|now live|happening)\b|\buse (the )?(code|coupon)\b|\b(promo|coupon|discount) code\b|\bcode:?\s+[A-Z0-9]{3,}/i;
const NOISE = /\b(sale price|regular price|unit price|sold out|add to cart|quick view|compare at|subtotal|apply discount|discount code or gift card|gift card or discount|cookie|privacy|terms of service|refund|returns? policy|out of stock|in stock|tax included|shipping calculated)\b/i;
const CODE = /\b(?:use|with|enter|apply)?\s*(?:promo |discount |coupon )?code[:\s]+["“'‘]?([A-Z0-9][A-Z0-9_-]{2,19})\b/;
// buylist / trade-in wording (selling TO the shop), product badges like "-20% off", and menu items like "Code Cards"
const SELLSIDE = /\b(buylist|buy ?list|sell (list|to us|us your|your)|trade[- ]?ins?|instant offer|get paid|or paypal|pays? more|we buy|code cards?|ptcgl? codes?)\b/i;
function classify(t) {
  if (NOISE.test(t) || SELLSIDE.test(t) || /^[-–]?\s*\d{1,2}\s?%\s*off$/i.test(t)) return null;
  const strong = STRONG.test(t), ship = /free shipping/i.test(t);
  if (!strong && !ship) return null;
  if (/\b(first order|sign ?up|subscribe|newsletter|join our|e-?mail list|text list|sms)\b/i.test(t)) return 'signup';
  if (!strong) return 'ship';
  if (t.split(' ').length < 3) return null;
  return 'sale';
}
async function page(url) {
  try { const r = await fetch(url, { headers: H, redirect: 'follow', signal: AbortSignal.timeout(30000) }); if (!r.ok) return { err: 'HTTP ' + r.status }; return { html: await r.text() }; }
  catch (e) { return { err: e.name === 'TimeoutError' ? 'timed out' : e.message }; }
}
const today = new Date().toISOString().slice(0, 10), out = [], alerts = [];
for (const [dom, nm0] of names) {
  let home = await page(`https://${dom}/`);
  if (home.err && !dom.startsWith('www.')) { const w = await page(`https://www.${dom}/`); if (!w.err) home = w; }
  if (home.err) { out.push([dom, nm0 || dom, (prev.s.find(s => s[0] === dom) || [])[2] || [], home.err]); log(`${dom}: ${home.err}`); continue; }
  let name = nm0 || ((home.html.match(/<meta property="og:site_name" content="([^"]+)"/) || [])[1]) || dom; name = ent(name);
  let html = home.html;
  if (/Shopify\.shop|cdn\.shopify\.com/.test(html)) for (const p of ['/collections/sale', '/pages/sale']) { const r = await page(`https://${dom}${p}`); if (r.html && !r.err) { html += '\n' + r.html; break; } }
  const found = new Map();
  const add = (kind, text, pct, code) => { const k = key(text, pct, code); if (!found.has(k)) found.set(k, [kind, text, pct, code]); };
  // links that apply a code at checkout: /discount/CODE
  for (const m of html.matchAll(/href="(?:https?:\/\/[^"\/]+)?\/discount\/([A-Za-z0-9_%-]{3,30})/g)) { const c = decodeURIComponent(m[1]).toUpperCase(); add('sale', `Code ${c} (linked on the site)`, null, c); }
  for (const t of new Set(lines(html))) {
    const kind = classify(t); if (!kind) continue;
    const o = t.match(OFF), pct = o ? Number(o[1] || o[3] || o[4]) : null, c = (t.match(CODE) || [])[1] || null;
    add(kind, t, pct && pct >= 1 && pct <= 60 ? pct : null, c && !/^(HERE|BELOW|ABOVE|TODAY|NOW|THE|AND|FOR|ONLY)$/.test(c.toUpperCase()) ? c.toUpperCase() : null);
  }
  // one line per code / percentage: keep the most specific wording
  const items = [...found.values()].sort((a, b) => (b[3] ? 2 : 0) + (b[2] ? 1 : 0) - (a[3] ? 2 : 0) - (a[2] ? 1 : 0)).slice(0, 8);
  const was = prevItems.get(dom) || new Map();
  const rows = items.map(([kind, text, pct, code]) => { const k = key(text, pct, code), p = was.get(k); return [kind, text, pct, code, p ? p[4] : today]; });
  out.push([dom, name, rows, '']);
  const fresh = rows.filter(r => r[0] === 'sale' && r[4] === today);
  if (fresh.length) alerts.push([dom, name, fresh]);
  log(`${dom}: ${rows.length} promo line${rows.length === 1 ? '' : 's'}${fresh.length ? `, ${fresh.length} new` : ''}`);
}
out.sort((a, b) => (b[2].some(r => r[0] === 'sale') ? 1 : 0) - (a[2].some(r => r[0] === 'sale') ? 1 : 0));
writeFileSync(prevPath, JSON.stringify({ t: new Date().toISOString(), s: out }));

// phone alerts: one per shop with a new sale (a single round-up the first time)
const TOPIC = process.env.NTFY_TOPIC;
if (!TOPIC || process.env.QUIET) log('Alerts skipped.');
else if (alerts.length) {
  const app = 'https://jtcoggins444.github.io/chase-card-binder/#sales';
  const line = ([, text, pct, code]) => (code ? `Code ${code}` + (pct ? ` (${pct}% off)` : '') + ': ' : pct ? `${pct}% off: ` : '') + text;
  const send = (title, body, click) => fetch('https://ntfy.sh/' + TOPIC, { method: 'POST', headers: { Title: title, Click: click, Tags: 'label' }, body }).catch(() => {});
  if (first || alerts.length > 4) await send(`Card site sales: ${alerts.length} shop${alerts.length === 1 ? '' : 's'}`, alerts.map(([, n, f]) => n + ': ' + line(f[0])).join('\n').slice(0, 3500), app);
  else for (const [dom, n, f] of alerts) await send(`Sale at ${n}`, f.slice(0, 3).map(line).join('\n'), `https://${dom}/`);
  log(`Sent alerts for ${alerts.length} shop(s).`);
}
