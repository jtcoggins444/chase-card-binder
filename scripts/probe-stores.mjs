// One-off: contact sheets of promo card images (to sort full-art / special-art promos by eye).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
mkdirSync('probe/img', { recursive: true });
const L = JSON.parse(readFileSync('probe/list.json', 'utf8'));
let i = 0;
await Promise.all(Array.from({ length: 8 }, async () => { while (i < L.length) { const [pid] = L[i++]; for (const u of [`https://tcgplayer-cdn.tcgplayer.com/product/${pid}_200w.jpg`, `https://product-images.tcgplayer.com/fit-in/200x279/${pid}.jpg`]) { try { const r = await fetch(u); if (r.ok) { writeFileSync(`probe/img/${pid}.jpg`, Buffer.from(await r.arrayBuffer())); break; } } catch (e) {} } } }));
execSync('pip install -q pillow', { stdio: 'inherit' });
execSync('python3 scripts/sheets.py', { stdio: 'inherit' });
