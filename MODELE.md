# Modèle de données (V2, 26/12/2026)

## Maisons
- Collections **propres à une maison** : plan, pan, extra, mag, adj, skip, cart, geler, foyer, achat (magasin où acheter un article ; absent = magasin principal). Clé enregistrée : `maison~clé`.
- `reg.conso` (dernier jour retiré des réserves) existe par maison : `conso~maison`. `reg.bud` est commun.
- Collections **communes** : recs, ings, like, prix, hist (champ `m` = maison), choix, maisons, gens, presence, situations, regime, avis.
- `partage/maisons.js` : `chez(E, maison)` rend un état à l'ancien format, `ranger(maison, ops)` remet le préfixe. `calcul.js` ne connaît pas les maisons.

## Personnes et présence
- `gens` id {n, m?} : m = maison habituelle, absente pour un invité. `presence` 'personne|jour' = maison ou '-'.
- Où est quelqu'un : presence du jour, sinon maison habituelle. Portions d'un repas : `p` s'il est imposé, sinon nombre de présents.
- `situations` id {n, g: {personne: maison ou '-'}} : posée sur des dates, elle écrit des `presence`.

## Restrictions
- `regime` 'personne|aliment' ou 'personne|f_famille' {v, j?} : 0 = vérifié, mange ; 1 = pas en ce moment (jusqu'à j) ; 2 = jamais.
- Verdict : non, à vérifier, ok. Inconnu = à vérifier. Aucune donnée médicale n'est demandée ni enregistrée.

## Avis
- `avis` 'personne|jour|moment' {r?, n, v 1 à 4, c?}.

## Comptes
- Tables `comptes`, `invitations`, `sessions.compte`. L'ancien code partagé ne sert qu'à créer le tout premier compte.
