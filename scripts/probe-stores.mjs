// One-off: regular-art ex / EX / GX cards (Double Rare and similar) by set, with market prices.
import { writeFileSync, mkdirSync } from 'node:fs';
mkdirSync('probe', { recursive: true });
const get = async u => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u, { headers: { 'User-Agent': 'binder-bot' } }); if (r.ok) return await r.json(); } catch (e) {} await new Promise(r => setTimeout(r, 800)); } return { results: [] }; };
const groups = ((await get('https://tcgcsv.com/tcgplayer/3/groups')).results || []).filter(g => !/japan|promo|deck|kit|jumbo|trainer gallery|galarian/i.test(g.name) && g.publishedOn >= '2011');
const out = { cards: [] };
for (const g of groups) {
  const P = (await get(`https://tcgcsv.com/tcgplayer/3/${g.groupId}/products`)).results || [];
  let pr = null;
  for (const p of P) {
    const e = Object.fromEntries((p.extendedData || []).map(z => [z.name, z.value])); if (!e.Number || !/\b(ex|EX|GX)\b/.test(p.name)) continue;
    if (!pr) { pr = new Map(); for (const y of ((await get(`https://tcgcsv.com/tcgplayer/3/${g.groupId}/prices`)).results || [])) { const o = pr.get(y.productId); if (!o || /Holofoil/.test(y.subTypeName)) pr.set(y.productId, y.marketPrice); } }
    out.cards.push([g.groupId, g.name, g.publishedOn.slice(0, 10), p.productId, p.name, e.Number, e.Rarity, pr.get(p.productId) ?? null]);
  }
  await new Promise(r => setTimeout(r, 80));
}
writeFileSync('probe/stores.json', JSON.stringify(out));
