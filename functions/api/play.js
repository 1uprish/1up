const SLUG = /^[a-z0-9-]{2,40}$/;
const BOT_RE = /bot|crawler|spider|slurp|headless|lighthouse|pagespeed|curl\/|wget\/|python-|httpx|axios|node-fetch|go-http-client|java\/|okhttp|libwww|scrapy/i;
function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}
export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const slug = String((body && body.slug) || '');
    if (!SLUG.test(slug)) return json({ ok: false }, 400);
    if (BOT_RE.test(request.headers.get('User-Agent') || '')) return json({ ok: true, skipped: 'bot' });
    const day = new Date().toISOString().slice(0, 10);
    await env.DB.batch([
      env.DB.prepare('INSERT INTO plays (slug, count) VALUES (?, 1) ON CONFLICT(slug) DO UPDATE SET count = count + 1').bind(slug),
      env.DB.prepare('INSERT INTO plays_daily (day, slug, count) VALUES (?, ?, 1) ON CONFLICT(day, slug) DO UPDATE SET count = count + 1').bind(day, slug),
    ]);
    return json({ ok: true });
  } catch (e) {
    return json({ ok: false }, 500);
  }
}
