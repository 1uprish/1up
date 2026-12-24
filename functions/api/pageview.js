const BOT_RE = /bot|crawler|spider|slurp|headless|lighthouse|pagespeed|curl\/|wget\/|python-|httpx|axios|node-fetch|go-http-client|java\/|okhttp|libwww|scrapy/i;
function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}
function cleanPath(raw) {
  let p = String(raw || '/').split('?')[0].split('#')[0].slice(0, 160);
  if (!p.startsWith('/')) p = '/';
  if (!/^\/[A-Za-z0-9/_.-]*$/.test(p)) p = '/';
  if (p.length > 1 && p.endsWith('/')) p = p.replace(/\/+$/, '') + '/';
  return p;
}
function pageGroup(path) {
  if (path === '/') return 'home';
  if (path === '/games/') return 'catalog';
  if (path.startsWith('/games/')) return 'game';
  if (path.startsWith('/scores')) return 'scores';
  if (path.startsWith('/about')) return 'about';
  if (path.startsWith('/privacy')) return 'privacy';
  return 'other';
}
function classifyUA(ua) {
  ua = String(ua || '');
  let browser = 'Other';
  if (/Edg\//.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/.test(ua)) browser = 'Opera';
  else if (/Firefox\/|FxiOS\//.test(ua)) browser = 'Firefox';
  else if (/CriOS\//.test(ua)) browser = 'Chrome';
  else if (/Chrome\//.test(ua) && !/Chromium/.test(ua)) browser = 'Chrome';
  else if (/Chromium\//.test(ua)) browser = 'Chromium';
  else if (/Safari\//.test(ua) && !/Chrome|Chromium|Android/.test(ua)) browser = 'Safari';
  let os = 'Other';
  if (/iPhone|iPad|iPod/.test(ua)) os = 'iOS';
  else if (/Android/.test(ua)) os = 'Android';
  else if (/CrOS/.test(ua)) os = 'ChromeOS';
  else if (/Windows NT/.test(ua)) os = 'Windows';
  else if (/Macintosh|Mac OS X/.test(ua)) os = 'macOS';
  else if (/Linux/.test(ua)) os = 'Linux';
  return { browser, os };
}
function refHost(raw) {
  if (!raw) return 'direct';
  try {
    const h = new URL(String(raw)).hostname.replace(/^www\./i, '').toLowerCase();
    if (!h || !/^[a-z0-9.-]{1,80}$/.test(h)) return 'direct';
    if (h === '1upgames.xyz' || h === '1uprish.space') return 'direct';
    return h;
  } catch (e) {
    return 'direct';
  }
}
function langCode(raw) {
  const s = String(raw || '').toLowerCase().split('-')[0];
  return /^[a-z]{2,3}$/.test(s) ? s : 'other';
}
export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json().catch(() => ({}));
    const path = cleanPath(body && body.path);
    const device = body && body.device === 'mobile' ? 'mobile' : 'desktop';
    const group = pageGroup(path);
    const day = new Date().toISOString().slice(0, 10);
    const ua = request.headers.get('User-Agent') || '';
    if (BOT_RE.test(ua)) return json({ ok: true, skipped: 'bot' });
    const tech = classifyUA(ua);
    let cc = request.headers.get('CF-IPCountry') || (request.cf && request.cf.country) || 'XX';
    cc = /^[A-Z]{2}$/.test(cc) ? cc : 'XX';
    const ref = refHost(body && body.ref);
    const lang = langCode(body && body.lang);
    const stmts = [
      env.DB.prepare('INSERT INTO pageviews (path, count) VALUES (?, 1) ON CONFLICT(path) DO UPDATE SET count = count + 1').bind(path),
      env.DB.prepare('INSERT INTO pageviews_daily (day, path, count) VALUES (?, ?, 1) ON CONFLICT(day, path) DO UPDATE SET count = count + 1').bind(day, path),
      env.DB.prepare('INSERT INTO geo_countries (code, count) VALUES (?, 1) ON CONFLICT(code) DO UPDATE SET count = count + 1').bind(cc),
      env.DB.prepare('INSERT INTO browser_stats (name, count) VALUES (?, 1) ON CONFLICT(name) DO UPDATE SET count = count + 1').bind(tech.browser),
      env.DB.prepare('INSERT INTO os_stats (name, count) VALUES (?, 1) ON CONFLICT(name) DO UPDATE SET count = count + 1').bind(tech.os),
      env.DB.prepare('INSERT INTO referrer_stats (host, count) VALUES (?, 1) ON CONFLICT(host) DO UPDATE SET count = count + 1').bind(ref),
      env.DB.prepare('INSERT INTO language_stats (lang, count) VALUES (?, 1) ON CONFLICT(lang) DO UPDATE SET count = count + 1').bind(lang),
    ];
    if (group !== 'other') stmts.push(env.DB.prepare('INSERT INTO pageviews_device (page, device, count) VALUES (?, ?, 1) ON CONFLICT(page, device) DO UPDATE SET count = count + 1').bind(group, device));
    await env.DB.batch(stmts);
    return json({ ok: true });
  } catch (e) {
    return json({ ok: false }, 500);
  }
}
