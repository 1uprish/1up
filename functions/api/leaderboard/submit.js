import {
  cleanDetails, cleanDisplay, cleanGame, cleanLabel, cleanVariant, fail, json, metricDirection, normalizeHandle,
  parseValue, profileByToken, profileOut, randomToken, readBody, sha256hex, tokenFromRequest,
} from '../../_lib/leaderboard.js';

export async function onRequestPost({ request, env }) {
  try {
    const db = env.LEADERBOARD_DB;
    if (!db) return fail('unavailable', 503);
    const parsed = await readBody(request);
    if (parsed.tooLarge) return fail('too_large', 413);
    if (parsed.bad) return fail('bad_json', 400);
    const body = parsed.data;

    const game = cleanGame(body.game);
    if (!game) return fail('bad_game', 400);
    const variant = cleanVariant(body.variant);
    const label = cleanLabel(body.label);
    if (!label) return fail('bad_label', 400);
    const value = parseValue(body.value);
    if (value === null) return fail('bad_value', 400);
    const display = cleanDisplay(body.display, value);
    const hi = metricDirection(game, label) ? 1 : 0;
    const rankValue = hi ? -value : value;
    const details = cleanDetails(body.details);
    const detailsJson = JSON.stringify(details);

    let token = tokenFromRequest(request);
    let profile = await profileByToken(db, token);
    let issued = '';
    const now = Date.now();

    if (!profile) {
      const platform = String(body.platform == null ? '' : body.platform).trim();
      const handle = normalizeHandle(body.handle);
      if (!platform && !body.handle) return fail('profile_required', 401);
      if (platform !== 'x' && platform !== 'ig') return fail('bad_platform', 400);
      if (!handle) return fail('bad_handle', 400);
      token = randomToken();
      issued = token;
      const hash = await sha256hex(token);
      await db.prepare(
        'INSERT INTO profiles (token_hash, platform, handle, handle_norm, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).bind(hash, platform, handle, handle.toLowerCase(), now, now).run();
      profile = await profileByToken(db, token);
      if (!profile) return fail('server_error', 500);
    }

    const existing = await db.prepare(
      'SELECT value, rank_value, display, label, hi, details, updated_at FROM scores WHERE profile_id = ? AND game = ? AND variant = ?'
    ).bind(profile.id, game, variant).first();
    let improved = false;
    let current = existing;
    if (!existing) {
      await db.prepare(
        'INSERT INTO scores (profile_id, game, variant, value, rank_value, display, label, hi, details, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).bind(profile.id, game, variant, value, rankValue, display, label, hi, detailsJson, now).run();
      improved = true;
      current = { value, rank_value: rankValue, display, label, hi, details: detailsJson, updated_at: now };
    } else if (rankValue < Number(existing.rank_value)) {
      await db.prepare(
        'UPDATE scores SET value = ?, rank_value = ?, display = ?, label = ?, hi = ?, details = ?, updated_at = ? WHERE profile_id = ? AND game = ? AND variant = ?'
      ).bind(value, rankValue, display, label, hi, detailsJson, now, profile.id, game, variant).run();
      improved = true;
      current = { value, rank_value: rankValue, display, label, hi, details: detailsJson, updated_at: now };
    } else {
      /* Best score stays; the detail line (record, accuracy, etc.) still refreshes from the latest result. */
      if (detailsJson !== (existing.details || '[]')) {
        await db.prepare(
          'UPDATE scores SET details = ? WHERE profile_id = ? AND game = ? AND variant = ?'
        ).bind(detailsJson, profile.id, game, variant).run();
      }
      current = { ...existing, details: detailsJson };
    }

    const better = await db.prepare(
      'SELECT COUNT(*) AS n FROM scores WHERE game = ? AND variant = ? AND rank_value < ?'
    ).bind(game, variant, current.rank_value).first();
    const total = await db.prepare(
      'SELECT COUNT(*) AS n FROM scores WHERE game = ? AND variant = ?'
    ).bind(game, variant).first();

    const out = {
      ok: true,
      profile: profileOut(profile),
      game,
      variant,
      improved,
      score: {
        value: Number(current.value),
        display: current.display,
        label: current.label,
        hi: !!current.hi,
        details,
      },
      rank: (Number(better && better.n) || 0) + 1,
      total: Number(total && total.n) || 0,
    };
    if (issued) out.token = issued;
    return json(out);
  } catch (e) {
    return fail('server_error', 500);
  }
}
