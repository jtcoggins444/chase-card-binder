// One-off: which promo card comes in each Elite Trainer Box, Ultra-Premium Collection and Super-Premium Collection
// (from TCGplayer's product descriptions), plus the promo sets' card lists to match them against.
import { writeFileSync, mkdirSync } from 'node:fs';
mkdirSync('probe', { recursive: true });
const get = async u => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u, { headers: { 'User-Agent': 'binder-bot' } }); if (r.ok) return await r.json(); } catch (e) {} await new Promise(r => setTimeout(r, 1000)); } return { results: [] }; };
const groups = (await get('https://tcgcsv.com/tcgplayer/3/groups')).results || [];
const out = { boxes: [], promos: {} };
const PROMO = { 1407: 'bwp', 1451: 'xyp', 1861: 'smp', 2545: 'swshp', 22872: 'svp', 24451: 'mep' };
for (const g of groups) {
  if (/japan/i.test(g.name)) continue;
  const P = (await get(`https://tcgcsv.com/tcgplayer/3/${g.groupId}/products`)).results || [];
  for (const p of P) {
    const e = Object.fromEntries((p.extendedData || []).map(z => [z.name, z.value]));
    if (PROMO[g.groupId] && e.Number) { (out.promos[g.groupId] ||= []).push([p.productId, p.name, e.Number]); continue; }
    if (e.Number) continue;
    if (!/elite trainer box|ultra[- ]premium collection|super[- ]premium collection/i.test(p.name) || /case|display|bundle|pokemon center|code card/i.test(p.name)) continue;
    const d = String(e.Description || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&amp;/g, ' ').replace(/\s+/g, ' ');
    out.boxes.push([g.groupId, g.name, g.publishedOn, p.productId, p.name, (d.match(/.{0,160}promo.{0,200}/gi) || []).join(' | ').slice(0, 900)]);
  }
  await new Promise(r => setTimeout(r, 120));
}
writeFileSync('probe/stores.json', JSON.stringify(out));
