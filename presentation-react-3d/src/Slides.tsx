import { lazy, Suspense, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Boxes,
  Box,
  Braces,
  CircleDollarSign,
  Cloud,
  Container,
  Database,
  Fingerprint,
  Globe2,
  GraduationCap,
  KeyRound,
  Landmark,
  Laptop,
  Layers3,
  ListChecks,
  LockKeyhole,
  Mail,
  Network,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Timer,
  Target,
  UserRoundCheck,
  UsersRound,
  Wallet,
  Waypoints,
  type LucideIcon,
} from 'lucide-react'
import { defense, number } from './config'
import type { Graph } from './Scene'

const Scene = lazy(() => import('./Scene'))
type Item = [LucideIcon, string, ReactNode]
type Props = { index: number; checks: string[]; setChecks: (checks: string[]) => void; restart: () => void }

function Intro({ label, title }: { label: string; title: string }) {
  return (
    <div className="intro">
      <div className="eyebrow">{label}</div>
      <h1>{title}</h1>
    </div>
  )
}
function Link({ url, children }: { url: string; children: ReactNode }) {
  return (
    <a className="external" href={url} target="_blank" rel="noreferrer">
      {children}
      <ArrowUpRight />
    </a>
  )
}
function reveal(i: number) {
  return {
    initial: { opacity: 0, y: 18 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.35, delay: i * 0.075 },
  }
}
function Cards({ items, children }: { items: Item[]; children?: ReactNode }) {
  return (
    <div className={'cards count-' + items.length}>
      {items.map(([Icon, title, body], i) => (
        <motion.article className="panel" key={title} {...reveal(i)}>
          <div className="tile">
            <Icon />
          </div>
          <div>
            <h2>{title}</h2>
            <div className="body">{body}</div>
          </div>
        </motion.article>
      ))}
      {children}
    </div>
  )
}

function Illustration({ closing = false }) {
  const fallback = <img className="backup" src="/nuage.svg" alt="" />
  return (
    <div className="illustration" aria-hidden="true">
      <div className="grid-plane" />
      {Array.from({ length: 72 }, (_, i) => (
        <i
          key={i}
          className="spark"
          style={{
            left: ((i * 67.14) % 100) + '%',
            top: ((i * i * 9.17) % 94) + 3 + '%',
            animationDelay: -i * 0.31 + 's',
          }}
        />
      ))}
      <Suspense fallback={fallback}>
        <Scene closing={closing} fallback={fallback} />
      </Suspense>
    </div>
  )
}

function Cover() {
  return (
    <>
      <div className="hero-copy">
        <div className="eyebrow">Soutenance de projet</div>
        <div className="mobile-date">{defense.date}</div>
        <h1>
          <span>EBank</span>
          <span className="sr-only"> : </span>Application bancaire
          <br />
          microservices sur <em>Azure</em>
        </h1>
        <div className="credits flex">
          <div>
            <UsersRound />
            <div>
              <small>Présenté par</small>
              {defense.team}
            </div>
          </div>
          <div>
            <GraduationCap />
            <div>
              <small>Encadré par</small>
              {defense.supervisor}
            </div>
          </div>
        </div>
        <Link url={defense.demo}>
          <Globe2 />
          Démo en ligne
        </Link>
      </div>
      <Illustration />
    </>
  )
}

