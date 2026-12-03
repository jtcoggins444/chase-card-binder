// One-off: Sword & Shield era V / VMAX / VSTAR cards with numbers, rarity and market prices.
import { writeFileSync, mkdirSync } from 'node:fs';
mkdirSync('probe', { recursive: true });
const get = async u => { try { return await (await fetch(u, { headers: { 'User-Agent': 'binder-bot' } })).json(); } catch (e) { return { results: [] }; } };
const groups = ((await get('https://tcgcsv.com/tcgplayer/3/groups')).results || []).filter(g => /^SWSH\d+:|Shining Fates|Champion's Path|Crown Zenith|Pokemon GO|Celebrations/i.test(g.name) && !/promo|deck|trainer kit|classic/i.test(g.name));
const out = { groups: groups.map(g => [g.groupId, g.name]), cards: [] };
for (const g of groups) {
  const P = (await get(`https://tcgcsv.com/tcgplayer/3/${g.groupId}/products`)).results || [];
  const pr = new Map(); for (const y of ((await get(`https://tcgcsv.com/tcgplayer/3/${g.groupId}/prices`)).results || [])) { const o = pr.get(y.productId); if (!o || y.subTypeName === 'Holofoil') pr.set(y.productId, y.marketPrice); }
  for (const p of P) { const e = Object.fromEntries((p.extendedData || []).map(z => [z.name, z.value])); if (e.Number && /\b(V|VMAX|VSTAR|V-UNION)\b/.test(p.name)) out.cards.push([g.groupId, g.name, p.productId, p.name, e.Number, e.Rarity, pr.get(p.productId) ?? null]); }
}
writeFileSync('probe/stores.json', JSON.stringify(out));
