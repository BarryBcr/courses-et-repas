/** Dates en texte ISO (AAAA-MM-JJ) : elles se comparent avec < et >, et ne dépendent pas du fuseau du téléphone. */
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const utc = s => { const [a, m, j] = s.split('-').map(Number); return Date.UTC(a, m - 1, j); };
export const plus = (s, n) => new Date(utc(s) + n * 864e5).toISOString().slice(0, 10);
export const ecart = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
export const jourSemaine = s => new Date(utc(s)).getUTCDay();
export const lundi = s => plus(s, -((jourSemaine(s) + 6) % 7));
export const versDate = s => { const [a, m, j] = s.split('-').map(Number); return new Date(a, m - 1, j); };
export const estDate = s => typeof s === 'string' && /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(s);
