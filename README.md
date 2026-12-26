# Nos courses

Repas, liste de courses, réserves et budget d'une maison, à plusieurs, en France et en Allemagne. Application web pour téléphone, en français, anglais et allemand, à héberger soi-même.

- **Semaine** : repas planifiés selon les goûts, les réserves et ce que chacun évite. Chaque repas se marque cuisiné, pas cuisiné ou validé, et « Réajuster la semaine » repart de ce qu’il y a à la maison.
- **Liste** : quantités calculées pour les personnes présentes, répartie entre plusieurs magasins, comparaison des prix, budget du mois.
- **Maisons** : chacun a son compte, dit où il est, invite des gens pour quelques jours.
- **Recettes du monde** : TheMealDB copié sur votre serveur, plus des plats irakiens, ouest-africains et français écrits ici ; conseils selon le reste de la semaine ; glisser un repas sur un autre les échange.
- **Selon le temps et le matériel** : durée maximum par repas, restes gardés pour un autre jour, rien qui demande un four qu'on n'a pas.
- **Réserves** : à manger vite, bientôt fini, minimum à toujours avoir, vérification de deux minutes par semaine, ce qui a été jeté dans le mois.
- **Cuisiner** : étapes une par une, minuteurs, quantités selon les portions. Un téléphone verrouillé ne sonne pas : c'est une limite du web.
- **Discuter avec ChatGPT** (facultatif) : une envie, un ajustement, ou toute la semaine. Avec l'abonnement ChatGPT de l'utilisateur, par *Sign in with ChatGPT*.

Aucune dépendance npm : Node 22, SQLite intégré, JavaScript natif.

## Installer

```
cp reglages.exemple reglages
node creer-code.mjs          # recopier CODE_HACHE dans reglages, garder le code
mkdir donnees && sudo chown 1000:1000 donnees
docker compose up -d --build
```

Mettre un serveur web avec HTTPS devant le port 3120. Le code sert à créer le premier compte ; les suivants entrent par un lien d'invitation.

## Brancher ChatGPT

Sur l'ordinateur de la personne, avec un accès SSH au serveur : `SERVEUR=mon-serveur node deploiement/brancher-chatgpt.mjs <prénom>`. Les jetons restent sur le serveur, dans un fichier privé. Les prénoms et les commentaires ne sont pas envoyés à OpenAI ; les aliments à éviter le sont, sans dire pour qui.

## Recettes et images

Au premier démarrage, le serveur copie les recettes de TheMealDB (clé de démonstration : usage personnel ; pour une app publiée, prendre une clé chez eux). Les photos cherchées viennent de Wikipédia, Wikimedia Commons et Openverse, auteur indiqué ; à défaut, une image créée par Pollinations.

Les logos d'enseignes et les photos de plats ne sont pas fournis. Les ajouter dans `public/logos/<nom>.svg`, `public/img/<recette>.jpg` et `public/produits/<ingrédient>.jpg`.

Les verdicts « OK » ou « à vérifier » aident à choisir un plat. Ils ne remplacent ni la lecture des étiquettes, ni un avis médical.

Tests : `npm test`. Licence MIT. Magasins © contributeurs OpenStreetMap. Produits : Open Food Facts. Polices Onest et Phosphor, lecteur ZXing : licences dans `public/`.
