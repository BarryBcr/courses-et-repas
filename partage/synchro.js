/**
 * Synchronisation à deux, avec ou sans réseau.
 * base = dernière version connue du serveur, E = version affichée. Ce qui diffère part au serveur.
 * Règle : dernière écriture reçue par le serveur gagne, clé par clé. Une modification locale pas encore
 * envoyée n'est jamais écrasée par une réponse du serveur.
 */
const egal = (a, b) => a === b || JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
export function differences(base, E) {
  const ops = [];
  for (const c of Object.keys(E)) for (const k of new Set([...Object.keys(base[c] || {}), ...Object.keys(E[c])])) if (!egal(base[c]?.[k], E[c][k])) ops.push([c, k, E[c][k] ?? null]);
  return ops;
}
export function appliquer(E, ops) { for (const [c, k, v] of ops) if (Object.hasOwn(E, c)) { if (v == null) delete E[c][k]; else E[c][k] = v; } return E; }
/** Intègre les changements du serveur. Les clés modifiées localement depuis `base` gardent la valeur locale. */
export function integrer(base, E, changements) {
  const locales = new Set(differences(base, E).map(([c, k]) => `${c}\n${k}`));
  for (const op of changements) { appliquer(base, [structuredClone(op)]); if (!locales.has(`${op[0]}\n${op[1]}`)) appliquer(E, [structuredClone(op)]); }
}
