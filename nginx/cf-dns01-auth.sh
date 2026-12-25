#!/usr/bin/env bash
set -euo pipefail
ZONE_ID="${CLOUDFLARE_ZONE_ID:?Set CLOUDFLARE_ZONE_ID}"
TOKEN_FILE="${CLOUDFLARE_API_TOKEN_FILE:-/root/.cloudflare_api_token}"
CF_TOK="$(tr -d '[:space:]' < "${TOKEN_FILE}")"
CREATE_DOMAIN="_acme-challenge.${CERTBOT_DOMAIN}"
REC_ID=$(curl -sS -X POST -H "Authorization: Bearer ${CF_TOK}" -H "Content-Type: application/json" \
  "https://api.cloudflare.com/client/v4/zones/${ZONE_ID}/dns_records" \
  --data "{\"type\":\"TXT\",\"name\":\"${CREATE_DOMAIN}\",\"content\":\"${CERTBOT_VALIDATION}\",\"ttl\":120}" \
  | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); if(!d.success){console.error(d.errors); process.exit(1);} console.log(d.result.id);')
echo "${REC_ID}" > "/tmp/certbot-cf-${CERTBOT_DOMAIN//\*/_}-${CERTBOT_VALIDATION:0:8}.id"
sleep 25
