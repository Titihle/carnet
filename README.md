# Carnet d'entraînement

Application web installable, utilisable hors ligne : https://titihle.github.io/carnet/

- `source/` : le code à modifier (React, Vite).
- À la racine : la version compilée, servie telle quelle par GitHub Pages. Ne pas la modifier à la main.

## Publier une nouvelle version

Dans `source/` : augmenter `version` dans `package.json`, puis

    npm ci
    npm test
    npm run build
    cp -r dist/. ..

Garder les anciens fichiers `index-*.js` et `index-*.css` de la version précédente : un
téléphone pas encore à jour peut en avoir besoin.

Les carnets sont stockés sur chaque appareil sous les clés `wtrack-*`, rattachées à
l'adresse du site. Changer d'adresse ou de clés ferait perdre l'accès aux données.
