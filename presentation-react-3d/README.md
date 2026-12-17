# Soutenance EBank Cloud

Depuis `presentation-react-3d/`, utiliser Node.js 22.12 ou supérieur.

```sh
npm ci
npm run dev
```

Pour répéter dans les conditions de production, lancer `npm run build`, puis `npm run preview`. Ouvrir l’adresse locale indiquée par Vite. Les polices, les modèles 3D et les icônes sont servis localement. Seuls les liens vers EBank et GitHub nécessitent un accès à Internet.

## Avant la soutenance

- Vérifier les prénoms, la date et les deux liens dans [src/config.ts](src/config.ts).
- Vérifier l’accès à la démo Azure avec les utilisateurs fictifs. Le mot de passe Azure est celui choisi au déploiement. Aucun mot de passe n’est embarqué dans la présentation.
- Préparer un onglet sur les révisions Azure et une exécution réussie de GitHub Actions. Un déploiement en direct peut dépasser les cinq minutes prévues.
- Passer en plein écran avec le bouton en bas à droite. En cas d’indisponibilité de WebGL 2, les schémas conservent leurs commandes et utilisent un rendu SVG.

## Déroulé proposé sur 17 minutes

| Diapositives | Sujet | Durée |
| --- | --- | --- |
| 1–2 | Introduction et périmètre | 1 min 30 |
| 3–5 | Architecture, authentification et virements | 5 min |
| 6–8 | Azure, comparaison et livraison | 4 min |
| 9 | Démonstration fonctionnelle et CI/CD | 5 min |
| 10–11 | Défis, perspectives et ouverture des questions | 1 min 30 |

## Commandes

- Les flèches gauche et droite changent de diapositive. Les touches Début et Fin ouvrent la première et la dernière.
- Le sommaire et les segments de progression permettent un accès direct. Chaque diapositive possède son adresse, par exemple `/#9` pour la démonstration.
- Sur les diapositives 3 et 6, survoler un composant pour afficher son rôle ou le sélectionner pour conserver sa fiche. Au clavier, utiliser Tab puis Entrée.
- Sur la diapositive 8, sélectionner une étape ou utiliser la flèche du panneau pour dérouler les cinq étapes.
- Les cases de la démonstration restent cochées pendant la navigation. « Réinitialiser » efface la liste. « Recommencer » relance la présentation et efface les coches.
