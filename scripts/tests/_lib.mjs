// Shared helpers for per-game test modules (underscore file: not run as a test).
export async function installCraft(page, prefix, flag = 't-craft') {
  await page.addInitScript(({ prefix, flag }) => {
    const raw = sessionStorage.getItem(flag);
    if (!raw) return;
    sessionStorage.removeItem(flag);
    const o = JSON.parse(raw);
    for (const [k, v] of Object.entries(o)) {
      if (v === null) localStorage.removeItem(prefix + k);
      else localStorage.setItem(prefix + k, typeof v === 'string' ? v : JSON.stringify(v));
    }
  }, { prefix, flag });
}
export async function craft(page, flag, obj, waitMs = 120) {
  await page.evaluate(({ flag, obj }) => sessionStorage.setItem(flag, JSON.stringify(obj)), { flag, obj });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(waitMs);
}
export const fit = (page, root) => page.evaluate((r) => {
  const g = document.querySelector(r).getBoundingClientRect();
  return { bottom: Math.round(g.bottom), sw: document.documentElement.scrollWidth, iw: innerWidth, vh: innerHeight };
}, root);
export const rect = (page, sel) => page.locator(sel).first().boundingBox();
