// One-off: special rarities across English sets (Shining, Amazing, Prism Star, BREAK, Radiant...) with numbers and market prices.
import { writeFileSync, mkdirSync } from 'node:fs';
mkdirSync('probe', { recursive: true });
const get = async u => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u, { headers: { 'User-Agent': 'binder-bot' } }); if (r.ok) return await r.json(); } catch (e) {} await new Promise(r => setTimeout(r, 800)); } return { results: [] }; };
const groups = (await get('https://tcgcsv.com/tcgplayer/3/groups')).results || [];
const RX = /shining|amazing|prism|break|radiant|ace spec|star|legend|prime|lv\.x|crystal/i;
const out = { cards: [], rar: {} };
for (const g of groups) {
  if (/japan|promo|deck|kit|jumbo/i.test(g.name)) continue;
  const P = (await get(`https://tcgcsv.com/tcgplayer/3/${g.groupId}/products`)).results || [];
  let pr = null;
  for (const p of P) {
    const e = Object.fromEntries((p.extendedData || []).map(z => [z.name, z.value])); if (!e.Number) continue;
    out.rar[e.Rarity] = (out.rar[e.Rarity] || 0) + 1;
    if (!RX.test(e.Rarity || '')) continue;
    if (!pr) { pr = new Map(); for (const y of ((await get(`https://tcgcsv.com/tcgplayer/3/${g.groupId}/prices`)).results || [])) { const o = pr.get(y.productId); if (!o || /Holofoil/.test(y.subTypeName)) pr.set(y.productId, y.marketPrice); } }
    out.cards.push([g.groupId, g.name, g.publishedOn.slice(0, 10), p.productId, p.name, e.Number, e.Rarity, e.HP ? 1 : 0, pr.get(p.productId) ?? null]);
  }
  await new Promise(r => setTimeout(r, 100));
}
writeFileSync('probe/stores.json', JSON.stringify(out));
