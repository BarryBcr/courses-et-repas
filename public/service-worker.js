/**
 * Mode sans réseau et rappels.
 * Pages et code : réseau d'abord, copie gardée si le réseau manque. Images et polices : copie d'abord.
 * L'API n'est jamais mise en cache : l'état vit dans noyau.js. Changer VERSION efface les anciennes copies.
 */
const VERSION = 'courses-20261226200139';
const COQUE = ['/', '/style.css', '/icones.css', '/manifeste.webmanifest', '/icones/icone.svg', '/polices/onest-latin-wght-normal.woff2', '/polices/phosphor.woff2', '/polices/phosphor-fill.woff2',
  ...['app', 'actions', 'capteurs', 'comptes', 'convives', 'foyers', 'journal', 'verdicts', 'ecrans', 'fenetres', 'noyau', 'outils', 'photos-produits', 'textes', 'theme', 'idees', 'comparaison', 'produit', 'suggestions', 'glisser', 'manquants', 'courses', 'moment', 'planning', 'balayer', 'avec', 'variantes', 'ajout', 'reserves', 'cuisine', 'lieux', 'suivi'].map(f => `/js/${f}.js`), ...['calcul', 'hors-liste', 'reserves', 'dates', 'enseignes', 'gouts', 'ingredients', 'maisons', 'recettes', 'restes', 'rythme', 'semaine', 'articles', 'anciens', 'suivi', 'reajuster', 'materiel', 'depuis-ingredients', 'variantes', 'recettes-monde', 'recommander', 'regimes', 'synchro', 'etapes', 'cout', 'recettes-asie', 'pays'].map(f => `/partage/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(COQUE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(L => Promise.all(L.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const garder = (r, rep) => { if (rep.ok && rep.type === 'basic') { const c = rep.clone(); caches.open(VERSION).then(k => k.put(r, c)); } return rep; };
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  if (/^\/(img|produits|logos|polices|icones|photos)\//.test(u.pathname)) return e.respondWith(caches.match(e.request).then(c => c || fetch(e.request).then(r => garder(e.request, r))));
  const cle = e.request.mode === 'navigate' ? '/' : e.request;
  e.respondWith(fetch(e.request, { signal: AbortSignal.timeout(5000) }).then(r => garder(cle, r)).catch(() => caches.match(cle).then(c => c || Response.error())));
});
/* La notification arrive vide : le texte est lu sur notre serveur, avec la session de ce téléphone. */
self.addEventListener('push', e => e.waitUntil(fetch('/api/rappels').then(r => r.ok ? r.json() : null).catch(() => null).then(r => self.registration.showNotification('Nos courses', { body: r?.texte || 'OK', icon: '/icones/icone-192.png', tag: 'rappel', data: r?.onglet || 'home' }))));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.openWindow(`/?o=${e.notification.data}`)); });
