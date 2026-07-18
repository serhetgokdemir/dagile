# Dagile

Kurumsal ekipler için agile ajandası uygulaması.

## Yapı

- `src/backend/Dagile.Api`: ASP.NET Core API
- `src/backend/Dagile.Application`: use-case ve DTO katmanı
- `src/backend/Dagile.Domain`: domain modeli
- `src/backend/Dagile.Infrastructure`: persistence (InMemory + PostgreSQL/EF Core)
- `src/frontend`: React + TypeScript istemcisi

## Özellikler

- Aylık takvim görünümü (Pazartesi başlangıçlı)
- Gün kartları ve gün içi not listesi
- Not detay modalı
- Gün bazında `+` ile not ekleme
- API üzerinden not okuma/yazma

## Çalıştırma (Kronolojik)

1) Backend dependency doğrulama / derleme:

```bash
cd /Users/serhetgokdemir/Desktop/dagile
dotnet build src/backend/Dagile.Api/Dagile.Api.csproj
```

2) Frontend dependency kurulumu:

```bash
cd /Users/serhetgokdemir/Desktop/dagile/src/frontend
npm install
```

3) Backend başlatma:

```bash
cd /Users/serhetgokdemir/Desktop/dagile
dotnet run --project src/backend/Dagile.Api/Dagile.Api.csproj
```

4) Frontend başlatma:

```bash
cd /Users/serhetgokdemir/Desktop/dagile/src/frontend
npm run dev
```

Backend varsayılan olarak `http://localhost:5093`, frontend `http://localhost:5173` üzerinde çalışır.

API adresleri:

- `GET /health`
- `GET /api/calendar/month?year=2026&month=7`
- `GET /api/dates/2026-07-18/notes`
- `GET /api/notes/{id}`
- `POST /api/notes`

## PostgreSQL Modu (Opsiyonel)

Varsayılan provider `InMemory` olarak gelir; bu sayede Docker/PostgreSQL olmasa da uygulama çalışır.

PostgreSQL'e geçmek için:

1) `src/backend/Dagile.Api/appsettings.json` içinde `Persistence:Provider` değerini `Postgres` yap.
2) PostgreSQL ayağa kaldır (ör. Docker yüklüyse):

```bash
cd /Users/serhetgokdemir/Desktop/dagile
docker compose up -d postgres
```

3) Backend'i yeniden başlat.

