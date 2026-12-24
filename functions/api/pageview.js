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
  // AI browsers first: many Chromium-based ones also contain Chrome/ tokens
  if (/ChatGPT|Atlas\/|OpenAI/i.test(ua)) browser = 'ChatGPT Atlas';
  else if (/Perplexity|Comet\//i.test(ua)) browser = 'Perplexity Comet';
  else if (/\bDia\//i.test(ua)) browser = 'Dia';
  else if (/\bArc\//i.test(ua)) browser = 'Arc';
  else if (/\bSigma\//i.test(ua)) browser = 'Sigma';
  else if (/Genspark/i.test(ua)) browser = 'Genspark';
  // In-app browsers and webviews before the native browser tokens they embed
  else if (/Instagram/i.test(ua)) browser = 'Instagram in-app';
  else if (/FBAN|FBAV|FB_IAB|FB4A|FBIOS/i.test(ua)) browser = 'Facebook in-app';
  else if (/TikTok|musical_ly|Bytedance|Trill/i.test(ua)) browser = 'TikTok in-app';
  else if (/WhatsApp/i.test(ua)) browser = 'WhatsApp in-app';
  else if (/Twitter|TweetDeck/i.test(ua)) browser = 'X in-app';
  else if (/Telegram/i.test(ua)) browser = 'Telegram in-app';
  else if (/LinkedInApp|LinkedIn/i.test(ua)) browser = 'LinkedIn in-app';
  else if (/Snapchat/i.test(ua)) browser = 'Snapchat in-app';
  else if (/Pinterest/i.test(ua)) browser = 'Pinterest in-app';
  else if (/GSA\//.test(ua)) browser = 'Google app';
  else if (/; wv\)/.test(ua)) browser = 'In-app WebView';
  // Alternative browsers
  else if (/SamsungBrowser/i.test(ua)) browser = 'Samsung Internet';
  else if (/Vivaldi/i.test(ua)) browser = 'Vivaldi';
  else if (/YaBrowser/i.test(ua)) browser = 'Yandex';
  else if (/UCBrowser|UCWEB/i.test(ua)) browser = 'UC Browser';
  else if (/DuckDuckGo|Ddg\//i.test(ua)) browser = 'DuckDuckGo';
  else if (/MiuiBrowser|XiaoMi/i.test(ua)) browser = 'Mi Browser';
  else if (/HuaweiBrowser/i.test(ua)) browser = 'Huawei Browser';
  // Mainstream browsers
  else if (/Edg\/|EdgiOS|EdgA\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera|OPiOS/i.test(ua)) browser = 'Opera';
  else if (/Firefox\/|FxiOS\/|Focus\//i.test(ua)) browser = 'Firefox';
  else if (/CriOS\//i.test(ua)) browser = 'Chrome';
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
  else if (/Chromium\//i.test(ua)) browser = 'Chromium';
  else if (/Safari\//i.test(ua) && !/Chrome|Chromium|Android/i.test(ua)) browser = 'Safari';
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
