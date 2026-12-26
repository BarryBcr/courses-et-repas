/** Appareil photo : réduction d'image avant envoi, lecture de codes-barres en direct. */
import { $ } from './outils.js';

/** Redessine l'image : elle devient petite et perd ses métadonnées (dont le lieu de prise de vue). */
export async function reduire(fichier, cote, qualite = .8) {
  const url = URL.createObjectURL(fichier), i = new Image();
  try { await new Promise((ok, ko) => { i.onload = ok; i.onerror = ko; i.src = url; }); const k = Math.min(1, cote / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return await new Promise(ok => c.toBlob(ok, 'image/jpeg', qualite)); }
  finally { URL.revokeObjectURL(url); }
}
let flux = null, boucle = 0;
export function arreter() { clearTimeout(boucle); boucle = 0; flux?.getTracks().forEach(p => p.stop()); flux = null; }
/* iPhone n'a pas de lecteur intégré au navigateur : on charge alors ZXing, hébergé ici. */
async function lecteur() {
  if ('BarcodeDetector' in window) { const f = await BarcodeDetector.getSupportedFormats().catch(() => []); if (f.includes('ean_13')) { const d = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a'].filter(x => f.includes(x)) }); return async v => (await d.detect(v))[0]?.rawValue; } }
  if (!window.ZXing) await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = '/vendor/zxing.js'; s.onload = ok; s.onerror = ko; document.head.append(s); });
  const Z = window.ZXing, r = new Z.MultiFormatReader(), c = document.createElement('canvas');
  r.setHints(new Map([[Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A]], [Z.DecodeHintType.TRY_HARDER, true]]));
  return async v => { c.width = 800; c.height = Math.round(800 * v.videoHeight / v.videoWidth); c.getContext('2d', { willReadFrequently: true }).drawImage(v, 0, 0, c.width, c.height); try { return r.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(c)))).getText(); } catch { return null; } };
}
const cleValide = s => /^\d{8,14}$/.test(s) && [...s].reverse().slice(1).reduce((a, x, i) => a + x * (i % 2 ? 1 : 3), +s.at(-1)) % 10 === 0;
/** Lance la caméra et rend le code au premier résultat dont le chiffre de contrôle est juste. */
export async function scanner(trouve) {
  arreter(); flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
  const v = $('cam'); if (!v) return arreter(); v.srcObject = flux; await v.play(); const lire = await lecteur();
  const tour = async () => { if (!flux || !$('cam')) return arreter(); let s = null; try { if (v.videoWidth) s = await lire(v); } catch { /* image pas encore prête */ } if (s && cleValide(s)) { arreter(); navigator.vibrate?.(60); return trouve(s); } boucle = setTimeout(tour, 180); };
  tour();
}
