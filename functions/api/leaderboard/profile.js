import {
  fail, json, normalizeHandle, profileByToken, profileOut, readBody, tokenFromRequest,
} from '../../_lib/leaderboard.js';

export async function onRequestPatch({ request, env }) {
  try {
    const db = env.LEADERBOARD_DB;
    if (!db) return fail('unavailable', 503);
    const profile = await profileByToken(db, tokenFromRequest(request));
    if (!profile) return fail('profile_required', 401);
    const parsed = await readBody(request);
    if (parsed.tooLarge) return fail('too_large', 413);
    if (parsed.bad) return fail('bad_json', 400);
    const body = parsed.data;
    const platform = String(body.platform == null ? '' : body.platform).trim();
    if (platform !== 'x' && platform !== 'ig') return fail('bad_platform', 400);
    const handle = normalizeHandle(body.handle);
    if (!handle) return fail('bad_handle', 400);
    const now = Date.now();
    await db.prepare(
      'UPDATE profiles SET platform = ?, handle = ?, handle_norm = ?, updated_at = ? WHERE id = ?'
    ).bind(platform, handle, handle.toLowerCase(), now, profile.id).run();
    return json({ ok: true, profile: profileOut({ platform, handle }) });
  } catch (e) {
    return fail('server_error', 500);
  }
}
