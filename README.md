# ESSM Agentify Kit (NGINX Wildcard + Cloudflare Workers)

Apache-2.0 open-source starter kit extracted from **ESSM Agentify Studio** (`https://agentify.essm.cloud/`). Deploy single-site or multi-tenant wildcard **Open Agentic Websites** (MVP Profile 0.3) in under 5 minutes — with zero server-side LLM costs (strict BYO-key browser execution), automatic CORS on public agentic artifacts, strict CSP protecting visitor API keys, an SSRF-safe URL metadata inspector, and an in-browser Stage 1 conformance validator.

## What's Inside

- `nginx/` — Production NGINX SNI passthrough snippet, wildcard TLS `server` block (`agentify.conf`), systemd service unit, and Certbot Cloudflare DNS-01 auth/cleanup hook scripts.
- `worker/` — Cloudflare Workers equivalent router with CORS/CSP middleware, SSRF-safe `POST /api/inspect-url`, and KV-backed `POST /api/publish`.
- `validator/validator.js` — Zero-dependency ES module mirroring Stage 1 conformance checks (manifest, network JSON, `front_man`, tool references, secret scanning, placeholder blocking, bridge safety, inline script check).
- `templates/` — Clean starter templates for Companion URL mode and Interactive SME App mode (pair with verbatim `runtime/` from [`cognizant-ai-labs/agentic-web`](https://github.com/cognizant-ai-labs/agentic-web)).
- `scripts/verify-all.mjs` — One-command runner for `build_network.mjs --check`, `check_partner.mjs`, and `conformance/check_site.mjs`.

## 5-Minute Quickstart Option A: NGINX + Let's Encrypt Wildcard (Multi-Tenant)

1. Point DNS-only (`proxied: false`) `A` records to your server:
   - `agentify.yourdomain.com` -> `<SERVER_IP>`
   - `*.agentic.yourdomain.com` -> `<SERVER_IP>`
2. Issue one wildcard certificate via Cloudflare DNS-01 using `nginx/cf-dns01-auth.sh` and `nginx/cf-dns01-cleanup.sh`:
   ```bash
   export CLOUDFLARE_API_TOKEN_FILE=/root/.cloudflare_api_token
   export CLOUDFLARE_ZONE_ID=<YOUR_ZONE_ID>
   certbot certonly --manual --preferred-challenges dns \
     --manual-auth-hook ./nginx/cf-dns01-auth.sh \
     --manual-cleanup-hook ./nginx/cf-dns01-cleanup.sh \
     --cert-name agentify.yourdomain.com \
     -d agentify.yourdomain.com -d '*.agentic.yourdomain.com'
   ```
3. Install `nginx/agentify.conf` (and `nginx/sni-passthrough.conf` if using `ssl_preread`) and verify with `nginx -t && systemctl reload nginx`.
4. Copy `nginx/essm-agentify-studio.service` to `/etc/systemd/system/` and run `systemctl enable --now essm-agentify-studio.service`.

## 5-Minute Quickstart Option B: Cloudflare Workers

1. Configure `worker/wrangler.toml` with a KV namespace bound as `AGENTIC_BUNDLES`.
2. Deploy from `worker/`:
   ```bash
   npx wrangler deploy
   ```
3. Route requests on your custom domain or `*.workers.dev` subdomain; the Worker enforces CORS (`Access-Control-Allow-Origin: *`), strict CSP, SSRF protections, and secret/placeholder scanning automatically.

## Verifying Conformance

```bash
node scripts/verify-all.mjs https://agentify.yourdomain.com/ /path/to/agentic-web
```

## Live Reference Deployment

- Studio: <https://agentify.essm.cloud/>
- Diagnostic Lab Showcase: <https://lab.agentic.essm.cloud/>
- Pharmacy Showcase: <https://pharmacy.agentic.essm.cloud/>
- A2A Agent Card: <https://agentify.essm.cloud/.well-known/agent.json>
- NANDA Index (Active, Domain Verified — `urn:air:agentify.essm.cloud:agent:studio_guide`): <https://api.nandaindex.org/api/v1/resolve?locator=urn:air:agentify.essm.cloud:agent:studio_guide>
- Official Registry PR: <https://github.com/cognizant-ai-labs/agentic-web/pull/410>

## License

Apache-2.0. See [LICENSE](./LICENSE).
