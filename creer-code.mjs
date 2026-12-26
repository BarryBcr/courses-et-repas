/** Tire un code au hasard et son empreinte. Le code ne sert qu'à créer le tout premier compte ; seule l'empreinte va dans « reglages ». */
import { randomBytes, randomInt, scryptSync } from 'node:crypto';
const code = Array.from({ length: 16 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[randomInt(31)]).join(''), sel = randomBytes(16).toString('hex');
console.log(`Code de la maison (à garder) : ${code.replace(/(.{4})(?=.)/g, '$1-')}\nCODE_HACHE=${sel}:${scryptSync(code, sel, 32).toString('hex')}`);
