SHELL := /bin/bash

ROOT_DIR := $(dir $(abspath $(lastword $(MAKEFILE_LIST))))
BACKEND_PROJECT := $(ROOT_DIR)src/backend/Dagile.Api/Dagile.Api.csproj
BACKEND_TEST_PROJECT := $(ROOT_DIR)tests/backend/Dagile.UnitTests/Dagile.UnitTests.csproj
FRONTEND_DIR := $(ROOT_DIR)src/frontend

.PHONY: setup restore build backend-build frontend-install frontend-build test backend-test frontend-test integration-test docker-up docker-standalone docker-down docker-logs clean
.PHONY: install install-local update refresh-launcher uninstall desktop-test

setup: restore frontend-install postgres-bootstrap build

restore:
	dotnet restore $(BACKEND_PROJECT)

build:
	$(MAKE) backend-build frontend-build

backend-build:
	dotnet build $(BACKEND_PROJECT)

frontend-install:
	cd $(FRONTEND_DIR) && npm ci --no-audit --no-fund

frontend-build:
	cd $(FRONTEND_DIR) && npm run build

test: backend-test frontend-test

backend-test:
	dotnet test $(BACKEND_TEST_PROJECT)

frontend-test:
	cd $(FRONTEND_DIR) && npm test

integration-test:
	dotnet test $(ROOT_DIR)tests/backend/Dagile.IntegrationTests

postgres-bootstrap:
	./scripts/bootstrap-postgres.sh

docker-up:
	docker compose up -d --build

docker-standalone:
	docker compose -f compose.yaml -f compose.standalone.yaml up -d --build

docker-down:
	docker compose -f compose.yaml -f compose.standalone.yaml down

docker-logs:
	docker compose logs -f

install:
	/bin/bash scripts/macos/desktop.sh install standalone

install-local:
	/bin/bash scripts/macos/desktop.sh install local

update refresh-launcher uninstall:
	/bin/bash scripts/macos/desktop.sh $@

desktop-test:
	/bin/bash tests/macos/desktop.sh

clean:
	dotnet clean $(BACKEND_PROJECT)
	cd $(FRONTEND_DIR) && rm -rf node_modules dist
