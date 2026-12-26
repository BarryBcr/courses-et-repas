# Modèle de données (V2, 26/12/2026)

## Maisons
- Collections **propres à une maison** : plan, pan, extra, mag, adj, skip, cart, geler, foyer, rythme, equip, mini, cuit, fait, pris, verif, fixe, jete, achat (magasin où acheter un article ; absent = magasin principal). Clé enregistrée : `maison~clé`.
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

## Ajouts du lot 6
- `manque` (commune) : `magasin|ingrédient` → `{d, w}`, article introuvable dans ce magasin (`w` : `auto` = la recherche n'a rien trouvé, `main` = dit par quelqu'un).
- `geler` : 1 = à congeler, 2 = pris maintenant même s'il est fragile.
- `recs.o` : mesure d'origine de chaque ingrédient, `recs.url` : page de la recette d'origine.
- **Séance de courses** `{cle, du, au, tout?}` : une semaine, ou « Tout » (tous les jours planifiés). La clé de « Tout » est le dimanche d'avant, pour ne jamais mélanger ses coches avec celles d'une semaine.
- Côté téléphone seulement (`public/js/moment.js`) : `P.courses` = courses en cours, `P.rangees` = dernières courses finies, pour que le ticket corrige leur dépense au lieu d'en créer une deuxième.
- Les demandes d'accès (`serveur/demandes.js`) ont leur propre table SQLite `demandes`, gardée 24 h, hors de l'état partagé : elles survivent à un redémarrage, et le mot de passe n'y est que haché.
- `plan.de` : `date|moment` du plat dont ce repas est le reste (il n'achète rien, le plat d'origine est cuisiné pour tout le monde) ; `plan.gel` : ce reste passe par le congélateur. Moments : m matin, l midi, g goûter, c cuisine à l'avance, d soir. Tout écrit passe par `accorder()` (partage/restes.js) dans noyau.js, pour qu'un reste ne soit jamais orphelin.
- `rythme` (maison) : `1|l` = habitude du lundi midi, `2026-12-28|d` = ce soir-là seulement (1 pressé, 2 normal, 3 j'ai le temps) ; `presse`, `normal` = minutes ; `garde` = jours de garde d'un reste au frais ; `long` = minutes au-delà desquelles un plat attend le week-end ; `heure_l`, `heure_d` = heures des repas. Absent = réglage de départ (partage/rythme.js).
- `equip` (maison) : appareil → 1 on l'a, 2 on ne l'a pas. Absent = on suppose qu'on l'a (plaques, four, micro-ondes, mixeur).
- `recs.de` : notre version d'une recette fournie. Nom, préparation et photo viennent de l'originale tant qu'on ne les a pas changés ; l'originale est masquée des listes et revient si on efface la version.

## Réserves utiles
- `mini` (maison) : `ingrédient` → quantité à toujours avoir. Comparée à ce qui restera après les repas de la séance ; le manque rejoint `buy` et se lit à part dans `min`. Ni produits de la maison, ni articles libres.
- `fait` (maison) : `date|moment` → `{ r, e }`, ce qu'on a dit du repas : 1 cuisiné, 2 pas cuisiné, 3 validé (« Réajuster » n'y touche pas). Seule marque écrite par les téléphones ; sans effet si `r` n'est plus le plat prévu. Règles : `partage/suivi.js`.
- `pris` (maison) : `date|moment` → ce que ce repas a retiré des réserves, pour pouvoir le rendre exactement. **Écrit par le serveur seul** (absent de `COL`) : deux téléphones ne retirent jamais deux fois. Sans réponse, un repas passé compte comme cuisiné, corrigeable 7 jours.
- `cuit` (maison) : ancienne forme de `fait`, encore lue pour les téléphones pas à jour.
- `verif` (maison) : `ingrédient` → `{ d, q? }`, réserve confirmée ce jour-là (`q` = quantité confirmée, même étonnante). La clé `semaine` garde le jour de la dernière vérification.
- `fixe` (maison) : `ingrédient` → `{ q, d? }`, à acheter chaque semaine (plancher de `buy`, `d` = dernier achat, redû après 5 jours).
- `jete` (maison) : id → `{ d, i, q, v? }`, aliment jeté ce jour-là et sa valeur ; sans `v`, le prix n'était pas connu.
