// Loads the browser daily engine (assets/js/daily.js) in Node for test expectations.
import { readFileSync } from 'node:fs';
const code = readFileSync(new URL('../../assets/js/daily.js', import.meta.url), 'utf8');
const mod = { exports: {} };
new Function('module', 'exports', code)(mod, mod.exports);
export const daily = mod.exports;
export default daily;
