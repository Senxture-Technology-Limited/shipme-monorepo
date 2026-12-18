# Shipme Monorepo

Monorepo consolidating the Shipme applications:

- `apps/shipme-strapi` — Strapi v4 CMS & core API (Node 18, Yarn, port `1337`)
- `apps/shipme-go` — Go invoice & backend service (Go 1.19, port `1357`)
- `apps/shipme-nextjs` — Next.js 12 admin/customer web app (Node 22, Yarn, port `3000`)

Each application remains self-contained with its own `Dockerfile`, `makefile`, and lockfile (`yarn.lock` / `go.mod`) so existing build and deployment pipelines continue to work unchanged.

## Quick Start

### Start / Stop All Services

Configure `.env` in `apps/shipme-strapi/.env` and `apps/shipme-go/.env` (see each app's `.env.example`), then run from the repo root:

```bash
make install   # Install dependencies for all 3 apps (uses nvm Node 18 & 22 + Go)
make up        # Start shipme-strapi (:1337), shipme-go (:1357), shipme-nextjs (:3000)
make status    # Check running status & PIDs
make logs      # Tail logs for all services (or make logs-strapi / logs-go / logs-nextjs)
make down      # Stop all 3 services
```

### `apps/shipme-strapi` (Node 18)

```bash
cd apps/shipme-strapi
yarn install
yarn develop
```

### `apps/shipme-go` (Go 1.19)

```bash
cd apps/shipme-go
make run
```

### `apps/shipme-nextjs` (Node 22)

```bash
cd apps/shipme-nextjs
yarn install
yarn dev
```

## Production Deployment

- **Frontend (`apps/shipme-nextjs`)**: Deployed on Vercel (`SHIPME_NEXTJS_ENV=production`).
- **Backend (`apps/shipme-strapi`, `apps/shipme-go`)**: Deployed automatically on push to `main` via [`.github/workflows/deploy-do.yml`](.github/workflows/deploy-do.yml) to DigitalOcean Singapore (`sgp1`, `159.223.54.183`) with Nginx + Let's Encrypt SSL + Grafana Alloy log shipping to Grafana Cloud (`brownmistletoe1318.grafana.net`).
- See [deploy/do/README.md](deploy/do/README.md) for architecture, environment files, logging, and version verification endpoints.