const architecture: Graph = {
  nodes: [
    [12, 44],
    [48, 16],
    [48, 72],
    [86, 16],
    [86, 72],
  ],
  edges: [
    [0, 1],
    [0, 2],
    [1, 3],
    [2, 4],
  ],
}
const archItems: Item[] = [
  [
    Laptop,
    'Interface web',
    <>
      React, TypeScript et Vite. Nginx sert les fichiers et redirige les appels <code>/api</code> vers les
      deux services sur le même domaine.
    </>,
  ],
  [
    Fingerprint,
    'Identité',
    <>
      Python et Django REST Framework gèrent la connexion. Simple JWT émet le jeton d’accès via{' '}
      <code>/api/auth/login</code>.
    </>,
  ],
  [
    Landmark,
    'Comptes et virements',
    <>
      Java et Spring Boot exposent <code>/api/accounts</code> et <code>/api/transfers</code>. Le service
      vérifie les droits et enregistre les opérations.
    </>,
  ],
  [
    Database,
    'identity',
    <>
      Les migrations Django créent les tables des utilisateurs. Le rôle <code>ebank_identity</code> ne peut se
      connecter qu’à sa base applicative.
    </>,
  ],
  [
    Database,
    'banking',
    <>
      Flyway versionne le schéma des comptes, virements et écritures. Le rôle <code>ebank_banking</code> est
      dédié à cette base.
    </>,
  ],
]
const topology: Graph = {
  nodes: [
    [12, 44],
    [48, 44],
    [86, 44],
    [48, 12],
    [21, 76],
    [77, 76],
  ],
  edges: [
    [0, 1],
    [1, 2],
    [3, 0],
    [3, 1],
    [4, 1],
    [1, 5],
    [0, 5],
  ],
}
const azureItems: Item[] = [
  [
    Globe2,
    'Interface web',
    <>
      Parmi les trois Azure Container Apps, seule <code>ebank-frontend</code> accepte les requêtes HTTPS
      publiques. Nginx relaie les appels aux API.
    </>,
  ],
  [
    Boxes,
    'Deux API internes',
    <>
      Les applications <code>ebank-identity</code> et <code>ebank-banking</code> ne sont accessibles que
      depuis l’environnement Container Apps.
    </>,
  ],
  [
    Database,
    'PostgreSQL',
    <>
      Azure Database for PostgreSQL Flexible Server est isolé dans un sous-réseau du VNet. Une zone DNS privée
      permet de le joindre par son nom.
    </>,
  ],
  [
    Container,
    'Registre ACR',
    <>
      Azure Container Registry stocke les trois images testées. Chaque application les récupère grâce à son
      identité managée.
    </>,
  ],
  [
    KeyRound,
    'Key Vault',
    <>
      Les identités managées donnent accès aux clés RSA et aux mots de passe dans Azure Key Vault. Les modèles
      Bicep référencent les secrets sans les exposer en clair.
    </>,
  ],
  [
    Activity,
    'Log Analytics',
    <>
      L’environnement Container Apps centralise les journaux des applications et des tâches dans un espace Log
      Analytics.
    </>,
  ],
]

function Diagram({ azure = false }) {
  const graph = azure ? topology : architecture
  const items = azure ? azureItems : archItems
  const [active, setActive] = useState(0)
  const [hover, setHover] = useState<number | null>(null)
  const selected = hover ?? active
  const [Symbol, name, description] = items[selected]
  const fallback = (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="network-backup">
      {graph.edges.map(([a, b]) => (
        <line
          key={a + '-' + b}
          x1={graph.nodes[a][0]}
          x2={graph.nodes[b][0]}
          y1={graph.nodes[a][1]}
          y2={graph.nodes[b][1]}
        />
      ))}
      {graph.nodes.map(([x, y], i) => (
        <rect
          key={x + '-' + y}
          x={x - 5.5}
          y={y - 8.5}
          width="11"
          height="17"
          rx="2"
          fill={i === selected ? '#68BA7F' : '#2E6F40'}
        />
      ))}
    </svg>
  )
  return (
    <>
      <Intro
        label={azure ? 'Infrastructure décrite avec Bicep' : 'Conception du système'}
        title={azure ? 'Topologie Azure' : 'Architecture microservices'}
      />
      <div className="diagram">
        <div className="network">
          <Suspense fallback={fallback}>
            <Scene graph={graph} selected={selected} fallback={fallback} />
          </Suspense>
          {graph.nodes.map(([x, y], i) => {
            const [Icon, label] = items[i]
            return (
              <button
                key={label}
                className="node"
                style={{ left: x + '%', top: y + '%' }}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') setHover(i)
                }}
                onPointerLeave={() => setHover(null)}
                onClick={() => {
                  setActive(i)
                  setHover(null)
                }}
                aria-pressed={i === active}
              >
                <Icon />
                <span>{label}</span>
              </button>
            )
          })}
        </div>
        <div className="panel details">
          <motion.div key={selected} {...reveal(0)} aria-live="polite">
            <div className="tile">
              <Symbol />
            </div>
            <h2>{name}</h2>
            <p>{description}</p>
          </motion.div>
          <button className="next-node" onClick={() => setActive((active + 1) % items.length)}>
            Composant suivant <ArrowRight />
          </button>
        </div>
      </div>
      <p className="caption">
        {azure
          ? '3 Azure Container Apps · 1 point d’entrée HTTPS public · 2 API internes'
          : '1 serveur PostgreSQL · 2 bases logiques isolées · 1 rôle dédié par service'}
      </p>
    </>
  )
}

