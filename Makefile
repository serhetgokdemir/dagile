SHELL := /bin/bash

ROOT_DIR := $(dir $(abspath $(lastword $(MAKEFILE_LIST))))
BACKEND_PROJECT := $(ROOT_DIR)src/backend/Dagile.Api/Dagile.Api.csproj
FRONTEND_DIR := $(ROOT_DIR)src/frontend
COMPOSE_FILE := $(ROOT_DIR)docker-compose.yml

.PHONY: setup postgres-up postgres-down restore build backend-build frontend-install frontend-build clean

setup: postgres-up restore frontend-install build

postgres-up:
	docker compose -f $(COMPOSE_FILE) up -d postgres

postgres-down:
	docker compose -f $(COMPOSE_FILE) down

restore:
	dotnet restore $(BACKEND_PROJECT)

build:
	$(MAKE) backend-build frontend-build

backend-build:
	dotnet build $(BACKEND_PROJECT)

frontend-install:
	cd $(FRONTEND_DIR) && npm install

frontend-build:
	cd $(FRONTEND_DIR) && npm run build

clean:
	dotnet clean $(BACKEND_PROJECT)
	cd $(FRONTEND_DIR) && rm -rf node_modules dist