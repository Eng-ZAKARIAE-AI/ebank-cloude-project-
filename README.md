# EBank

EBank est un projet académique de banque en ligne simulée. Un client peut se connecter, consulter ses comptes et effectuer un virement entre deux comptes de démonstration. Le projet sert à montrer comment développer un frontend et un backend en microservices, les conteneuriser avec Docker et livrer automatiquement chaque changement intégré sur Azure.

## Périmètre de la première version

- Créer un profil EBank, se connecter et se déconnecter.
- Obtenir un compte courant de bienvenue, ouvrir un compte supplémentaire et consulter le solde total et l’historique.
- Envoyer un virement en MAD vers un compte bénéficiaire de démonstration.
- Refuser un montant invalide, un solde insuffisant ou un débit depuis le compte d’un autre utilisateur.
- Afficher une confirmation avec une référence de virement.

Les comptes, les clients et les fonds sont fictifs. Le premier accès à l’API Comptes ouvre automatiquement un compte courant avec 1 000 MAD de démonstration. Les comptes supplémentaires commencent à zéro. Les utilisateurs prédéfinis conservent leurs comptes et leurs soldes. Les paiements par carte et les virements interbancaires sont hors périmètre.

## Démarrer en local

Installer Docker avec la commande `docker compose` (incluse dans Docker Desktop), puis ouvrir un terminal à la racine du dépôt. Node.js 22 ou supérieur est requis sur la machine hôte pour le script de test. Docker fournit Python, Java et PostgreSQL.

```sh
docker compose version
docker compose config --quiet
docker compose up --build -d
docker compose ps -a
```

Les services `frontend`, `identity-service`, `banking-service`, `identity-db` et `banking-db` doivent être démarrés. Les tâches `keys`, `identity-migrate` et `banking-migrate` s’arrêtent normalement avec le code `0` après la génération des clés RSA et l’application des migrations.