const pipeline: Item[] = [
  [
    Boxes,
    'Validation',
    <>
      À chaque envoi de code ou demande de fusion, GitHub Actions compile Bicep, React et Spring Boot,
      construit les trois images Docker puis teste les API et les virements avec Compose.
    </>,
  ],
  [
    KeyRound,
    'Connexion',
    <>
      Après validation de <code>main</code>, GitHub Actions s’authentifie sur Azure via OpenID Connect (OIDC).
      L’identité fédérée évite de stocker une clé statique de déploiement.
    </>,
  ],
  [
    Container,
    'Publication',
    <>
      GitHub Actions publie les trois images testées dans Azure Container Registry. Leur étiquette contient le
      SHA du commit, l’identifiant de l’exécution et le numéro de tentative.
    </>,
  ],
  [
    Database,
    'Migrations',
    <>
      Les tâches Azure Container Apps Jobs initialisent les bases, puis exécutent les migrations Django et
      Flyway. Un échec arrête le déploiement avant le changement de révision.
    </>,
  ],
  [
    Cloud,
    'Déploiement',
    <>
      Les sondes vérifient les deux API avant le déploiement de l’interface. Un test final sur l’URL publique
      contrôle la page et les deux points de santé via Nginx.
    </>,
  ],
]
const commands = [
  'node scripts/smoke.mjs --compose-tokens',
  'azure/login@v2',
  'ebank/identity · ebank/banking · ebank/frontend',
  'python manage.py migrate --noinput  ·  Flyway',
  'node scripts/smoke.mjs --health-only',
]

function Pipeline() {
  const [step, setStep] = useState(0)
  return (
    <>
      <Intro label="Livraison continue" title="Pipeline CI/CD avec GitHub Actions" />
      <div className="pipeline">
        {pipeline.map(([Icon, label], i) => (
          <button
            key={label}
            aria-pressed={step === i}
            className={step >= i ? 'lit' : ''}
            onClick={() => setStep(i)}
          >
            <span className="tile">
              <Icon />
            </span>
            {label}
          </button>
        ))}
      </div>
      <div className="panel stage">
        <div className="flex justify-between items-center gap-3">
          <h2>{step === 0 ? 'Branches de travail et demandes de fusion' : 'Après validation de main'}</h2>
          <button
            onClick={() => setStep((step + 1) % pipeline.length)}
            aria-label={step === 4 ? 'Revoir les étapes' : 'Étape suivante'}
          >
            {number(step + 1)} / 05 {step === 4 ? <RotateCcw /> : <ArrowRight />}
          </button>
        </div>
        <motion.div key={step} {...reveal(0)} aria-live="polite">
          <p>{pipeline[step][2]}</p>
          <code>{commands[step]}</code>
        </motion.div>
      </div>
    </>
  )
}

const comparison = [
  ['Démarrage', <code>docker compose up --build -d</code>, 'Bicep et GitHub Actions'],
  ['Exécution', '3 conteneurs applicatifs', '3 Azure Container Apps'],
  ['Accès', 'Nginx sur localhost:8080', 'HTTPS public et deux API internes'],
  ['Données', 'PostgreSQL 16 et volume persistant', 'Flexible Server dans un réseau privé'],
  ['Clés et secrets', 'Clés RSA générées au démarrage', 'Key Vault et identités managées'],
  ['Migrations', 'Services Compose avant les API', 'Container Apps Jobs avant basculement'],
  ['Journaux', <code>docker compose logs</code>, 'Log Analytics'],
]

