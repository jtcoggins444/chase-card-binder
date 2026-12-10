// One-off: Celebrations (25th anniversary) main set and Classic Collection cards with market prices.
import { writeFileSync, mkdirSync } from 'node:fs';
mkdirSync('probe', { recursive: true });
const get = async u => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u, { headers: { 'User-Agent': 'binder-bot' } }); if (r.ok) return await r.json(); } catch (e) {} await new Promise(r => setTimeout(r, 800)); } return { results: [] }; };
const groups = ((await get('https://tcgcsv.com/tcgplayer/3/groups')).results || []).filter(g => /^Celebrations/i.test(g.name));
const out = { groups: groups.map(g => [g.groupId, g.name, g.publishedOn]), cards: [] };
for (const g of groups) {
  const P = (await get(`https://tcgcsv.com/tcgplayer/3/${g.groupId}/products`)).results || [];
  const pr = new Map(); for (const y of ((await get(`https://tcgcsv.com/tcgplayer/3/${g.groupId}/prices`)).results || [])) { const o = pr.get(y.productId); if (!o || /Holofoil/.test(y.subTypeName)) pr.set(y.productId, y.marketPrice); }
  for (const p of P) { const e = Object.fromEntries((p.extendedData || []).map(z => [z.name, z.value])); if (e.Number) out.cards.push([g.groupId, p.productId, p.name, e.Number, e.Rarity, e.HP ? 1 : 0, pr.get(p.productId) ?? null]); }
}
writeFileSync('probe/stores.json', JSON.stringify(out));
