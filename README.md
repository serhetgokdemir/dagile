# Dagile

Kurumsal ekipler için agile ajandası uygulaması.

## Yapı

- `src/backend/Dagile.Api`: ASP.NET Core API
- `src/backend/Dagile.Application`: use-case ve DTO katmanı
- `src/backend/Dagile.Domain`: domain modeli
- `src/backend/Dagile.Infrastructure`: PostgreSQL/EF Core persistence
- `src/frontend`: React + TypeScript istemcisi
- `database/postgres`: PostgreSQL init scriptleri
- `scripts/start.sh`: tek tık start scripti
- `Makefile`: kurulum ve build komutları

## Özellikler

- Aylık takvim görünümü (Pazartesi başlangıçlı)
- Gün kartları ve gün içi not listesi
- Not detay modalı
- Gün bazında `+` ile not ekleme
- API üzerinden not okuma/yazma

## Gereksinimler

- .NET SDK 10
- Node.js 20+
- PostgreSQL 16 veya Docker ile PostgreSQL container'ı

## Çalıştırma (Kronolojik)

1) İlk kurulum ve build:

```bash
make setup
make build
```

2) Uygulamayı her açışta başlatma:

```bash
./scripts/start.sh
```

`make setup` bir kere çalıştırılır; ardından uygulamayı her açmak istediğinde `./scripts/start.sh` yeterlidir.

`make setup` backend restore, frontend kurulum ve PostgreSQL hazırlığını yapar. `make build` backend ve frontend üretim build'ini alır. `./scripts/start.sh` PostgreSQL'i, backend'i ve frontend dev sunucusunu birlikte çalıştırır.

Script backend ve frontend loglarını `/tmp/dagile-backend.log` ve `/tmp/dagile-frontend.log` içine yazar.

Backend varsayılan olarak `http://localhost:5093`, frontend `http://localhost:5173` üzerinde çalışır.

API adresleri:

- `GET /health`
- `GET /api/calendar/month?year=2026&month=7`
- `GET /api/dates/2026-07-18/notes`
- `GET /api/notes/{id}`
- `POST /api/notes`

## PostgreSQL Kurulumu

Uygulama PostgreSQL kullanır. Normalde `./scripts/start.sh` bunu otomatik dener. Sadece veritabanını ayrı ayağa kaldırmak istersen:

```bash
docker compose up -d postgres
```

İlk kurulum sonrası günlük kullanımda tekrar `make setup` çalıştırmana gerek yok; sadece `./scripts/start.sh` yeterlidir.

