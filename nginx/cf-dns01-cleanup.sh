#!/usr/bin/env bash
set -euo pipefail
ZONE_ID="${CLOUDFLARE_ZONE_ID:?Set CLOUDFLARE_ZONE_ID}"
TOKEN_FILE="${CLOUDFLARE_API_TOKEN_FILE:-/root/.cloudflare_api_token}"
CF_TOK="$(tr -d '[:space:]' < "${TOKEN_FILE}")"
STATE_FILE="/tmp/certbot-cf-${CERTBOT_DOMAIN//\*/_}-${CERTBOT_VALIDATION:0:8}.id"
if [ -f "${STATE_FILE}" ]; then
  REC_ID="$(cat "${STATE_FILE}")"
  curl -sS -X DELETE -H "Authorization: Bearer ${CF_TOK}" \
    "https://api.cloudflare.com/client/v4/zones/${ZONE_ID}/dns_records/${REC_ID}" >/dev/null || true
  rm -f "${STATE_FILE}"
fi
