# Nos courses

Repas, liste de courses, réserves et budget d'une maison, à plusieurs, en France et en Allemagne. Application web pour téléphone, en français, anglais et allemand, à héberger soi-même.

- **Semaine** : repas planifiés selon les goûts, les réserves et ce que chacun évite.
- **Liste** : quantités calculées pour les personnes présentes, répartie entre plusieurs magasins, comparaison des prix, budget du mois.
- **Maisons** : chacun a son compte, dit où il est, invite des gens pour quelques jours.
- **Recettes par ChatGPT** (facultatif) : avec l'abonnement ChatGPT de l'utilisateur, par *Sign in with ChatGPT*.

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

## Images

Les logos d'enseignes et les photos de plats ne sont pas fournis. Les ajouter dans `public/logos/<nom>.svg`, `public/img/<recette>.jpg` et `public/produits/<ingrédient>.jpg`.

Les verdicts « OK » ou « à vérifier » aident à choisir un plat. Ils ne remplacent ni la lecture des étiquettes, ni un avis médical.

Tests : `npm test`. Licence MIT. Magasins © contributeurs OpenStreetMap. Produits : Open Food Facts. Polices Onest et Phosphor, lecteur ZXing : licences dans `public/`.
