// Chase Card Binder - keep the binder plan (data/binders.json) up to date as new sets arrive.
// A new set goes at the end of the last binder of its era if it fits there (252 cards, the binder's usual spacing);
// otherwise it starts a new binder right after that one. A set from a new era starts a new binder too.
// Special-set binders come after the regular ones, and the Promos binder always stays last. Sets listed in data/binders-skip.json are kept out on purpose.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const Root = join(dirname(fileURLToPath(import.meta.url)), '..');
const B = JSON.parse(readFileSync(join(Root, 'data/binders.json'), 'utf8'));
const { sets: S, cards: C } = JSON.parse(readFileSync(join(Root, 'data/cards.json'), 'utf8'));
const skip = new Set(existsSync(join(Root, 'data/binders-skip.json')) ? JSON.parse(readFileSync(join(Root, 'data/binders-skip.json'), 'utf8')) : []);
const CAP = 252, count = new Map();
for (const c of C) count.set(c[2], (count.get(c[2]) || 0) + 1);
const sidOf = e => e.split('|')[0];
const placed = new Set(B.flatMap(b => b.s.map(sidOf)));
const groupSize = (e, b) => {   // cards (plus any planned open slots) in one binder entry
  const [sid, k = ''] = e.split('|');
  let cs = C.filter(c => c[2] === sid);
  if (k[0] === '=') { const L = new Set(k.slice(1).split(',')); cs = cs.filter(c => L.has(c[0])); }
  else if (k[0] === '^') { const X = new Set(k.slice(1).split(',')); cs = cs.filter(c => !X.has(c[0])); }
  else if (k[0] === '-') cs = cs.filter(c => c[4] !== k.slice(1));
  else if (k) cs = cs.filter(c => c[4] === k);
  return cs.length + cs.reduce((t, c) => t + ((b.gaps || {})[c[0]] || 0), 0);
};
const used = b => { let pos = 0; b.s.forEach((e, i) => { if (i) pos = b.m === 'tight' ? pos : Math.ceil(pos / 3) * 3 + (b.m === 'rules' ? 3 : 0); pos += groupSize(e, b); }); return pos; };
const eraOf = b => S[sidOf(b.s[b.s.length - 1])]?.[1];
const fresh = Object.keys(S).filter(sid => !placed.has(sid) && !skip.has(sid) && count.get(sid))
  .sort((a, b) => S[a][2].localeCompare(S[b][2]));
const added = [];
for (const sid of fresh) {
  const era = S[sid][1];
  let at = -1;
  B.forEach((b, i) => { if (!b.promo && !b.special && eraOf(b) === era) at = i; });   // special-set binders (Shiny Vaults, 30th Celebration...) don't take new sets
  if (at >= 0) {
    const b = B[at], trial = { ...b, s: [...b.s, sid] };
    if (used(trial) <= CAP) { b.s.push(sid); added.push(`${S[sid][0]} -> binder ${at + 1}`); continue; }
    B.splice(at + 1, 0, { t: era, m: b.m === 'tight' ? 'rows' : b.m, s: [sid] }); added.push(`${S[sid][0]} -> new binder ${at + 2}`); continue;
  }
  let pos = B.findIndex(b => b.promo || b.special); if (pos < 0) pos = B.length;   // a new era goes after the regular binders
  B.splice(pos, 0, { t: era, m: 'rows', s: [sid] }); added.push(`${S[sid][0]} -> new binder ${pos + 1} (new era)`);
}
// the Promos binder always last
const pi = B.findIndex(b => b.promo);
if (pi >= 0 && pi !== B.length - 1) B.push(B.splice(pi, 1)[0]);
writeFileSync(join(Root, 'data/binders.json'), JSON.stringify(B));
console.log(added.length ? 'Binders: ' + added.join('; ') : 'Binders: no new sets.');