const demoSteps = [
  [
    'Se connecter avec salma et relever le solde de EB-100001.',
    'Dépasser le solde disponible et vérifier le refus.',
    'Virer un petit montant en MAD vers EB-200001 et noter la référence.',
    'Se reconnecter avec amine et retrouver le crédit dans l’historique.',
  ],
  [
    'Montrer une exécution réussie ou pousser une modification visible sur main.',
    'Vérifier les tests, la publication et les migrations dans GitHub Actions.',
    'Repérer la nouvelle révision active dans Azure Container Apps.',
    'Actualiser l’URL publique et montrer le changement.',
  ],
]
function Demo({ checks, setChecks }: Pick<Props, 'checks' | 'setChecks'>) {
  return (
    <>
      <div className="flex justify-between items-center">
        <Intro label="Parcours guidé" title="Démonstration en direct" />
        <span className="time flex gap-2 items-center">
          <Timer />5 min
        </span>
      </div>
      <div className="demo">
        {demoSteps.map((group, i) => (
          <motion.div key={i} className="panel" {...reveal(i)}>
            <h2>{i ? 'Livraison CI/CD' : 'Virement sur Azure'}</h2>
            {group.map((step) => (
              <label key={step}>
                <input
                  type="checkbox"
                  checked={checks.includes(step)}
                  onChange={(e) =>
                    setChecks(e.target.checked ? [...checks, step] : checks.filter((s) => s !== step))
                  }
                />
                <span>{step}</span>
              </label>
            ))}
            <Link url={i ? defense.actions : defense.demo}>{i ? 'GitHub Actions' : 'Ouvrir EBank'}</Link>
          </motion.div>
        ))}
      </div>
      <div className="check-summary flex items-center justify-between">
        <span>{checks.length} / 8 étapes terminées</span>
        <button onClick={() => setChecks([])}>
          <RotateCcw />
          Réinitialiser
        </button>
      </div>
    </>
  )
}

