# Production Deployment (`main` → DigitalOcean `sgp1`)

Production backend services run on a single DigitalOcean Droplet (`shipme-prod-sg`, Singapore `sgp1`, `s-2vcpu-2gb`, `159.223.54.183`) with Docker Compose.

## Architecture

- **Frontend (`apps/shipme-nextjs`)**: Vercel (`SHIPME_NEXTJS_ENV=production`)
- **Backend (`apps/shipme-strapi` + `apps/shipme-go`)**: DigitalOcean Droplet `/opt/shipme/deploy/do/`
  - `shipme-strapi` (`:1337`) — Strapi v4 CMS, API & cron jobs
  - `shipme-go` (`:1357`) — Go backend service
  - `nginx` (`:80`, `:443`) — Reverse proxy for `api.shipmehk.com` and `core.shipmehk.com`
  - `alloy` (`grafana/alloy:latest`) — Docker log collector shipping container logs to Grafana Cloud
- **Database**: Supabase Postgres (`vzkyeaztcqewcygigeyq`, Session Pooler `port 5432`)
- **DNS & SSL**: GoDaddy DNS A records (`api.shipmehk.com`, `core.shipmehk.com` → `159.223.54.183`) + Let's Encrypt Certbot (`--webroot /var/www/certbot`, auto-renews and reloads `shipme-nginx`)
- **Logging**: Grafana Cloud (`brownmistletoe1318.grafana.net`) via OTLP Gateway (`https://otlp-gateway-prod-ap-southeast-1.grafana.net/otlp`)
  - Query in Grafana **Explore** / **Drilldown → Logs** using `{container="shipme-strapi"}`, `{container="shipme-go"}`, or `{env="production"}`.

## CI/CD (`main` Branch Only)

Merging into `main` triggers [`.github/workflows/deploy-do.yml`](../../.github/workflows/deploy-do.yml):
1. Syncs `apps/shipme-strapi`, `apps/shipme-go`, and `deploy/do/` to `/opt/shipme/` on the Droplet (preserving `.env.*` and `nginx/certs`).
2. Injects `BUILD_COMMIT` and `BUILD_TIME` and runs `docker compose up -d --build`.

## Verification

- Strapi version: `GET https://api.shipmehk.com/api/v1/public/version`
- Go version: `GET https://core.shipmehk.com/version`
- Strapi health: `GET https://api.shipmehk.com/api/v1/public/ping` (`pong`)
- Go health: `GET https://core.shipmehk.com/`

## Initial Droplet Setup

1. Create `.env.strapi`, `.env.go`, and `.env.alloy` from the `*.example` files in `/opt/shipme/deploy/do/`.
2. Point `api.shipmehk.com` and `core.shipmehk.com` A records to the Droplet IP and issue SSL certs:
   ```bash
   certbot certonly --webroot -w /var/www/certbot -d api.shipmehk.com -d core.shipmehk.com
   ```
3. Start services:
   ```bash
   docker compose up -d --build
   ```
