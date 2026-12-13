.PHONY: help install up down restart status logs logs-strapi logs-go logs-nextjs

help: ## Show available commands
	@awk 'BEGIN {FS = ":.*##"} /^[a-zA-Z_-]+:.*?##/ {printf "  \033[36m%-14s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)

install: ## Install dependencies for all 3 apps (Node 18, Node 22, Go)
	@./scripts/dev.sh install

up: ## Start shipme-strapi (:1337), shipme-go (:1357), and shipme-nextjs (:3000)
	@./scripts/dev.sh up

down: ## Stop all 3 running services
	@./scripts/dev.sh down

restart: ## Restart all 3 services
	@./scripts/dev.sh restart

status: ## Show status and PIDs of all 3 services
	@./scripts/dev.sh status

logs: ## Tail logs for all 3 services
	@./scripts/dev.sh logs

logs-strapi: ## Tail shipme-strapi logs
	@./scripts/dev.sh logs shipme-strapi

logs-go: ## Tail shipme-go logs
	@./scripts/dev.sh logs shipme-go

logs-nextjs: ## Tail shipme-nextjs logs
	@./scripts/dev.sh logs shipme-nextjs
