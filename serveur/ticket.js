/**
 * Lecture d'un ticket de caisse. La photo est lue sur ce serveur (Tesseract), rien ne part ailleurs, et elle est effacée aussitôt.
 * Le résultat est une proposition : l'utilisateur vérifie avant d'enregistrer.
 */
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { estDate } from '../partage/dates.js';
import { ING, reconnaitre } from '../partage/ingredients.js';
import { Erreur, file } from './http.js';
import { jpeg } from './photos.js';
import { masse, pieces } from './produits.js';
import { R } from './reglages.js';

const un = file(200, 4);
const MARQUES = [['Leclerc', /leclerc/i, 'FR'], ['Intermarché', /intermarch/i, 'FR'], ['Carrefour', /carrefour/i, 'FR'], ['Auchan', /auchan/i, 'FR'], ['Monoprix', /monop/i, 'FR'], ['Super U', /(super|hyper|march[ée]) ?u\b|u express/i, 'FR'],
  ['Biocoop', /biocoop/i, 'FR'], ['Grand Frais', /grand ?frais/i, 'FR'], ['REWE', /\brewe\b/i, 'DE'], ['EDEKA', /edeka/i, 'DE'], ['Kaufland', /kaufland/i, 'DE'], ['PENNY', /\bpenny\b/i, 'DE'], ['Netto', /\bnetto marken/i, 'DE'], ['Lidl', /\blidl\b/i, null], ['Aldi', /\baldi\b/i, null]];
const TOTAL = /\b(total|a payer|à payer|montant|net a payer|summe|zu zahlen|gesamt(betrag)?)\b/i;
const HORS = /\b(sous.?total|total (ttc|ht|tva|remise|avantage)|tva|mwst|ust|netto|brutto|steuer|carte|cb|visa|mastercard|especes|espèces|rendu|monnaie|r[üu]ckgeld|bar\b|gegeben|ec.?karte|girocard|kartenzahlung|remise|rabatt|coupon|pfand|avantage|fid[ée]lit|points?|eligible|titre)/i;
const montant = s => parseFloat(s.replace(/\s/g, '').replace(',', '.'));

export function analyser(texte) {
  const lignes = texte.slice(0, 20000).split(/\r?\n/).map(l => l.replace(/\s+/g, ' ').trim().slice(0, 160)).filter(Boolean);
  const marque = MARQUES.find(m => m[1].test(texte)), pays = marque?.[2] || (/\b(summe|mwst|vielen dank)\b/i.test(texte) ? 'DE' : 'FR');
  let jour = null;
  for (const m of texte.matchAll(/\b(\d{2})[/.\-](\d{2})[/.\-](?:20)?(\d{2})\b/g)) { const j = `20${m[3]}-${m[2]}-${m[1]}`; if (estDate(j)) { jour = j; break; } }
  const articles = []; let tot = null;
  for (const l of lignes) {
    const m = l.match(/^(.*?)[\s.:*€]*(-?\d{1,4}\s?[.,]\s?\d{2})\s*(?:€|eur)?\s*[a-z*]{0,2}\d?$/i); if (!m) continue;
    const v = montant(m[2]), n = m[1].replace(/\b(eur|€)\b/gi, '').replace(/^[\d*#.\s]{4,}/, '').trim();
    if (TOTAL.test(l) && !/sous|zwischen|tva|mwst|remise/i.test(l)) { if (v > 0) tot = Math.max(tot ?? 0, v); continue; }
    /* Après le total viennent les moyens de paiement et les taxes, jamais des articles. */
    if (tot !== null || HORS.test(l) || v <= 0 || v > 500 || n.replace(/[^a-zà-ÿ]/gi, '').length < 3 || /^\d+\s*[x×*]/.test(n) || /€?\/ ?(kg|l|st)/i.test(n)) continue;
    const i = reconnaitre(n, pays), k = i && (ING[i].u === 'p' ? pieces(n) : masse(n));
    articles.push({ n: n.slice(0, 80), p: v, i, ...(k ? { k } : {}) });
  }
  const somme = Math.round(articles.reduce((a, x) => a + x.p, 0) * 100) / 100;
  return { magasin: marque?.[0] || '', pays, jour, total: tot ?? (somme || null), somme, articles: articles.slice(0, 150) };
}

const lecture = f => new Promise((ok, ko) => execFile(R.tesseract, [f, 'stdout', '-l', 'fra+deu', '--psm', '4'],
  { timeout: 45e3, maxBuffer: 1e6, killSignal: 'SIGKILL', env: { PATH: '/usr/local/bin:/usr/bin:/bin', OMP_THREAD_LIMIT: '1' } }, (e, o) => e ? ko(new Erreur(422, 'ticket_illisible')) : ok(o)));

export async function lireTicket(octets) {
  jpeg(octets, 40e6); const f = join(tmpdir(), `ticket-${randomUUID()}.jpg`);
  return un(async () => {
    try {
      await writeFile(f, octets, { mode: 0o600 });
      const r = analyser(await lecture(f)); if (!r.articles.length && !r.total) throw new Erreur(422, 'ticket_illisible');
      return r;
    } finally { await rm(f, { force: true }); }
  });
}
