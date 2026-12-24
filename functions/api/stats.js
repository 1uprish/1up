function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}
const toMap = (rows) => Object.fromEntries((rows || []).map((r) => [r.day, Number(r.count) || 0]));
export async function onRequestGet({ env }) {
  try {
    const [v, u, p, pd, tp, dp, geo, br, os, ref, lang, dev, vt, pt] = await Promise.all([
      env.DB.prepare('SELECT day, count FROM visits ORDER BY day DESC LIMIT 90').all(),
      env.DB.prepare('SELECT day, count FROM unique_visitors ORDER BY day DESC LIMIT 90').all(),
      env.DB.prepare('SELECT slug, count FROM plays ORDER BY count DESC, slug ASC').all(),
      env.DB.prepare('SELECT day, SUM(count) AS count FROM plays_daily GROUP BY day ORDER BY day DESC LIMIT 90').all(),
      env.DB.prepare('SELECT path, count FROM pageviews ORDER BY count DESC, path ASC LIMIT 12').all(),
      env.DB.prepare('SELECT day, SUM(count) AS count FROM pageviews_daily GROUP BY day ORDER BY day DESC LIMIT 90').all(),
      env.DB.prepare('SELECT code, count FROM geo_countries ORDER BY count DESC, code ASC LIMIT 12').all(),
      env.DB.prepare('SELECT name, count FROM browser_stats ORDER BY count DESC, name ASC LIMIT 12').all(),
      env.DB.prepare('SELECT name, count FROM os_stats ORDER BY count DESC, name ASC LIMIT 8').all(),
      env.DB.prepare('SELECT host, count FROM referrer_stats ORDER BY count DESC, host ASC LIMIT 12').all(),
      env.DB.prepare('SELECT lang, count FROM language_stats ORDER BY count DESC, lang ASC LIMIT 10').all(),
      env.DB.prepare('SELECT device, SUM(count) AS count FROM pageviews_device GROUP BY device ORDER BY count DESC').all(),
      env.DB.prepare('SELECT COALESCE(SUM(count), 0) AS total FROM visits').first(),
      env.DB.prepare('SELECT COALESCE(SUM(count), 0) AS total FROM pageviews').first(),
    ]);
    const visits = toMap(v.results);
    const unique = toMap(u.results);
    const playsByDay = toMap(pd.results);
    const pageviewsByDay = toMap(dp.results);
    const today = new Date().toISOString().slice(0, 10);
    const games = (p.results || []).map((r) => ({ slug: r.slug, plays: Number(r.count) || 0 }));
    const topPages = (tp.results || []).map((r) => ({ path: r.path, views: Number(r.count) || 0 }));
    const daySet = new Set([...Object.keys(visits), ...Object.keys(unique), ...Object.keys(playsByDay), ...Object.keys(pageviewsByDay)]);
    const daily = Array.from(daySet).sort().reverse().slice(0, 90).map((day) => ({
      day,
      visits: visits[day] || 0,
      uniqueVisitors: unique[day] || 0,
      plays: playsByDay[day] || 0,
      pageviews: pageviewsByDay[day] || 0,
    }));
    const sum = (map) => Object.values(map).reduce((a, n) => a + n, 0);
    return json({
      ok: true,
      totalVisits: vt && vt.total !== undefined ? Number(vt.total) || 0 : sum(visits),
      todayVisits: visits[today] || 0,
      uniqueToday: unique[today] || 0,
      todayUniqueVisitors: unique[today] || 0,
      totalPlays: games.reduce((a, g) => a + g.plays, 0),
      todayPlays: playsByDay[today] || 0,
      totalPageviews: pt && pt.total !== undefined ? Number(pt.total) || 0 : (tp.results || []).reduce((a, r) => a + (Number(r.count) || 0), 0),
      todayPageviews: pageviewsByDay[today] || 0,
      games,
      topPages,
      geo: {
        countries: (geo.results || []).map((r) => ({ code: r.code, views: Number(r.count) || 0 })),
        browsers: (br.results || []).map((r) => ({ name: r.name, views: Number(r.count) || 0 })),
        os: (os.results || []).map((r) => ({ name: r.name, views: Number(r.count) || 0 })),
        referrers: (ref.results || []).map((r) => ({ host: r.host, views: Number(r.count) || 0 })),
        languages: (lang.results || []).map((r) => ({ code: r.lang, views: Number(r.count) || 0 })),
        devices: (dev.results || []).map((r) => ({ device: r.device, views: Number(r.count) || 0 })),
      },
      days: Object.entries(visits).sort((a, b) => b[0].localeCompare(a[0])).map(([day, visits]) => ({ day, visits })),
      daily,
      updatedAt: new Date().toISOString(),
    });
  } catch (e) {
    return json({ ok: false }, 500);
  }
}
