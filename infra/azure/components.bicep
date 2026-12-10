param location string = resourceGroup().location
param acrName string
param vaultName string
param postgresHost string
param postgresAdmin string = 'ebankadmin'
param imageTag string
@allowed(['jobs', 'services', 'frontend'])
param phase string

resource registry 'Microsoft.ContainerRegistry/registries@2023-07-01' existing = {
  name: acrName
}
resource vault 'Microsoft.KeyVault/vaults@2023-07-01' existing = {
  name: vaultName
}
resource environment 'Microsoft.App/managedEnvironments@2024-03-01' existing = {
  name: 'ebank-environment'
}
resource identity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' existing = {
  name: 'ebank-identity'
}
resource banking 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' existing = {
  name: 'ebank-banking'
}
resource bootstrap 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' existing = {
  name: 'ebank-bootstrap'
}
resource frontend 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' existing = {
  name: 'ebank-frontend'
}

var server = registry.properties.loginServer
var secretBase = '${vault.properties.vaultUri}secrets/'
var identitySecrets = ['identity-db-password', 'django-secret-key', 'jwt-private']
var identityEnv = [
  { name: 'PGHOST', value: postgresHost }
  { name: 'PGDATABASE', value: 'identity' }
  { name: 'PGUSER', value: 'ebank_identity' }
  { name: 'PGPASSWORD', secretRef: 'identity-db-password' }
  { name: 'PGSSLMODE', value: 'verify-full' }
  { name: 'PGSSLROOTCERT', value: '/etc/ssl/certs/ca-certificates.crt' }
  { name: 'DJANGO_SECRET_KEY', secretRef: 'django-secret-key' }
  { name: 'JWT_PRIVATE_KEY', secretRef: 'jwt-private' }
  { name: 'DJANGO_ALLOWED_HOSTS', value: 'ebank-identity,ebank-identity.internal.${environment.properties.defaultDomain}' }
]
var bankingEnv = [
  { name: 'BANKING_JDBC_URL', value: 'jdbc:postgresql://${postgresHost}:5432/banking?sslmode=verify-full&sslfactory=org.postgresql.ssl.DefaultJavaSSLFactory' }
  { name: 'PGUSER', value: 'ebank_banking' }
  { name: 'PGPASSWORD', secretRef: 'banking-db-password' }
  { name: 'JWT_PUBLIC_KEY_LOCATION', value: 'file:/keys/public.pem' }
]
var bootstrapEnv = [
  { name: 'PGHOST', value: postgresHost }
  { name: 'PGUSER', value: postgresAdmin }
  { name: 'PGPASSWORD', secretRef: 'postgres-admin-password' }
  { name: 'IDENTITY_DB_PASSWORD', secretRef: 'identity-db-password' }
  { name: 'BANKING_DB_PASSWORD', secretRef: 'banking-db-password' }
]
var frontendEnv = [
  { name: 'IDENTITY_ORIGIN', value: 'https://ebank-identity.internal.${environment.properties.defaultDomain}' }
  { name: 'BANKING_ORIGIN', value: 'https://ebank-banking.internal.${environment.properties.defaultDomain}' }
]
var jobs = [
  {
    name: 'ebank-db-init'
    identityId: bootstrap.id
    image: 'identity'
    command: ['python', 'bootstrap_db.py']
    secrets: ['postgres-admin-password', 'identity-db-password', 'banking-db-password']
  }
  {
    name: 'ebank-identity-migrate'
    identityId: identity.id
    image: 'identity'
    command: ['sh', '-ec', 'python manage.py migrate --noinput && python manage.py seed_demo']
    secrets: concat(identitySecrets, ['demo-password'])
  }
  {
    name: 'ebank-banking-migrate'
    identityId: banking.id
    image: 'banking'
    command: ['java', '-jar', '/app/banking.jar', '--migrate-only', '--spring.main.web-application-type=none', '--spring.flyway.enabled=true']
    secrets: ['banking-db-password']
  }
]
var apps = [
  {
    name: 'ebank-identity'
    identityId: identity.id
    image: 'identity'
    secrets: identitySecrets
    port: 8000
    path: '/api/auth/health'
    memory: '0.5Gi'
    cpu: '0.25'
    external: false
    mounts: []
    volumes: []
  }
  {
    name: 'ebank-banking'
    identityId: banking.id
    image: 'banking'
    secrets: ['banking-db-password', 'jwt-public']
    port: 8080
    path: '/actuator/health'
    memory: '1Gi'
    cpu: '0.5'
    external: false
    mounts: [{ volumeName: 'jwt-key', mountPath: '/keys' }]
    volumes: [
      {
        name: 'jwt-key'
        storageType: 'Secret'
        secrets: [{ secretRef: 'jwt-public', path: 'public.pem' }]
      }
    ]
  }
  {
    name: 'ebank-frontend'
    identityId: frontend.id
    image: 'frontend'
    secrets: []
    port: 8080
    path: '/'
    memory: '0.5Gi'
    cpu: '0.25'
    external: true
    mounts: []
    volumes: []
  }
]

resource migrationJobs 'Microsoft.App/jobs@2024-03-01' = [for job in jobs: if (phase == 'jobs') {
  name: job.name
  location: location
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: { '${job.identityId}': {} }
  }
  properties: {
    environmentId: environment.id
    workloadProfileName: 'Consumption'
    configuration: {
      triggerType: 'Manual'
      replicaTimeout: 600
      replicaRetryLimit: 0
      manualTriggerConfig: { parallelism: 1, replicaCompletionCount: 1 }
      registries: [{ server: server, identity: job.identityId }]
      secrets: map(job.secrets, secret => {
        name: secret
        identity: job.identityId
        keyVaultUrl: '${secretBase}${secret}'
      })
    }
    template: {
      containers: [
        {
          name: job.image
          image: '${server}/ebank/${job.image}:${imageTag}'
          command: job.command
          env: job.image == 'banking' ? bankingEnv : (job.name == 'ebank-db-init' ? bootstrapEnv : concat(identityEnv, [
            { name: 'DEMO_PASSWORD', secretRef: 'demo-password' }
          ]))
          resources: { cpu: json('0.5'), memory: '1Gi' }
        }
      ]
    }
  }
}]

resource containerApps 'Microsoft.App/containerApps@2024-03-01' = [for app in apps: if ((phase == 'frontend' && app.external) || (phase == 'services' && !app.external)) {
  name: app.name
  location: location
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: { '${app.identityId}': {} }
  }
  properties: {
    environmentId: environment.id
    workloadProfileName: 'Consumption'
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: app.external
        targetPort: app.port
        allowInsecure: false
        transport: 'http'
      }
      registries: [{ server: server, identity: app.identityId }]
      secrets: map(app.secrets, secret => {
        name: secret
        identity: app.identityId
        keyVaultUrl: '${secretBase}${secret}'
      })
    }
    template: {
      containers: [
        {
          name: app.image
          image: '${server}/ebank/${app.image}:${imageTag}'
          env: app.image == 'banking' ? bankingEnv : (app.image == 'identity' ? identityEnv : frontendEnv)
          volumeMounts: app.mounts
          resources: { cpu: json(app.cpu), memory: app.memory }
          probes: [
            {
              type: 'Readiness'
              httpGet: {
                path: app.path
                port: app.port
                httpHeaders: [{ name: 'Host', value: app.name }]
              }
              periodSeconds: 5
              timeoutSeconds: 3
              failureThreshold: 24
            }
          ]
        }
      ]
      volumes: app.volumes
      scale: { minReplicas: 1, maxReplicas: 2 }
    }
  }
}]
