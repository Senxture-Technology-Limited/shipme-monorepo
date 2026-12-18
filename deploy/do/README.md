# DigitalOcean Droplet Deployment (`sgp1`)

Runs `shipme-strapi` (`:1337`), `shipme-go` (`:1357`), `nginx` (`:80` / `:443`), and `grafana/alloy` (Docker logs -> Grafana Cloud Loki) on a single `s-2vcpu-2gb` Droplet in Singapore (`sgp1`).

## Setup on Droplet

1. Copy `.env.strapi.example` -> `.env.strapi`, `.env.go.example` -> `.env.go`, `.env.alloy.example` -> `.env.alloy` and fill in secrets.
2. Place Cloudflare Origin Certificate at `nginx/certs/origin.pem` and `nginx/certs/origin.key` (or use a self-signed cert if Cloudflare SSL is temporarily `Full`).
3. Start services:
   ```bash
   docker compose up -d --build
   ```
4. Point Cloudflare DNS A records (`api.shipmehk.com`, `core.shipmehk.com`) to the Droplet IP with **Proxied** enabled and SSL mode **Full (strict)**.
