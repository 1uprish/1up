const PAGES = ['home', 'catalog', 'game', 'scores', 'about', 'privacy'];
const DEVICES = ['desktop', 'mobile'];
const BOT_RE = /bot|crawler|spider|slurp|headless|lighthouse|pagespeed|curl\/|wget\/|python-|httpx|axios|node-fetch|go-http-client|java\/|okhttp|libwww|scrapy/i;
function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}
function int(v, lo, hi) {
  v = Number(v);
  if (!Number.isFinite(v)) return lo;
  return Math.max(lo, Math.min(hi, Math.floor(v)));
}
export async function onRequestPost({ request, env }) {
  try {
    if (BOT_RE.test(request.headers.get('User-Agent') || '')) return json({ ok: true, skipped: 'bot' });
    const body = await request.json();
    const page = PAGES.includes(body && body.page) ? body.page : null;
    const device = DEVICES.includes(body && body.device) ? body.device : null;
    if (!page || !device) return json({ ok: false }, 400);
    const clicks = Array.isArray(body.clicks) ? body.clicks.slice(0, 40) : [];
    const stmts = [];
    if (body.depth !== null && body.depth !== undefined && Number.isFinite(Number(body.depth))) {
      const depth = int(body.depth, 0, 100);
      stmts.push(env.DB.prepare('INSERT INTO scroll_depth (page, device, bucket, count) VALUES (?, ?, ?, 1) ON CONFLICT(page, device, bucket) DO UPDATE SET count = count + 1').bind(page, device, depth));
    }
    for (const c of clicks) {
      if (!Array.isArray(c) || c.length < 3) continue;
      const x = int(c[0], 0, 19), y = int(c[1], 0, 19), n = int(c[2], 1, 500);
      stmts.push(env.DB.prepare('INSERT INTO heat_clicks (page, device, x, y, count) VALUES (?, ?, ?, ?, ?) ON CONFLICT(page, device, x, y) DO UPDATE SET count = count + ?').bind(page, device, x, y, n, n));
      if (stmts.length >= 45) break;
    }
    if (!stmts.length) return json({ ok: true });
    await env.DB.batch(stmts);
    return json({ ok: true });
  } catch (e) {
    return json({ ok: false }, 500);
  }
}
export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const page = url.searchParams.get('page') || 'home';
    const device = url.searchParams.get('device') || 'desktop';
    if (!PAGES.includes(page) || !DEVICES.includes(device)) return json({ ok: false }, 400);
    const [clicks, scroll, views] = await Promise.all([
      env.DB.prepare('SELECT x, y, count FROM heat_clicks WHERE page = ? AND device = ? ORDER BY count DESC').bind(page, device).all(),
      env.DB.prepare('SELECT bucket, count FROM scroll_depth WHERE page = ? AND device = ? ORDER BY bucket ASC').bind(page, device).all(),
      env.DB.prepare('SELECT count FROM pageviews_device WHERE page = ? AND device = ?').bind(page, device).first(),
    ]);
    const clickRows = (clicks.results || []).map((r) => ({ x: Number(r.x), y: Number(r.y), count: Number(r.count) || 0 }));
    const scrollRows = (scroll.results || []).map((r) => ({ bucket: Number(r.bucket), count: Number(r.count) || 0 }));
    return json({
      ok: true,
      page,
      device,
      views: views ? Number(views.count) || 0 : 0,
      totalClicks: clickRows.reduce((a, r) => a + r.count, 0),
      clicks: clickRows,
      scroll: scrollRows,
    });
  } catch (e) {
    return json({ ok: false }, 500);
  }
}
