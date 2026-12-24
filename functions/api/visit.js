const BOT_RE = /bot|crawler|spider|slurp|headless|lighthouse|pagespeed|curl\/|wget\/|python-|httpx|axios|node-fetch|go-http-client|java\/|okhttp|libwww|scrapy/i;
function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}
function hex(buf) {
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
export async function onRequestPost({ request, env }) {
  try {
    const day = new Date().toISOString().slice(0, 10);
    const ip = request.headers.get('CF-Connecting-IP') || '';
    const ua = request.headers.get('User-Agent') || '';
    if (BOT_RE.test(ua)) return json({ ok: true, skipped: 'bot' });
    await env.DB.prepare('INSERT INTO visits (day, count) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET count = count + 1').bind(day).run();
    await env.DB.prepare('INSERT OR IGNORE INTO daily_salts (day, salt) VALUES (?, ?)').bind(day, crypto.randomUUID() + crypto.randomUUID()).run();
    const saltRow = await env.DB.prepare('SELECT salt FROM daily_salts WHERE day = ?').bind(day).first();
    const salt = saltRow && saltRow.salt ? saltRow.salt : '';
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(day + '|' + salt + '|' + ip + '|' + ua));
    const hash = hex(digest);
    const ins = await env.DB.prepare('INSERT OR IGNORE INTO visitor_hashes (day, hash) VALUES (?, ?)').bind(day, hash).run();
    if (ins && ins.meta && ins.meta.changes > 0) {
      await env.DB.prepare('INSERT INTO unique_visitors (day, count) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET count = count + 1').bind(day).run();
    }
    const prune = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM visitor_hashes WHERE day < ?').bind(prune),
      env.DB.prepare('DELETE FROM daily_salts WHERE day < ?').bind(prune),
    ]);
    return json({ ok: true });
  } catch (e) {
    return json({ ok: false }, 500);
  }
}
