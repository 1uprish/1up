/* One-shot source transform: wraps :hover rules in game CSS inside
   @media (hover: hover) and (pointer: fine) so touch taps never latch hover.
   Rules that are already gated (or inside @keyframes) are left untouched.
   Usage: node scripts/gate-hover.mjs [--check] */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'assets/css/games');
const check = process.argv.includes('--check');
const HOVER = /:hover\b/;
const GATE = '(hover: hover) and (pointer: fine)';

function splitTopLevel(str, sep) {
  const out = [];
  let cur = '', paren = 0, bracket = 0, quote = '';
  for (let i = 0; i < str.length; i++) {
    const c = str[i];
    if (quote) {
      cur += c;
      if (c === '\\') { cur += str[++i] || ''; continue; }
      if (c === quote) quote = '';
      continue;
    }
    if (c === '"' || c === "'") { quote = c; cur += c; continue; }
    if (c === '(') paren++;
    else if (c === ')') paren--;
    else if (c === '[') bracket++;
    else if (c === ']') bracket--;
    else if (c === sep && paren === 0 && bracket === 0) { out.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function skipComment(css, i) {
  const j = css.indexOf('*/', i + 2);
  return j < 0 ? css.length : j + 2;
}

/* Read a prelude up to { ; or } at top level. Returns { end, kind }. */
function readPrelude(css, i) {
  let paren = 0, bracket = 0, quote = '';
  const start = i;
  while (i < css.length) {
    const c = css[i];
    if (quote) {
      if (c === '\\') { i += 2; continue; }
      if (c === quote) quote = '';
      i++; continue;
    }
    if (c === '/' && css[i + 1] === '*') { i = skipComment(css, i); continue; }
    if (c === '"' || c === "'") { quote = c; i++; continue; }
    if (c === '(') paren++;
    else if (c === ')') paren--;
    else if (c === '[') bracket++;
    else if (c === ']') bracket--;
    else if (paren === 0 && bracket === 0 && (c === '{' || c === ';' || c === '}')) break;
    i++;
  }
  return { prelude: css.slice(start, i).trim(), end: i, kind: css[i] };
}

/* Read a balanced { ... } block starting at '{'. */
function readBlock(css, i) {
  let depth = 0, quote = '';
  const start = i;
  while (i < css.length) {
    const c = css[i];
    if (quote) {
      if (c === '\\') { i += 2; continue; }
      if (c === quote) quote = '';
      i++; continue;
    }
    if (c === '/' && css[i + 1] === '*') { i = skipComment(css, i); continue; }
    if (c === '"' || c === "'") { quote = c; i++; continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return { block: css.slice(start, i + 1), end: i + 1 }; }
    i++;
  }
  return { block: css.slice(start), end: css.length };
}

function gateHover(css, label) {
  let out = '', i = 0, gated = 0, split = 0;
  const stack = [];
  const isGated = () => stack.some((s) => s.gated);
  const inKeyframes = () => stack.some((s) => s.keyframes);

  while (i < css.length) {
    if (/\s/.test(css[i])) { out += css[i++]; continue; }
    if (css[i] === '/' && css[i + 1] === '*') { const j = skipComment(css, i); out += css.slice(i, j); i = j; continue; }
    if (css[i] === '}') { stack.pop(); out += '}'; i++; continue; }
    if (css[i] === ';') { out += ';'; i++; continue; }

    const p = readPrelude(css, i);
    if (p.kind === ';') { out += css.slice(i, p.end + 1); i = p.end + 1; continue; }
    if (p.kind === '}') { out += css.slice(i, p.end); i = p.end; continue; }
    if (p.kind !== '{') { out += css.slice(i); break; }

    if (p.prelude.startsWith('@')) {
      const keyframes = /^@(-\w+-)?keyframes\b/i.test(p.prelude);
      const media = /^@media\b/i.test(p.prelude);
      stack.push({ gated: isGated() || (media && /\(\s*hover\s*:\s*hover\s*\)/.test(p.prelude)), keyframes: keyframes || inKeyframes() });
      out += css.slice(i, p.end + 1);
      i = p.end + 1;
      continue;
    }

    const b = readBlock(css, p.end);
    const prelude = css.slice(i, p.end).trim();
    const block = b.block;
    if (HOVER.test(prelude) && !isGated() && !inKeyframes()) {
      const parts = splitTopLevel(prelude, ',');
      const plain = parts.filter((s) => !HOVER.test(s));
      const hov = parts.filter((s) => HOVER.test(s));
      if (plain.length) { out += plain.join(', ') + ' ' + block + '\n'; split++; }
      out += (plain.length ? '' : '') + `@media ${GATE} {\n  ${hov.join(', ')} ${block}\n}\n`;
      gated++;
    } else {
      out += css.slice(i, b.end);
    }
    i = b.end;
  }
  if (stack.length) throw new Error(`${label}: unbalanced braces (${stack.length})`);
  return { css: out, gated, split };
}

let totalGated = 0, totalSplit = 0, changed = 0;
for (const name of readdirSync(dir).filter((f) => f.endsWith('.css')).sort()) {
  const file = join(dir, name);
  const src = readFileSync(file, 'utf8');
  const res = gateHover(src, name);
  totalGated += res.gated; totalSplit += res.split;
  if (res.css !== src) {
    changed++;
    if (check) console.log(`would change ${name}: +${res.gated} gated (${res.split} split)`);
    else writeFileSync(file, res.css);
  }
}
console.log(`${check ? 'check' : 'done'}: ${changed} files, ${totalGated} hover rules gated, ${totalSplit} selector lists split`);