Ouvrir [l’espace client EBank](http://localhost). Créer un profil depuis **Créer un compte**, puis se connecter. Le tableau de bord affiche le compte courant et son solde de bienvenue. Ouvrir un compte épargne depuis **Mes comptes**, puis envoyer un virement avec un libellé depuis le tableau de bord. Le virement apparaîtra dans l’historique.

Les utilisateurs locaux `salma` et `amine` ont le mot de passe de démonstration `EBank-Demo-2026`. Avec `salma`, on peut envoyer un virement de `EB-100001` vers `EB-200001`, puis se connecter avec `amine` pour vérifier le crédit.

Pour personnaliser les paramètres, copier `.env.example` vers `.env` avant le premier démarrage avec `Copy-Item .env.example .env` sous PowerShell ou `cp .env.example .env` sous Bash. Si le port 80 est occupé, renseigner `EBANK_PORT=8080` dans `.env` et ouvrir [la démo sur le port 8080](http://localhost:8080).

```sh
docker compose logs --tail 100 frontend identity-service banking-service
docker compose down
```

`docker compose down` arrête la pile et conserve ses données.

Pour activer HTTPS sur le port 443, placer `fullchain.pem` et `privkey.pem` pour votre nom d’hôte dans le répertoire `tls/` ou définir `EBANK_TLS_DIR`. Le certificat doit être approuvé par votre navigateur. Démarrer avec `docker compose -f docker-compose.yml -f docker-compose.tls.yml up --build -d`.

Si vous utilisez l’ancienne version à base PostgreSQL partagée, exportez `identity` et `banking` du conteneur précédent avec `pg_dump --no-owner --no-privileges` avant d’arrêter l’ancienne pile. Pour restaurer ces exports dans les nouveaux volumes vierges, démarrez d’abord `docker compose up -d identity-db banking-db`, importez chaque export avec `psql` en tant que rôle applicatif de la base correspondante, puis démarrez la pile complète pour appliquer les nouvelles migrations. Le volume partagé précédent reste disponible pour les exports.

### Tester avec Docker Compose

Pour vérifier rapidement la pile en cours d’exécution sur le port 80, lancer `node scripts/smoke.mjs --health-only`. Le script attend que Nginx et les deux API répondent, puis vérifie qu’une requête sans jeton reçoit un code `401`. Pour un autre port, renseigner `EBANK_URL` dans l’environnement du terminal.

Le test complet crée des utilisateurs, ouvre des comptes et modifie les soldes de démonstration. Les commandes suivantes lancent une pile dédiée `ebank-smoke` sur le port 18097 avec ses propres volumes. Garder le même terminal pour que le script puisse aussi vérifier le rejet des jetons expirés ou de renouvellement dans le bon projet Compose.

**PowerShell**

```powershell
$env:COMPOSE_PROJECT_NAME = 'ebank-smoke'
$env:EBANK_BIND = '127.0.0.1'
$env:EBANK_PORT = '18097'
$env:EBANK_URL = 'http://127.0.0.1:18097'
$env:DEMO_PASSWORD = 'EBank-Demo-2026'
docker compose up --build -d
node scripts/smoke.mjs --compose-tokens
```

**Bash**

```sh
export COMPOSE_PROJECT_NAME=ebank-smoke
export EBANK_BIND=127.0.0.1
export EBANK_PORT=18097
export EBANK_URL=http://127.0.0.1:18097
export DEMO_PASSWORD=EBank-Demo-2026
docker compose up --build -d
node scripts/smoke.mjs --compose-tokens
```

Le script couvre l’inscription, la validation en français, la connexion, l’ouverture d’un compte, le contrôle des accès, l’historique et l’idempotence des virements concurrents. En cas d’échec, consulter `docker compose -p ebank-smoke logs --tail 100`. Pour supprimer la pile de test et ses données, exécuter `docker compose -p ebank-smoke down --volumes`, puis fermer le terminal de test.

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
| Frontend | Connexion, inscription, tableau de bord, historique et virement | React, TypeScript, Vite, Tailwind CSS, Nginx |
| Service Identité | Inscription, connexion, profil, renouvellement et clés publiques | Python, Django, Django REST Framework, Simple JWT |
| Service Comptes et Virements | Comptes bancaires, contrôle des accès, soldes et registre des opérations | Java, Spring Boot, Spring Security, Spring Data JPA, Maven |
| Données | Deux conteneurs PostgreSQL en local et deux bases logiques sur le serveur managé Azure | PostgreSQL, migrations Django pour `identity`, Flyway pour `banking` |

Chaque microservice dispose de sa propre image Docker, de ses propres migrations et d’un rôle PostgreSQL limité à sa base. Nginx sert le frontend et route les appels `/api` sur le même domaine.

Django utilise son système d’authentification pour gérer les utilisateurs et signe les jetons d’accès avec une clé privée RSA (`RS256`). React envoie le jeton d’accès dans l’en-tête `Authorization: Bearer`. Spring Security utilise la clé publique pour vérifier la signature et contrôle l’expiration, l’émetteur, l’audience et le type de jeton. Le service Comptes et Virements utilise l’identifiant porté par le jeton pour vérifier que l’utilisateur possède le compte à débiter. [Configuration de Simple JWT](https://django-rest-framework-simplejwt.readthedocs.io/en/stable/settings.html) · [Validation JWT dans Spring Security](https://docs.spring.io/spring-security/reference/servlet/oauth2/resource-server/jwt.html)

Le service Comptes et Virements enregistre le débit, le crédit et les écritures d’historique dans une seule transaction PostgreSQL. Il conserve les montants en centimes et verrouille les deux comptes dans un ordre stable pendant l’opération pour contrôler le solde lors de virements simultanés. Une clé d’idempotence associée à l’utilisateur évite de débiter deux fois si la même demande est rejouée.

### API REST

Les routes protégées utilisent l’en-tête `Authorization: Bearer <access_token>`. Le jeton d’accès contient un `sub` et un `user_id` qui correspondent à l’identifiant EBank, ainsi que l’adresse `email`. L’interface conserve le jeton en mémoire et revient à `/login` si une requête authentifiée reçoit un code `401`.

| Route | Contrat |
| --- | --- |
| `POST /api/auth/register` | `email`, `password` et `full_name`. Le formulaire permet aussi de choisir `username` et de fournir `confirm_password`. Retour `201` avec le profil. |
| `POST /api/auth/login` | `email` ou `username`, avec `password`. Retour `access_token` et `refresh_token`. |
| `POST /api/auth/refresh` | `refresh_token`. Retour d’un nouvel `access_token`. |
| `GET /api/auth/me` | Profil de l’utilisateur authentifié. |
| `GET /api/auth/jwks` | Clé de vérification RSA publique au format JWKS. Spring Boot reçoit cette même clé via la configuration du déploiement. |
| `GET /api/accounts` | Comptes du client avec identifiant, numéro, type, devise et solde en centimes. Crée le compte de bienvenue lors du premier accès. |
| `POST /api/accounts` | `type` vaut `CHECKING` ou `SAVINGS`. Retour `201` avec le nouveau compte. |
| `GET /api/transfers` | Historique des débits et crédits de l’utilisateur. |
| `POST /api/transfers` | `fromAccountId`, `toAccountNumber`, `amount` en MAD et `description` facultative. Fournir un en-tête `Idempotency-Key` de type UUID pour rejouer la demande en sécurité. |

## Conteneurs et déploiement Azure

[Lien de la démonstration Azure existante](http://102.37.105.205:8080/).

| Environnement | Configuration proposée |
| --- | --- |
| Local | Nginx est le seul port publié sur l’hôte, par défaut HTTP 80. Un réseau applicatif interne relie Nginx aux deux services. Chaque PostgreSQL dispose de son propre réseau interne et volume. |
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
.
├── frontend/                              # React, Vite et Nginx
│   ├── src/
│   │   ├── main.tsx                       # Monte React
│   │   ├── App.tsx                        # Sélectionne la page selon la session
│   │   ├── pages/                         # LoginPage, RegisterPage, DashboardPage
│   │   ├── components/                    # Mise en page, formulaires, comptes, historique
│   │   ├── hooks/                         # Session, formulaires d’authentification, données bancaires
│   │   ├── services/                      # Client HTTP, API identité et API bancaire
│   │   ├── types.ts                       # Types partagés
│   │   ├── utils/                         # Formatage et lecture des montants
│   │   └── style.css
│   ├── nginx.conf                         # SPA et proxy inverse des API
│   ├── package.json
│   └── Dockerfile
├── identity-service/                      # Django, DRF et Simple JWT
│   ├── ebank/
│   │   ├── urls.py                        # Routes sous /api/auth
│   │   ├── views.py                       # Traitement HTTP
│   │   ├── serializers.py                 # Validation des données et sérialisation du profil
│   │   ├── services.py                    # Règles d’identité et logique JWT
│   │   ├── settings.py
│   │   ├── migrations/
│   │   └── management/commands/seed_demo.py
│   ├── manage.py
│   ├── requirements.txt
│   └── Dockerfile
├── banking-service/                       # Spring Boot et Maven
│   ├── src/main/
│   │   ├── java/ma/ebank/banking/
│   │   │   ├── BankingApplication.java
│   │   │   ├── controller/                # Routes comptes et virements, réponses d’erreur
│   │   │   ├── dto/                       # Requêtes et réponses de l’API
│   │   │   ├── service/                   # Ouverture de comptes et virements transactionnels
│   │   │   ├── entity/                    # Modèle des comptes bancaires
│   │   │   ├── repository/                # Accès PostgreSQL et verrouillage des comptes
│   │   │   ├── security/                  # Validation JWT
│   │   │   └── exception/                 # Exceptions métier
│   │   └── resources/
│   │       ├── application.yml
│   │       └── db/migration/              # Migrations Flyway
│   ├── pom.xml
│   └── Dockerfile
├── infra/                                 # Infrastructure Azure et initialisation PostgreSQL
├── scripts/smoke.mjs                      # Tests d’intégration via Nginx
├── .github/workflows/
├── docker-compose.yml
├── docker-compose.tls.yml
├── .env.example
└── README.md
```

## Scénario de démonstration

1. **Application locale** — Inscrire un utilisateur, vérifier le compte de bienvenue et ouvrir un compte épargne. Tester un virement réussi, un solde insuffisant, un accès interdit et le rejeu d’une demande.
2. **Docker** — Afficher les conteneurs, les deux bases séparées et les migrations. Redémarrer la pile et vérifier la conservation des comptes et des soldes.
3. **Azure et CI/CD** — Provisionner les ressources, configurer GitHub Actions et vérifier l’accès à l’URL publique après le premier déploiement.
4. **Soutenance** — Présenter l’architecture, effectuer un virement fictif, puis intégrer séparément un changement React, un changement Django et un changement Spring Boot. Pour chaque changement, montrer l’exécution GitHub Actions, la nouvelle révision Azure et le résultat sur l’application publique.

## Points à valider avec le professeur

- Est-ce que deux microservices suffisent pour le barème, et est-ce qu’un serveur PostgreSQL partagé avec deux bases séparées est accepté ?
- GitHub Actions et Azure Container Apps conviennent-ils, ou le cours impose-t-il Azure DevOps, AKS ou un autre service ?
- Quel abonnement et quel budget Azure sont disponibles pour la démonstration ?
- La livraison automatique depuis `main` répond-elle à l’exigence, avec une CI sur les branches de travail ?
