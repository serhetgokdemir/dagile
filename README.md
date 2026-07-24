# Dagile

Kurumsal ekipler için agile ajandası uygulaması.

## Yapı

- `src/backend/Dagile.Api`: ASP.NET Core API
- `src/backend/Dagile.Application`: use-case ve DTO katmanı
- `src/backend/Dagile.Domain`: domain modeli
- `src/backend/Dagile.Infrastructure`: PostgreSQL/EF Core persistence
- `src/frontend`: React + TypeScript istemcisi

## Özellikler

- Aylık takvim görünümü (Pazartesi başlangıçlı)
- Gün kartları ve gün içi not listesi
- Not detay modalı
- Gün bazında `+` ile not ekleme
- API üzerinden not okuma/yazma

## Çalıştırma (Kronolojik)

1) Tek komutlu kurulum ve servisleri ayağa alma:

```bash
make setup
make backend-run
make frontend-run
```

2) Backend dependency doğrulama / derleme:

```bash
dotnet build src/backend/Dagile.Api/Dagile.Api.csproj
```

3) Frontend dependency kurulumu:

```bash
npm install
```

4) Backend başlatma:

```bash
dotnet run --project src/backend/Dagile.Api/Dagile.Api.csproj
```

Backend PostgreSQL'e bağlanır ve ilk açılışta şemayı oluşturup örnek veriyi yükler.

İstersen sadece veritabanını ayağa kaldırmak için `database/postgres/init.sql` dosyasını da kullanabilirsin; Docker compose bu scripti yeni container'da otomatik çalıştırır.

5) Frontend başlatma:

```bash
npm run dev
```

Backend varsayılan olarak `http://localhost:5093`, frontend `http://localhost:5173` üzerinde çalışır.

API adresleri:

- `GET /health`
- `GET /api/calendar/month?year=2026&month=7`
- `GET /api/dates/2026-07-18/notes`
- `GET /api/notes/{id}`
- `POST /api/notes`

## PostgreSQL Kurulumu

Uygulama artık PostgreSQL kullanır. Önce veritabanını ayağa kaldır:

```bash
docker compose up -d postgres
```

Ardından backend'i yeniden başlat. İstersen bunun tamamını `make setup` ile tek seferde çalıştırabilirsin.

