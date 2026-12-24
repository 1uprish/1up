// Submit every sitemap URL to IndexNow (Bing, Yandex and others) after deploy.
// Usage: npm run indexnow   (site must be live with the key file first)
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const key = readFileSync(join(root, 'src/indexnow-key.txt'), 'utf8').trim();
const host = '1upgames.xyz';
const sitemapRes = await fetch(`https://${host}/sitemap.xml`, { cache: 'no-store' });
if (!sitemapRes.ok) throw new Error(`sitemap fetch failed: ${sitemapRes.status}`);
const xml = await sitemapRes.text();
const urlList = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).filter((u) => u.startsWith(`https://${host}/`));
if (!urlList.length) throw new Error('no URLs found in sitemap');
const payload = {
  host,
  key,
  keyLocation: `https://${host}/${key}.txt`,
  urlList,
};
const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify(payload),
});
console.log(`IndexNow: ${res.status} ${res.statusText} (${urlList.length} URLs)`);
if (!res.ok) console.log(await res.text());
process.exit(res.ok ? 0 : 1);
