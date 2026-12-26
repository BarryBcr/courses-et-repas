/** Tirages reproductibles : même graine, mêmes cas. Une graine en échec se rejoue à l'identique. */
export function hasard(g) { return () => { g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const entre = (r, a, b) => a + Math.floor(r() * (b - a + 1));
export const un = (r, L) => L[Math.floor(r() * L.length)];
