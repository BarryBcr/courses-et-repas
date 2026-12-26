/** Réglages lus dans l'environnement. L'application refuse de démarrer si un réglage de sécurité manque. */
const lire = (n, d) => { const v = process.env[n] ?? d; if (v === undefined || v === '') throw new Error(`Réglage manquant : ${n}`); return v; };
export const R = {
  port: +lire('PORT', '3120'), hote: lire('HOTE', '127.0.0.1'), origine: lire('ORIGINE'), donnees: lire('DONNEES'),
  codeHache: lire('CODE_HACHE'), cleReef: process.env.CLE_REEFAPI || '', plafondCredits: +lire('PLAFOND_CREDITS_MOIS', '300'),
  vapidPublique: process.env.VAPID_PUBLIQUE || '', vapidPrivee: process.env.VAPID_PRIVEE || '', heureRappel: +lire('HEURE_RAPPEL', '18'),
  tesseract: lire('TESSERACT', 'tesseract'),
};
export const agent = 'nos-courses/1.0';
