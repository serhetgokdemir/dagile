# Dagile

Kurumsal ekipler için agile ajandası uygulaması.

![Uygulama içi görünüm](./repo-assets/mainmenu.png)

## Yapı

- `src/backend/Dagile.Api`: ASP.NET Core API
- `src/backend/Dagile.Application`: use-case ve DTO katmanı
- `src/backend/Dagile.Domain`: domain modeli
- `src/backend/Dagile.Infrastructure`: PostgreSQL/EF Core persistence
- `src/frontend`: React + TypeScript istemcisi
- `scripts/bootstrap-postgres.sh`: yerel PostgreSQL hazırlığı
- `scripts/start.sh`: başlatma scripti
- `scripts/stop.sh`: kapatma scripti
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
- PostgreSQL 18.x (veya uyumlu bir sürüm)

## Kurulum ve Çalıştırma

İlk kurulum:

```bash
make setup
make build
```

Uygulamayı başlatma:

```bash
./scripts/start.sh
```

Uygulamayı kapatma:

```bash
./scripts/stop.sh
```

`make setup` bağımlılıkları hazırlar ve yerel PostgreSQL üzerinde `dagile` rolü ile veritabanını oluşturur. `make build` backend ve frontend üretim build'ini alır. `./scripts/start.sh` backend ve frontend'i başlatır; PostgreSQL sunucusunun yerel makinede çalışıyor olması gerekir. `./scripts/stop.sh` çalışan süreçleri kapatır. Scriptler, uygulamaya ayrılmış 5093 ve 5173 portlarındaki eski dinleyen süreçleri temizler.
API açılırken mevcut notlar korunur. Varsayılan etiketler yalnızca veritabanı tabloları ilk kez oluşturulurken eklenir. Sonraki açılışlarda etiketler son haliyle korunur. Tüm etiketleri silersen liste boş kalır.

Backend varsayılan olarak `http://localhost:5093`, frontend `http://localhost:5173` üzerinde çalışır.

API adresleri:

- `GET /health`
- `GET /api/calendar/month?year=2026&month=7`
- `GET /api/dates/2026-07-18/notes`
- `GET /api/notes/{id}`
- `POST /api/notes`

## Testler

Proje kökünde `make test` ile backend ve ön yüz testlerini birlikte çalıştırabilirsin. PostgreSQL ve API sunucusunu başlatman gerekmez. İlk kurulumda veya ön yüz bağımlılıkları değiştiğinde önce `make frontend-install` çalıştır. .NET test bağımlılıkları test sırasında geri yüklenir.

| Komut | Kapsam |
| --- | --- |
| `make backend-test` | `tests/backend/Dagile.UnitTests/` altındaki xUnit testleri |
| `make frontend-test` | Ön yüz tip kontrolü ve `src/frontend/tests/` altındaki Vitest testleri |
| `make test` | Backend birim testleri ve ön yüz testleri |
| `make integration-test` | Gerçek API ve geçici PostgreSQL ile regresyon testleri |
| `make test integration-test` | Tüm testler |

Backend testleri domain kurallarını, takvim servisini ve bellek içi repository’yi sınar. Ön yüz testleri jsdom ile bileşenleri ve hook’ları çalıştırır. Tarayıcı yerleşimi ayrıca kontrol edilir.

`make integration-test` için Unix soketleri, `initdb` ve `pg_ctl` gerekir. Komutu normal kullanıcıyla çalıştır. Testler geçici bir PostgreSQL örneği ve yerel API süreçleri başlatır. Uygulamanın mevcut veritabanına bağlanmaz. Testler bitince geçici örnek kapatılır ve test dizini temizlenir. Çözüm düzeyinde `dotnet test Dagile.slnx` komutu da entegrasyon testlerini çalıştırır.

## PostgreSQL Kurulumu

Uygulama PostgreSQL kullanır. `make setup` ve `./scripts/start.sh`, yerel PostgreSQL sunucusunda `dagile` rolü ve veritabanını hazırlar. Gerekirse `src/backend/Dagile.Api/appsettings.json` içindeki bağlantı bilgisini veya `ConnectionStrings__Postgres` ortam değişkenini güncelle.

## Eklemeyi Düşündüklerim
1. Not ekleme ve düzenleme kısmında markdown tabanlı bir not tutma sistemi
2. Import ve Export seçenekleriyle notların aktarılması
3. "Etiketleri Düzenle" butonunun yanında bulunacak bir "Kaydet ve Çık" butonu ile stop.sh'ı çalıştırmak
4. Etiket tabanlı filtreleme
5. Tarih aralığı tabanlı filtreleme
6. ILIKE tabanlı arama
