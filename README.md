# EBank

EBank est un projet académique de banque en ligne simulée. Un client peut se connecter, consulter ses comptes et effectuer un virement entre deux comptes de démonstration. Le projet sert à montrer comment développer un frontend et un backend en microservices, les conteneuriser avec Docker et livrer automatiquement chaque changement intégré sur Azure.

## Périmètre de la première version

- Se connecter avec un utilisateur de démonstration et se déconnecter.
- Consulter ses comptes, leurs soldes et leur historique d’opérations.
- Envoyer un virement en MAD vers un compte bénéficiaire de démonstration.
- Refuser un montant invalide, un solde insuffisant ou un débit depuis le compte d’un autre utilisateur.
- Afficher une confirmation avec une référence de virement.

Les comptes, les clients et les fonds sont fictifs. Les paiements par carte, les virements interbancaires et l’ouverture de compte sont hors périmètre de cette première version.

## Démarrer en local

La version déployée sur Azure est disponible à l’adresse [EBank — Espace client](https://ebank-frontend.greensmoke-74d9bb3d.francecentral.azurecontainerapps.io/).

Exécuter ces commandes à la racine du dépôt avec Docker et Docker Compose v2.

```sh
docker compose up --build -d
docker compose ps -a
```

Ouvrir [l’espace client EBank](http://localhost:8080). Les deux utilisateurs locaux, `salma` et `amine`, ont le mot de passe de démonstration `EBank-Demo-2026`. Se connecter avec `salma` et envoyer un petit montant depuis `EB-100001` vers `EB-200001`. Se connecter ensuite avec `amine` pour voir le crédit dans son historique.

Compose initialise PostgreSQL, génère les clés RSA locales et applique les migrations avant le démarrage des API. Pour libérer les conteneurs en conservant les soldes, exécuter `docker compose down`. Pour changer le port local ou le mot de passe de démonstration, définir `EBANK_PORT` ou `DEMO_PASSWORD` dans un fichier `.env` à la racine.

Sur une base de démonstration fraîche, la commande suivante rejoue le parcours complet via Nginx et modifie les soldes de test. Utiliser Node.js 22 ou supérieur. Si le port ou le mot de passe ont été personnalisés, fournir `EBANK_URL` et `DEMO_PASSWORD` dans l’environnement de Node.

```sh
node scripts/smoke.mjs --compose-tokens
```

## Architecture proposée

```mermaid
flowchart LR
    Client[Navigateur] -->|HTTPS| Web[Frontend React et Nginx]
    Web -->|/api/auth| Auth[Service Identité · Django]
    Web -->|/api/accounts et /api/transfers| Banking[Service Comptes et Virements · Spring Boot]
    Auth --> AuthDB[(Base identity)]
    Banking --> BankingDB[(Base banking)]
```

| Composant | Responsabilité | Technologies proposées |
| --- | --- | --- |
| Frontend | Écrans de connexion, tableau de bord, historique et formulaire de virement | React, TypeScript, Vite, Nginx |
| Service Identité | Utilisateurs de démonstration, connexion et émission de jetons signés | Python, Django, Django REST Framework, Simple JWT |
| Service Comptes et Virements | Comptes bancaires, contrôle des accès, soldes et registre des opérations | Java, Spring Boot, Spring Security, Spring Data JPA, Maven |
| Données | Deux bases logiques, `identity` et `banking`, sur un serveur PostgreSQL partagé | PostgreSQL, migrations Django pour `identity`, Flyway pour `banking` |

Chaque microservice dispose de sa propre image Docker, de ses propres migrations et d’un rôle PostgreSQL limité à sa base. Nginx sert le frontend et route les appels `/api` sur le même domaine.

Django utilise son système d’authentification pour gérer les utilisateurs et signe les jetons d’accès avec une clé privée RSA (`RS256`). React envoie le jeton d’accès dans l’en-tête `Authorization: Bearer`. Spring Security utilise la clé publique pour vérifier la signature et contrôle l’expiration, l’émetteur, l’audience et le type de jeton. Le service Comptes et Virements utilise l’identifiant porté par le jeton pour vérifier que l’utilisateur possède le compte à débiter. [Configuration de Simple JWT](https://django-rest-framework-simplejwt.readthedocs.io/en/stable/settings.html) · [Validation JWT dans Spring Security](https://docs.spring.io/spring-security/reference/servlet/oauth2/resource-server/jwt.html)

Le service Comptes et Virements enregistre le débit, le crédit et les écritures d’historique dans une seule transaction PostgreSQL. Il conserve les montants en centimes et verrouille les deux comptes dans un ordre stable pendant l’opération pour contrôler le solde lors de virements simultanés. Une clé d’idempotence associée à l’utilisateur évite de débiter deux fois si la même demande est rejouée.

## Conteneurs et déploiement Azure

| Environnement | Configuration proposée |
| --- | --- |
| Local | Docker Compose lance le frontend, les deux microservices et un conteneur PostgreSQL avec un volume persistant. Un jeu de données crée deux utilisateurs et plusieurs comptes fictifs. |
| Azure | Trois Azure Container Apps exécutent les images. Le frontend est accessible en HTTPS et les deux services backend utilisent un ingress interne. |
| Données Azure | Azure Database for PostgreSQL Flexible Server héberge les deux bases. Un réseau virtuel et une zone DNS privée permettent aux services et aux jobs de migration d’y accéder. |
| Registre, secrets et logs | Azure Container Registry stocke les images. Les applications utilisent une identité managée pour les récupérer et accèdent à leurs secrets applicatifs via Key Vault. Log Analytics centralise les journaux. |
| Infrastructure | Bicep décrit les ressources Azure pour pouvoir recréer l’environnement de démonstration. |

La création initiale de l’environnement demande un abonnement Azure, une région choisie et les droits nécessaires pour créer les ressources et attribuer les rôles. Le coût de PostgreSQL, du registre et des journaux est à estimer sur l’abonnement disponible.

Références Microsoft Learn pour [l’ingress de Container Apps](https://learn.microsoft.com/en-us/azure/container-apps/ingress-overview) et [l’accès privé à PostgreSQL](https://learn.microsoft.com/en-us/azure/postgresql/network/concepts-networking-private).

### Configurer le premier déploiement

1. Créer ou choisir le dépôt GitHub du projet et un groupe de ressources Azure dédié. Dans GitHub, créer l’environnement Actions `azure-demo`, limiter ses branches de déploiement à `main` et laisser l’approbation manuelle désactivée pour une livraison entièrement automatique.
2. Depuis la racine du projet, dans un terminal Bash disposant d’Azure CLI, de `jq` et d’OpenSSL, lancer les commandes suivantes. Le compte Azure doit pouvoir créer les ressources et attribuer des rôles sur le groupe. Remplacer les valeurs d’exemple par celles de votre abonnement et dépôt.

   ```sh
   az login
   az account set --subscription ID_ABONNEMENT
   bash infra/azure/setup.sh rg-ebank westeurope PROPRIETAIRE/DEPOT
   ```

3. Entrer un mot de passe dédié à la démo Azure quand le script le demande. Le script prépare le réseau privé, PostgreSQL, le registre, les identités managées, Key Vault et la fédération OIDC. Il conserve le matériel généré dans `.azure/`, un dossier ignoré par Git à garder pour reprendre la configuration avec les mêmes secrets en cas d’interruption.
   Si la région refuse la taille `Standard_B1ms` par défaut, choisir une taille disponible et vérifier son tarif. Pour une instance General Purpose en France Central, relancer le script avec `AZURE_POSTGRES_SKU=Standard_D2ads_v5` et `AZURE_POSTGRES_TIER=GeneralPurpose`.
4. Copier les trois secrets (`AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`) et les quatre variables (`AZURE_RESOURCE_GROUP`, `AZURE_ACR_NAME`, `AZURE_VAULT_NAME`, `AZURE_POSTGRES_HOST`) affichés par le script dans l’environnement GitHub `azure-demo`. Le mot de passe de démo et les secrets PostgreSQL restent dans Key Vault côté Azure.
5. Pousser sur `main` ou relancer le workflow depuis l’onglet **Actions** si le commit est déjà publié. Après réussite, le résumé du job GitHub affiche l’URL HTTPS publique. Les utilisateurs `salma` et `amine` se connectent avec le mot de passe choisi à l’étape 3.

## Pipeline CI/CD avec GitHub Actions

| Déclencheur | Exécution automatique |
| --- | --- |
| Push sur une branche de travail ou mise à jour d’une pull request | Construire les trois images, compiler React et Spring Boot, puis exécuter les tests d’intégration des API et des virements avec Docker Compose et PostgreSQL. |
| Push sur `main` après intégration d’un changement frontend ou backend | Rejouer les validations. Après réussite, publier les images testées dans Azure Container Registry avec le SHA Git, exécuter les migrations puis déployer les nouvelles révisions sur Azure. |

Le [workflow GitHub Actions](.github/workflows/ci-cd.yml) construit les trois composants à chaque push. Après la configuration initiale, un push validé sur `main` suffit pour les livrer. Si un push plus récent arrive avant qu’un déploiement commence, le workflow donne la priorité au dernier commit de `main`.

1. GitHub Actions s’authentifie sur Azure via OpenID Connect avec une identité fédérée réservée au déploiement.
2. Le workflow publie les images, puis lance les jobs de migration dans l’environnement Azure qui accède à PostgreSQL. Le job Identité exécute `python manage.py migrate --noinput`. Le job Comptes et Virements applique les scripts Flyway en mode migration, puis s’arrête. Un échec bloque le déploiement de l’application. [Migrations Flyway avec Spring Boot](https://docs.spring.io/spring-boot/how-to/data-initialization.html)
3. Le workflow déploie les microservices puis le frontend. Les changements d’API et de schéma restent compatibles avec les révisions encore en service pendant la mise à jour.
4. Les sondes vérifient que les révisions répondent. Un test après déploiement vérifie depuis l’URL publique que le frontend et son API sont accessibles. En cas d’échec, le workflow signale l’erreur. Les révisions précédentes servent de point de retour si les migrations sont compatibles.

Références Microsoft Learn pour [GitHub Actions et Container Apps](https://learn.microsoft.com/en-us/azure/container-apps/github-actions), [l’authentification OIDC](https://learn.microsoft.com/en-us/azure/developer/github/connect-from-azure-openid-connect) et [les jobs Container Apps](https://learn.microsoft.com/en-us/azure/container-apps/jobs).

## Structure du dépôt

```text
ebank/
├── frontend/
├── services/
│   ├── identity/
│   └── banking/
├── infra/
├── scripts/
├── .github/workflows/
├── compose.yaml
└── README.md
```

## Plan de réalisation et démonstration

1. **Application locale** — Créer les écrans, les API REST et les migrations. Vérifier que Spring Boot accepte un jeton d’accès émis par Django et rejette un jeton expiré ou un jeton de rafraîchissement. Tester un virement réussi, un solde insuffisant, un accès interdit et le rejeu d’une demande.
2. **Docker** — Ajouter un Dockerfile par composant. Vérifier qu’un lancement avec Docker Compose démarre l’ensemble et que PostgreSQL conserve les données entre deux redémarrages.
3. **Azure et CI/CD** — Provisionner les ressources, configurer GitHub Actions et vérifier l’accès à l’URL publique après le premier déploiement.
4. **Soutenance** — Présenter l’architecture, effectuer un virement fictif, puis intégrer séparément un changement React, un changement Django et un changement Spring Boot. Pour chaque changement, montrer l’exécution GitHub Actions, la nouvelle révision Azure et le résultat sur l’application publique.

## Points à valider avec le professeur

- Est-ce que deux microservices suffisent pour le barème, et est-ce qu’un serveur PostgreSQL partagé avec deux bases séparées est accepté ?
- GitHub Actions et Azure Container Apps conviennent-ils, ou le cours impose-t-il Azure DevOps, AKS ou un autre service ?
- Quel abonnement et quel budget Azure sont disponibles pour la démonstration ?
- La livraison automatique depuis `main` répond-elle à l’exigence, avec une CI sur les branches de travail ?
