/** Pays des recettes et régions du filtre. Les noms affichés viennent du téléphone (Intl), pas d'une liste traduite à la main. */
export const CODES = { Greece: 'GR', Mexico: 'MX', 'United Kingdom': 'GB', Netherlands: 'NL', Italy: 'IT', Japan: 'JP', Thailand: 'TH', France: 'FR', 'United States': 'US', Ireland: 'IE', Morocco: 'MA', India: 'IN', Canada: 'CA', Malaysia: 'MY', Vietnam: 'VN', Russia: 'RU', Spain: 'ES', Jamaica: 'JM', China: 'CN', Egypt: 'EG', Kenya: 'KE', Tunisia: 'TN', Turkey: 'TR', Poland: 'PL', Portugal: 'PT', Croatia: 'HR', Uruguay: 'UY', Philippines: 'PH', Ukraine: 'UA', Syria: 'SY', Australia: 'AU', Norway: 'NO', Argentina: 'AR', Slovakia: 'SK', 'Saudi Arabia': 'SA', Algeria: 'DZ', Venezuela: 'VE', Afghanistan: 'AF', Albania: 'AL', Andorra: 'AD', Cambodia: 'KH', Laos: 'LA', Angola: 'AO', 'Antigua and Barbuda': 'AG', Armenia: 'AM', Aruba: 'AW', Austria: 'AT', Azerbaijan: 'AZ', Bahamas: 'BS', Bangladesh: 'BD', Barbados: 'BB', Belgium: 'BE', Botswana: 'BW', Brazil: 'BR', Bulgaria: 'BG', 'Cayman Islands': 'KY', Chile: 'CL', Colombia: 'CO', 'Costa Rica': 'CR', Cuba: 'CU', Denmark: 'DK', Dominica: 'DM', 'Dominican Republic': 'DO', Ecuador: 'EC', Estonia: 'EE', Ethiopia: 'ET', Finland: 'FI', Georgia: 'GE', Germany: 'DE', Ghana: 'GH', Hungary: 'HU', Indonesia: 'ID', Iran: 'IR', Iraq: 'IQ', Israel: 'IL', 'Ivory Coast': 'CI', Jordan: 'JO', Lebanon: 'LB', Madagascar: 'MG', Mali: 'ML', Nepal: 'NP', Nigeria: 'NG', Pakistan: 'PK', Palestine: 'PS', Peru: 'PE', Romania: 'RO', Senegal: 'SN', Serbia: 'RS', Singapore: 'SG', 'South Africa': 'ZA', 'South Korea': 'KR', 'Sri Lanka': 'LK', Sudan: 'SD', Sweden: 'SE', Switzerland: 'CH', Taiwan: 'TW', Tanzania: 'TZ', Uganda: 'UG', Yemen: 'YE', Zambia: 'ZM', Zimbabwe: 'ZW' };
const L = s => s.split(' ');
/** Le Maghreb et l'Égypte sont dans les deux régions où on les cherche. */
export const REGIONS = {
  orient: L('IQ SY SA TR LB IR JO PS IL YE AE KW QA BH OM AM AZ AF EG MA DZ TN GE'), afrique: L('SN NG CI ML GH KE BW AO ET ZA TZ UG CM GN MG SD ZM ZW EG MA DZ TN LY'),
  asie: L('CN JP TH VN IN MY PH KH LA BD PK NP LK ID SG KR TW'), france: ['FR'], europe: L('GB IE ES PT IT GR NL BE AT AL AD HR PL UA RU NO DK SK BG EE FI SE HU RO RS CH DE GE'),
  ameriques: L('US CA MX JM AR UY VE BR CL CO CR CU DM DO EC PE BS BB AG AW KY'), oceanie: ['AU', 'NZ'],
};
const appartient = (region, pays) => !Object.hasOwn(REGIONS, region) || REGIONS[region].includes(pays);
/** Cette recette vient-elle de là ? Une région ou un pays vide (ou inconnu, comme « desserts ») ne filtre rien ; une recette sans pays n'est nulle part. */
export const estDe = (r, region = '', pays = '') => appartient(region, r.pays) && (!pays || r.pays === pays);
/** Combien de recettes par région et par pays : { n, regions: { asie: 12 }, pays: { VN: 4 } }. La somme des régions peut dépasser le total : le Maroc compte dans deux. */
export function compterLieux(R) {
  const pays = {}, regions = {}; for (const r of R) if (r.pays) pays[r.pays] = (pays[r.pays] || 0) + 1;
  for (const k of Object.keys(REGIONS)) regions[k] = REGIONS[k].reduce((a, p) => a + (pays[p] || 0), 0); return { n: R.length, regions, pays };
}
/** Régions à proposer : celles qui ont une recette, et celle déjà choisie même à zéro, sinon on ne pourrait plus l'enlever. */
export const regionsUtiles = (comptes, choisie) => Object.keys(REGIONS).filter(k => comptes.regions[k] > 0 || k === choisie);
/** Pays à proposer dans une région, le plus fourni d'abord. */
export const paysUtiles = (comptes, region, choisi) => (Object.hasOwn(REGIONS, region) ? REGIONS[region] : []).filter(p => comptes.pays[p] > 0 || p === choisi).sort((a, b) => (comptes.pays[b] || 0) - (comptes.pays[a] || 0) || (a < b ? -1 : 1));
