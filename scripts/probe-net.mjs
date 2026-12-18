// One-off: which JSON requests a shop page makes (to read its stock without scraping the page).
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
mkdirSync('probe', { recursive: true });
const URL0 = process.env.URL0 || 'https://metatcg.com/advanced-search-pokemon?inStockOnly=true&orderBy=price-desc';
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 1600 } }); const p = await ctx.newPage();
const reqs = [];
p.on('response', async r => {
  const u = r.url(), ct = r.headers()['content-type'] || '';
  if (!/json|graphql/i.test(ct) && !/\/api\//.test(u)) return;
  if (/google|facebook|sentry|klaviyo|analytics|hotjar|tiktok|stripe/i.test(u)) return;
  let body = ''; try { body = (await r.text()).slice(0, 4000); } catch (e) {}
  reqs.push({ u: u.slice(0, 600), m: r.request().method(), s: r.status(), h: Object.fromEntries(Object.entries(r.request().headers()).filter(([k]) => /auth|token|key|session|content-type|x-|origin/i.test(k))), post: (r.request().postData() || '').slice(0, 2000), body });
});
await p.goto(URL0, { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
await p.waitForTimeout(5000);
await p.mouse.wheel(0, 4000); await p.waitForTimeout(3000);
const text = (await p.locator('body').innerText()).slice(0, 2500);
const links = await p.$$eval('a[href*="/products/"]', as => as.slice(0, 15).map(a => a.href));
let product = null;
if (links[0]) { const mark = reqs.length; await p.goto(links[0], { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {}); await p.waitForTimeout(3000); product = { url: links[0], text: (await p.locator('body').innerText()).slice(0, 1500), reqs: reqs.slice(mark) }; }
writeFileSync('probe/net.json', JSON.stringify({ text, links, page: reqs.filter((r, i) => !product || i < reqs.length - product.reqs.length), product }, null, 1));
await b.close();
