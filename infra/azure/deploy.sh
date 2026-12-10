#!/usr/bin/env bash
set -euo pipefail

: "${AZURE_RESOURCE_GROUP:?}" "${AZURE_ACR_NAME:?}" "${AZURE_VAULT_NAME:?}" "${AZURE_POSTGRES_HOST:?}" "${IMAGE_TAG:?}"
export AZURE_CORE_ONLY_SHOW_ERRORS=True

deploy_phase() {
  az deployment group create --resource-group "$AZURE_RESOURCE_GROUP" --name "ebank-$1" \
    --template-file infra/azure/components.bicep \
    --parameters phase="$1" acrName="$AZURE_ACR_NAME" vaultName="$AZURE_VAULT_NAME" \
    postgresHost="$AZURE_POSTGRES_HOST" postgresAdmin="${AZURE_POSTGRES_ADMIN:-ebankadmin}" \
    imageTag="$IMAGE_TAG" --output none
}

run_job() {
  local job="$1" execution status
  execution=$(az containerapp job start --resource-group "$AZURE_RESOURCE_GROUP" --name "$job" --query name -o tsv)
  test -n "$execution"
  for ((attempt=0; attempt<66; attempt++)); do
    status=$(az containerapp job execution show --resource-group "$AZURE_RESOURCE_GROUP" \
      --name "$job" --job-execution-name "$execution" --query properties.status -o tsv) || status=''
    case "$status" in
      Succeeded) return 0 ;;
      Failed|Stopped|Cancelled) printf 'Job %s (%s) : %s\n' "$job" "$execution" "$status" >&2; return 1 ;;
    esac
    sleep 10
  done
  printf 'Délai dépassé pour %s (%s)\n' "$job" "$execution" >&2
  return 1
}

wait_app() {
  local app="$1" summary
  for ((attempt=0; attempt<48; attempt++)); do
    summary=$(az containerapp show -g "$AZURE_RESOURCE_GROUP" -n "$app" \
      --query 'properties.{latest:latestRevisionName,ready:latestReadyRevisionName}' -o json) || summary='{}'
    if jq -e '.latest != null and .latest != "" and .latest == .ready' <<< "$summary" >/dev/null; then return 0; fi
    sleep 5
  done
  printf 'La révision de %s ne devient pas prête.\n' "$app" >&2
  return 1
}

deploy_phase jobs
run_job ebank-db-init
run_job ebank-identity-migrate
run_job ebank-banking-migrate
deploy_phase services
wait_app ebank-identity
wait_app ebank-banking
deploy_phase frontend
wait_app ebank-frontend

fqdn=$(az containerapp show -g "$AZURE_RESOURCE_GROUP" -n ebank-frontend --query properties.configuration.ingress.fqdn -o tsv)
test -n "$fqdn"
EBANK_URL="https://$fqdn" node scripts/smoke.mjs --health-only
printf 'EBank : https://%s\n' "$fqdn"
if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
  printf 'EBank déployée sur [https://%s](https://%s).\n' "$fqdn" "$fqdn" >> "$GITHUB_STEP_SUMMARY"
fi
