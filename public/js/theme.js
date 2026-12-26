/* Thème de CE téléphone, posé avant l'affichage pour éviter un éclair de l'autre couleur. Script classique, chargé dans l'en-tête. */
window.poserTheme = clair => { document.documentElement.dataset.theme = clair ? 'clair' : 'sombre'; document.querySelector('meta[name=theme-color]').content = clair ? '#ffffff' : '#151916'; document.querySelector('meta[name=color-scheme]').content = clair ? 'light' : 'dark'; };
try { window.poserTheme(JSON.parse(localStorage.getItem('courses-pref'))?.theme === 'clair'); } catch { window.poserTheme(false); }
