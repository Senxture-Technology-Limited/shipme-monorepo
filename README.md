# Shipme Monorepo

Monorepo consolidating the Shipme applications:

- `apps/shipme-strapi` — Strapi v4 CMS & core API (Node 18, Yarn, port `1337`)
- `apps/shipme-go` — Go invoice & backend service (Go 1.19, port `1357`)
- `apps/shipme-nextjs` — Next.js 12 admin/customer web app (Node 22, Yarn, port `3000`)

Each application remains self-contained with its own `Dockerfile`, `makefile`, and lockfile (`yarn.lock` / `go.mod`) so existing build and deployment pipelines continue to work unchanged.

## Quick Start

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
