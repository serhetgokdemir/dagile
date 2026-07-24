SHELL := /bin/bash

ROOT_DIR := $(dir $(abspath $(lastword $(MAKEFILE_LIST))))
BACKEND_PROJECT := $(ROOT_DIR)src/backend/Dagile.Api/Dagile.Api.csproj
FRONTEND_DIR := $(ROOT_DIR)src/frontend

.PHONY: setup restore build backend-build frontend-install frontend-build clean

setup: restore frontend-install postgres-bootstrap build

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

postgres-bootstrap:
	./scripts/bootstrap-postgres.sh

clean:
	dotnet clean $(BACKEND_PROJECT)
	cd $(FRONTEND_DIR) && rm -rf node_modules dist