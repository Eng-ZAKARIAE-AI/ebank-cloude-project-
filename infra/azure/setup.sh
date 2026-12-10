#!/usr/bin/env bash
set -euo pipefail
umask 077

group="${1:?Usage: bash infra/azure/setup.sh GROUPE REGION PROPRIETAIRE/DEPOT}"
region="${2:?Indiquez la région Azure.}"
repository="${3:?Indiquez le dépôt GitHub PROPRIETAIRE/DEPOT.}"
[[ "$repository" =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]]
export AZURE_CORE_ONLY_SHOW_ERRORS=True

operator=$(az ad signed-in-user show --query id -o tsv)
subscription=$(az account show --query id -o tsv)
tenant=$(az account show --query tenantId -o tsv)
az group create --name "$group" --location "$region" --output none

# Keep the generated material for retries of the same initial provisioning.
state=".azure/$subscription/$group"
if [[ ! -s "$state/postgres-admin-password" ]] &&
    az deployment group show --resource-group "$group" --name ebank-foundation --output none 2>/dev/null; then
  printf 'Récupérez le dossier .azure associé à ce groupe avant de reprendre la configuration.\n' >&2
  exit 1
fi
mkdir -p "$state"
for name in postgres-admin-password identity-db-password banking-db-password django-secret-key; do
  if [[ ! -s "$state/$name" ]]; then
    { printf 'Eb9!'; openssl rand -hex 24 | tr -d '\n'; } > "$state/$name"
  fi
done
if [[ ! -s "$state/demo-password" ]]; then
  read -rsp 'Mot de passe Azure pour salma et amine (12 à 128 caractères) : ' password
  printf '\n'
  [[ ${#password} -ge 12 && ${#password} -le 128 ]] || { printf 'Longueur de mot de passe invalide.\n' >&2; exit 1; }
  printf '%s' "$password" > "$state/demo-password"
  unset password
fi
if [[ ! -s "$state/jwt-private" ]]; then
  openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out "$state/jwt-private.tmp" 2>/dev/null
  mv "$state/jwt-private.tmp" "$state/jwt-private"
fi
openssl pkey -in "$state/jwt-private" -pubout -out "$state/jwt-public"
jq -n --rawfile password "$state/postgres-admin-password" \
  '{"$schema": "https://schema.management.azure.com/schemas/2019-04-01/deploymentParameters.json#",
    contentVersion: "1.0.0.0", parameters: {postgresPassword: {value: $password}}}' > "$state/foundation.parameters.json"

outputs=$(az deployment group create --resource-group "$group" --name ebank-foundation \
  --template-file infra/azure/foundation.bicep --parameters @"$state/foundation.parameters.json" \
  postgresSkuName="${AZURE_POSTGRES_SKU:-Standard_B1ms}" postgresSkuTier="${AZURE_POSTGRES_TIER:-Burstable}" \
  --query properties.outputs -o json)
acr=$(jq -er '.acrName.value' <<< "$outputs")
vault=$(jq -er '.vaultName.value' <<< "$outputs")
postgres=$(jq -er '.postgresHost.value' <<< "$outputs")
vault_scope=$(az keyvault show --resource-group "$group" --name "$vault" --query id -o tsv)
acr_scope=$(az acr show --resource-group "$group" --name "$acr" --query id -o tsv)
group_scope=$(az group show --name "$group" --query id -o tsv)

assign_role() {
  local assigned
  assigned=$(az role assignment list --scope "$4" \
    --query "[?principalId=='$1' && roleDefinitionName=='$3'].id | [0]" -o tsv)
  if [[ -n "$assigned" ]]; then return 0; fi
  az role assignment create --assignee-object-id "$1" --assignee-principal-type "$2" \
    --role "$3" --scope "$4" --output none
}
assign_role "$operator" User 'Key Vault Secrets Officer' "$vault_scope"
vault_ready=false
for ((attempt=0; attempt<30; attempt++)); do
  if az keyvault secret list --vault-name "$vault" --output none 2>/dev/null; then
    vault_ready=true
    break
  fi
  sleep 5
done
[[ "$vault_ready" == true ]] || { printf 'Accès Key Vault indisponible après attribution du rôle.\n' >&2; exit 1; }

for name in postgres-admin-password identity-db-password banking-db-password django-secret-key demo-password jwt-private jwt-public; do
  if [[ -z $(az keyvault secret list --vault-name "$vault" --query "[?name=='$name'].name | [0]" -o tsv) ]]; then
    az keyvault secret set --vault-name "$vault" --name "$name" --file "$state/$name" --output none
  fi
done

grant_secrets() {
  local identity_name="$1" principal secret
  shift
  principal=$(az identity show --resource-group "$group" --name "$identity_name" --query principalId -o tsv)
  for secret in "$@"; do
    assign_role "$principal" ServicePrincipal 'Key Vault Secrets User' "$vault_scope/secrets/$secret"
  done
}
grant_secrets ebank-bootstrap postgres-admin-password identity-db-password banking-db-password
grant_secrets ebank-identity identity-db-password django-secret-key jwt-private demo-password
grant_secrets ebank-banking banking-db-password jwt-public

publisher=$(az identity create --resource-group "$group" --name ebank-github -o json)
principal=$(jq -er '.principalId' <<< "$publisher")
client=$(jq -er '.clientId' <<< "$publisher")
assign_role "$principal" ServicePrincipal Contributor "$group_scope"
assign_role "$principal" ServicePrincipal AcrPush "$acr_scope"
az identity federated-credential create --name github-azure-demo --identity-name ebank-github \
  --resource-group "$group" --issuer https://token.actions.githubusercontent.com \
  --subject "repo:$repository:environment:azure-demo" --audiences api://AzureADTokenExchange --output none

printf '\nSecrets GitHub (environnement azure-demo)\n'
printf 'AZURE_CLIENT_ID=%s\nAZURE_TENANT_ID=%s\nAZURE_SUBSCRIPTION_ID=%s\n' "$client" "$tenant" "$subscription"
printf '\nVariables GitHub (environnement azure-demo)\n'
printf 'AZURE_RESOURCE_GROUP=%s\nAZURE_ACR_NAME=%s\nAZURE_VAULT_NAME=%s\nAZURE_POSTGRES_HOST=%s\n' \
  "$group" "$acr" "$vault" "$postgres"