export function Slide(props: Props) {
  switch (props.index) {
    case 0:
      return <Cover />
    case 1:
      return (
        <>
          <Intro label="Première version" title="Objectifs et périmètre" />
          <Cards
            items={[
              [
                Target,
                'Objectif pédagogique',
                <>
                  Découpler les services, les conteneuriser avec <b>Docker</b> et automatiser leur livraison
                  sur <b>Azure</b> grâce au pipeline CI/CD.
                </>,
              ],
              [
                Wallet,
                'Fonctions de la V1',
                <>
                  Avec <b>salma</b> ou <b>amine</b>, consulter soldes et historiques puis effectuer un
                  virement en <b>MAD</b> entre comptes fictifs.
                </>,
              ],
              [
                Layers3,
                'Hors périmètre',
                <>
                  Les paiements par carte, les virements interbancaires et l’ouverture de compte restent hors
                  de cette première version.
                </>,
              ],
            ]}
          />
          <p className="caption">
            <ShieldCheck />
            Refus en cas de montant invalide, de solde insuffisant ou de débit du compte d’un tiers.
          </p>
        </>
      )
    case 2:
      return <Diagram />
    case 3:
      return (
        <>
          <Intro title="Authentification entre services" label="Sécurité · JWT RS256" />
          <div className="flow">
            <div className="jwt-path" aria-hidden="true">
              <span />
              <span />
            </div>
            <Cards
              items={[
                [
                  KeyRound,
                  'Django signe',
                  <>
                    Après connexion, <b>Simple JWT</b> signe un jeton d’accès avec la clé privée RSA du
                    service Identité.
                  </>,
                ],
                [
                  ShieldCheck,
                  'Spring vérifie',
                  <>
                    Avec la clé publique RSA, <b>Spring Security</b> valide la signature, l’expiration,
                    l’émetteur, l’audience et le type du jeton.
                  </>,
                ],
                [
                  UserRoundCheck,
                  'La banque autorise',
                  <>
                    Le champ <code>sub</code> identifie l’utilisateur. Le service vérifie qu’il possède le
                    compte à débiter avant le virement.
                  </>,
                ],
              ]}
            />
          </div>
          <p className="caption">
            <Fingerprint />
            Le navigateur transmet le jeton à chaque requête. Spring le vérifie localement, sans rappeler
            Django.
          </p>
        </>
      )
    case 4:
      return (
        <>
          <Intro title="Fiabilité des virements" label="Intégrité des données" />
          <Cards
            items={[
              [
                CircleDollarSign,
                'Montants en centimes',
                <>
                  Pour <b>125,10 MAD</b>, le service stocke <b>12 510</b> centimes en entier et évite les
                  erreurs de virgule flottante.
                </>,
              ],
              [
                ListChecks,
                'Transaction unique',
                <>
                  PostgreSQL valide ensemble le débit, le crédit et les deux écritures d’historique. En cas
                  d’échec, il annule tout.
                </>,
              ],
              [
                LockKeyhole,
                'Verrouillage ordonné',
                <>
                  Le service verrouille les comptes dans un ordre stable avant de contrôler le solde. Il évite
                  les interblocages et la double dépense.
                </>,
              ],
              [
                RefreshCw,
                'Clé d’idempotence',
                <>
                  Si le même utilisateur rejoue la même demande avec sa clé, il reçoit la référence initiale
                  sans nouveau débit.
                </>,
              ],
            ]}
          >
            <div className="lock">
              <LockKeyhole />
            </div>
          </Cards>
        </>
      )
    case 5:
      return <Diagram azure />
    case 6:
      return (
        <>
          <Intro title="Du local à Azure" label="Comparaison des environnements" />
          <div className="panel table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Composant</th>
                  <th>
                    <Box />
                    Docker Compose
                  </th>
                  <th>
                    <Cloud />
                    Azure et Bicep
                  </th>
                </tr>
              </thead>
              <tbody>
                {comparison.map(([name, local, azure], i) => (
                  <motion.tr key={i} {...reveal(i)}>
                    <th>{name}</th>
                    <td>{local}</td>
                    <td>{azure}</td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )
    case 7:
      return <Pipeline />
    case 8:
      return <Demo {...props} />
    case 9:
      return (
        <>
          <Intro label="Défis rencontrés" title="Retour d’expérience" />
          <Cards
            items={[
              [
                Network,
                'Accès privé',
                <>
                  Les API et les tâches doivent joindre PostgreSQL. Le <b>VNet</b> relie les sous-réseaux et
                  la zone DNS privée résout le nom du serveur.
                </>,
              ],
              [
                Waypoints,
                'Migrations à chaud',
                <>
                  Les anciennes révisions restent actives pendant la mise à jour. Le nouveau schéma doit donc
                  rester <b>compatible</b> avec leur code.
                </>,
              ],
              [
                Braces,
                'Choix du SKU',
                <>
                  La taille disponible varie selon la région. En France Central,{' '}
                  <code>Standard_D2ads_v5</code> est une option si <code>Standard_B1ms</code> est refusé.
                </>,
              ],
            ]}
          />
          <p className="caption">
            <BadgeCheck />
            Bicep permet de paramétrer la taille et la gamme du serveur sans réécrire l’infrastructure.
          </p>
        </>
      )
    default:
      return (
        <>
          <div className="hero-copy closing">
            <div className="eyebrow">Perspectives · V2</div>
            <h1>
              Merci pour votre attention <span>— Questions ?</span>
            </h1>
            <p>
              <Mail />
              Notifications asynchrones via Azure Service Bus ou RabbitMQ.
            </p>
            <p>
              <Activity />
              Rotation automatique des clés RSA, alertes et tableaux de bord Grafana ou Azure Monitor.
            </p>
            <p>
              <UserRoundCheck />
              Ouverture de compte et authentification multifacteur (MFA).
            </p>
            <button className="external" onClick={props.restart}>
              <RotateCcw />
              Recommencer
            </button>
          </div>
          <Illustration closing />
        </>
      )
  }
}
