/* Shared helpers for the /api/leaderboard/* Pages Functions. */

export const LOWER_LABEL = /time|move|guess|mistake|error|swap|hint|shot|stroke|step|attempt|penalt|call|left|deadwood|et\b|lap\b|reaction|position|accuracy|cards left|pegs left/i;
export const GAME_RE = /^[a-z0-9-]{1,48}$/;
export const PLATFORMS = ['x', 'ig'];
export const HANDLE_RE = /^[A-Za-z0-9._]{1,30}$/;

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      ...headers,
    },
  });
}

export function fail(code, status = 400, message = '') {
  return json({ ok: false, error: code, message: message || code }, status);
}

export function cleanGame(raw) {
  const s = String(raw == null ? '' : raw).trim();
  return GAME_RE.test(s) ? s : '';
}

export function cleanVariant(raw) {
  const s = String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return s.slice(0, 48);
}

export function cleanLabel(raw) {
  const s = String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return s.length <= 40 ? s : '';
}

export function cleanDisplay(raw, fallback) {
  const s = String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s) return String(fallback);
  return s.slice(0, 48);
}

export function parseValue(raw) {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n) || n < 0 || n > 1e9) return null;
  return Math.round(n * 1000) / 1000;
}

/* Per-game detail rows shown under a board entry: [[label, value], ...].
   Keep it small and plain text; names/values are escaped again on the page. */
export function cleanDetails(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (const item of raw) {
    if (out.length >= 4) break;
    if (!Array.isArray(item) || item.length < 2) continue;
    const label = String(item[0] == null ? '' : item[0]).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 28);
    const value = String(item[1] == null ? '' : item[1]).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 48);
    if (!label || !value || /^[\u2013\u2014-]$/.test(value)) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push([label, value]);
  }
  return out;
}

export function parseDetails(raw) {
  try { return cleanDetails(JSON.parse(raw || '[]')); } catch (e) { return []; }
}

export function normalizeHandle(raw) {
  if (typeof raw !== 'string') return '';
  const s = raw.trim().replace(/^@+/, '');
  return HANDLE_RE.test(s) ? s : '';
}

const LOWER_OVERRIDES = {
  hearts: /^you$/i,
  rummy: /^you$/i,
  darts: /^darts$/i,
  'snakes-and-ladders': /^rolls$/i,
};

export function metricDirection(game, label) {
  const low = LOWER_LABEL.test(label) || !!(LOWER_OVERRIDES[game] && LOWER_OVERRIDES[game].test(label));
  return !low; /* true = higher is better */
}

export function tokenFromRequest(request) {
  const auth = request.headers.get('authorization') || '';
  const m = /^Bearer\s+([A-Za-z0-9_-]{16,200})$/i.exec(auth.trim());
  if (m) return m[1];
  const alt = (request.headers.get('x-1up-player') || '').trim();
  return /^[A-Za-z0-9_-]{16,200}$/.test(alt) ? alt : '';
}

export function randomToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, '0');
  return out;
}

export async function sha256hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function profileByToken(db, token) {
  if (!token) return null;
  const hash = await sha256hex(token);
  return db.prepare('SELECT id, platform, handle, handle_norm, created_at, updated_at FROM profiles WHERE token_hash = ?').bind(hash).first();
}

export async function readBody(request) {
  const check = request.headers.get('content-length');
  if (check && Number(check) > 4096) return { tooLarge: true };
  let text;
  try { text = await request.text(); } catch (e) { return { bad: true }; }
  if (!text || text.length > 4096) return { tooLarge: text.length > 4096, bad: !text };
  try {
    const data = JSON.parse(text);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return { bad: true };
    return { data };
  } catch (e) { return { bad: true }; }
}

export function profileOut(row) {
  return row ? { platform: row.platform, handle: row.handle } : null;
}

export async function boardPayload(db, { game, variant, limit, token }) {
  const profile = await profileByToken(db, token);
  const rows = await db.prepare(
    'SELECT p.id AS profile_id, p.platform, p.handle, s.value, s.rank_value, s.display, s.label, s.hi, s.details, s.updated_at ' +
    'FROM scores s JOIN profiles p ON p.id = s.profile_id ' +
    'WHERE s.game = ? AND s.variant = ? ' +
    'ORDER BY s.rank_value ASC, s.updated_at ASC, p.id ASC LIMIT ?'
  ).bind(game, variant, limit).all();
  const totalRow = await db.prepare('SELECT COUNT(*) AS n FROM scores WHERE game = ? AND variant = ?').bind(game, variant).first();
  const total = Number(totalRow && totalRow.n) || 0;
  let prev = null, rank = 0;
  const entries = (rows.results || []).map((row, idx) => {
    const rv = Number(row.rank_value);
    if (prev === null || rv !== prev) { rank = idx + 1; prev = rv; }
    return {
      rank,
      platform: row.platform,
      handle: row.handle,
      value: Number(row.value),
      display: row.display,
      label: row.label,
      hi: !!row.hi,
      details: parseDetails(row.details),
      updatedAt: Number(row.updated_at),
      isYou: !!(profile && Number(profile.id) === Number(row.profile_id)),
    };
  });
  let me = null;
  if (profile) {
    const mine = await db.prepare(
      'SELECT value, rank_value, display, label, hi, details, updated_at FROM scores WHERE profile_id = ? AND game = ? AND variant = ?'
    ).bind(profile.id, game, variant).first();
    if (mine) {
      const better = await db.prepare(
        'SELECT COUNT(*) AS n FROM scores WHERE game = ? AND variant = ? AND rank_value < ?'
      ).bind(game, variant, mine.rank_value).first();
      me = {
        rank: (Number(better && better.n) || 0) + 1,
        platform: profile.platform,
        handle: profile.handle,
        value: Number(mine.value),
        display: mine.display,
        label: mine.label,
        hi: !!mine.hi,
        details: parseDetails(mine.details),
        updatedAt: Number(mine.updated_at),
      };
    }
  }
  return {
    ok: true,
    game,
    variant,
    entries,
    total,
    me,
    profile: profileOut(profile),
  };
}
