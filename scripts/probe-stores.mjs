// One-off: MetaTCG (ShadowPOS) advanced-search fragment, to read Pokémon singles stock.
import { writeFileSync, mkdirSync } from 'node:fs';
mkdirSync('probe', { recursive: true });
const H = { 'User-Agent': 'Mozilla/5.0 (ChaseCardBinder personal collection tool)', 'hx-request': 'true' };
const q = (o, lim) => `https://metatcg.com/api/advanced-search?game=pokemon&advancedSearchRoutePath=%2Fadvanced-search-pokemon&limit=${lim}&offset=${o}&orderBy=price-desc&title=&inStockOnly=true&optionsOperator=OR`;
const out = {};
for (const [o, lim] of [[0, 5], [0, 200], [5000, 50]]) { try { const r = await fetch(q(o, lim), { headers: H }); const t = await r.text(); out[`${o}_${lim}`] = { s: r.status, len: t.length, n: (t.match(/\/products\//g) || []).length, head: t.slice(0, lim === 5 ? 30000 : 1500) }; } catch (e) { out[`${o}_${lim}`] = String(e); } }
writeFileSync('probe/stores.json', JSON.stringify(out));
