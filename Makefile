# ─── Configuration ───────────────────────────────────────────────────────────
PYTHON_VERSION   := 3.14
DOCKER_ENV_FILE  := .env.docker
DEPLOY_DIR       := deploy/config
PROD_ENV         := $(DEPLOY_DIR)/.env.prod
PROD_ENV_ENC     := $(DEPLOY_DIR)/.env.prod.enc
SOPS_FLAGS       := --input-type dotenv --output-type dotenv
VERSION          := $(shell git describe --tags --exact-match 2>/dev/null || git rev-parse --short HEAD)

.DEFAULT_GOAL := help

# ─── Development Environment ─────────────────────────────────────────────────
.PHONY: install run

install: ## Set up local dev environment
	uv python pin $(PYTHON_VERSION)
	uv sync --all-extras --no-install-project --locked
	uv run pre-commit install --install-hooks --hook-type pre-commit --hook-type commit-msg

run: ## Start Docker development environment
	docker compose --env-file $(DOCKER_ENV_FILE) up

# ─── Secrets Management ──────────────────────────────────────────────────────
.PHONY: edit_prod decrypt_prod

edit_prod: ## Edit encrypted prod env file in-place
	sops edit $(SOPS_FLAGS) $(PROD_ENV_ENC)

decrypt_prod: ## Decrypt prod env file to plaintext
	sops decrypt $(SOPS_FLAGS) $(PROD_ENV_ENC) > $(PROD_ENV)

# ─── Release ──────────────────────────────────────────────────────────────────
.PHONY: update_version

update_version: ## Stamp APP_VERSION into prod env file
	@if grep -q '^APP_VERSION=' $(PROD_ENV) 2>/dev/null; then \
		sed -i 's/^APP_VERSION=.*/APP_VERSION=$(VERSION)/' $(PROD_ENV); \
	else \
		echo 'APP_VERSION=$(VERSION)' >> $(PROD_ENV); \
	fi
	@echo "Set APP_VERSION=$(VERSION)"

# ─── Help ─────────────────────────────────────────────────────────────────────
.PHONY: help

help: ## Show this help message
	@grep -E '^[a-zA-Z_-]+:.*##' $(MAKEFILE_LIST) | \
		awk -F ':.*## ' '{printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2}'
