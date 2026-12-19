# Dagile

Kurumsal ekipler için agile ajandası uygulaması.

<p align="center">
  <img src="./repo-assets/mainmenu.png" alt="Uygulama içi görünüm" width="100%">
  <br>
  <img src="./repo-assets/notemenu.png" alt="Not menüsü görünümü" width="49.6%"> <img src="./repo-assets/tagsmenu.png" alt="Etiket menüsü görünümü" width="49.6%">
</p>


## Yapı

- `src/backend/Dagile.Api`: ASP.NET Core Minimal API
- `src/backend/Dagile.Application`: use-case ve DTO katmanı
- `src/backend/Dagile.Domain`: domain modeli
- `src/backend/Dagile.Infrastructure`: PostgreSQL / EF Core persistence ve migration'lar
- `src/backend/Dockerfile`: .NET 10 Alpine multi-stage API imajı
- `src/frontend`: React 19 + TypeScript + Vite istemcisi (modüler CSS yapısı)
- `src/frontend/Dockerfile` ve `src/frontend/nginx.conf`: Nginx tabanlı üretim sunumu ve `/api` reverse proxy
- `compose.yaml` ve `compose.standalone.yaml` ile yerel veya ayrı PostgreSQL kullanan API ve web servisleri
- `scripts/bootstrap-postgres.sh`, `scripts/start.sh`, `scripts/stop.sh`: yerel geliştirme scriptleri
- `Makefile`: kurulum, build, test ve Docker komutları

## Özellikler

- Pazartesi başlangıçlı aylık takvim görünümü ve ay/yıl seçici modalı
- Gün kartları, sığma ölçümü, gün içi not listesi ve sürükle-bırak / `Alt + ↑ / ↓` sıralama
- Markdown tabanlı not oluşturma, düzenleme, canlı önizleme, detay modalı ve silme
- **Ara ve Filtrele** ile tüm notlarda metin, tarih aralığı ve çoklu etiket araması (`Ctrl + K` veya `⌘ + K`)
- Hızlı tarih filtreleri, eşleşme vurguları, sonuçlardan doğrudan not düzenleme ve **Takvimde göster** ile ilgili güne geçiş
- **Ayarlar → Tema** üzerinden canlı önizlemeli altı vurgu rengi ve tarayıcıda saklanan tema tercihi
- Etiket yönetimi (8 renk paleti, toplu kaydetme) ve notlara çoklu etiket bağlama
- Aynı sekmede not taslağı kurtarma, kayıt sırasında editör kilidi ve kaydedilmemiş değişiklikler için çıkış onayı
- Tekrarlanan kayıt isteklerinde mükerrer notları ve eşzamanlı düzenlemelerde eski sürümle yazmayı önleme
- EF Core Migrations ile otomatik şema yönetimi ve ilk kurulumda tek seferlik varsayılan etiket seed'i

## Gereksinimler

**Docker ile çalıştırma için:**
- Docker Desktop ve Docker Compose v2
- Ortak veri modunda bilgisayarda çalışan PostgreSQL ve mevcut Dagile veritabanı

**Yerel geliştirme için:**
- .NET SDK 10
- Node.js 20+
- PostgreSQL 18.x (veya uyumlu bir sürüm)


## Docker ile Çalıştırma

Varsayılan olarak `make docker-up` ile `./scripts/start.sh` bilgisayarındaki aynı PostgreSQL veritabanını kullanır. Birinde yaptığın değişiklikler diğerinde de kalıcıdır. İki pencere aynı anda açıksa güncel liste için sayfayı yenile.

```bash
make docker-up
```

Docker Desktop üzerinden API, `host.docker.internal:5432` adresindeki `dagile` veritabanına bağlanır. Yerel PostgreSQL çalışmalıdır. Web arayüzü [localhost:8080](http://localhost:8080) adresindedir. Portu değiştirmek için `DAGILE_PORT=8081 make docker-up` kullanabilirsin.

- API açılışta EF Core migration'larını uygular. Alpine imajında Türkçe ay ve gün adları için `icu-data-full` bulunur.
- Nginx statik dosyaları sunar ve API isteklerini Docker iç ağında iletir. Web portu yalnızca bu bilgisayara açılır.

### Ayrı Docker veritabanı

Yerel PostgreSQL olmadan çalışmak veya eski Docker kayıtlarına erişmek için aşağıdaki modu kullan. Bu mod `dagile_pgdata` volume'unda ayrı bir PostgreSQL örneği çalıştırır. Veriler otomatik olarak birleştirilmez.

```bash
make docker-down
make docker-standalone
```

Ortak veritabanına dönmek için `make docker-down` ardından `make docker-up` çalıştır. `make docker-down` iki modda da kalıcı verileri korur.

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
API açılırken EF Core `MigrateAsync()` çalışır ve mevcut notlar korunur. `IndexAgendaNotesByDate` migration’ı gün ve ay sorguları için `NoteDate` indeksi oluşturur. Varsayılan etiketler yalnızca ilk migration (`InitialCreate`) uygulanırken bir kez eklenir. Sonraki açılışlarda etiketler son haliyle korunur. Tüm etiketleri silersen liste boş kalır.

`make frontend-install` ve Docker derlemesi `npm ci` kullanır. Bağımlılık değiştirirken `src/frontend/package.json` ile `src/frontend/package-lock.json` dosyalarını birlikte güncelle.

Yerel geliştirmede backend varsayılan olarak `http://localhost:5093`, frontend `http://localhost:5173` üzerinde çalışır.

API adresleri:

- `GET /health/live` API sürecini kontrol eder.
- `GET /health/ready` ve `GET /health` not tablosuna erişimi de kontrol eder. Hazır olduğunda 200, veritabanı erişim hatasında 503 döner.
- `GET /api/calendar/month?year=2026&month=7`
- `GET /api/dates/2026-07-18/notes`
- `PUT /api/dates/2026-07-18/notes/order`
- `GET /api/notes/search`
- `GET /api/notes/{id}`
- `POST /api/notes`
- `PUT /api/notes/{id}`
- `DELETE /api/notes/{id}?version={version}`
- `GET /api/tags`
- `PUT /api/tags`
- `POST /api/tags`
- `PUT /api/tags/{id}`
- `DELETE /api/tags/{id}`

Yeni not için istemci her taslağa bir `requestId` (UUID) verir. Tekrar denemelerde aynı kimlik kullanılır. Düzenleme gövdesinde ve silme sorgusunda not detayından alınan `version` gerekir. Eski sürümle yapılan değişiklikler 409 döndürür.

`NoteVersionAndUniqueTags` migration’ı UTF-8 ve `und-x-icu` destekli PostgreSQL kullanır. Eşdeğer adlara sahip eski etiketleri numaralandırır ve mevcut not bağlantılarını korur.

### Not arama API’si

```http
GET /api/notes/search?q=sprint&from=2026-12-01&to=2026-12-31&page=1&pageSize=25&sort=newest
```

Başlıkta ve Markdown içeriğinde büyük/küçük harf duyarsız arama yapılır. Tarih sınırları dahildir ve ayrı ayrı kullanılabilir. Birden fazla etiket için `tagIds` parametresini her GUID için tekrarla. Seçilen etiketlerden en az biri eşleşmelidir. Metin, tarih ve etiket filtreleri birlikte uygulanır.

Parametresiz istek ajanda tarihine göre en yeni 25 notu getirir. En eski notlar için `sort=oldest` kullan. `pageSize` 1–100 arasında olabilir. Yanıttaki `items` tarihli özetleri, `totalCount` tüm eşleşmelerin sayısını, `page` ve `pageSize` sayfa bilgilerini taşır. Aranan metin başlıkta veya ilk 96 metin öğesinde yoksa `contentPreview` ilk eşleşmenin çevresini gösterir. Arama penceresi seçilen notun tam içeriğini `GET /api/notes/{id}` ile yükler.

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

`make integration-test` için Unix soketleri, `initdb` ve `pg_ctl` gerekir. Komutu normal kullanıcıyla çalıştır. macOS Homebrew PostgreSQL ortamında `postmaster` başlangıç hatası alınırsa `LC_ALL=C make integration-test` ile çalıştır. Testler geçici bir PostgreSQL örneği ve yerel API süreçleri başlatır. Uygulamanın mevcut veritabanına bağlanmaz. Testler bitince geçici örnek kapatılır ve test dizini temizlenir. Çözüm düzeyinde `dotnet test Dagile.slnx` komutu da entegrasyon testlerini çalıştırır.

## PostgreSQL Kurulumu

Uygulama PostgreSQL kullanır. `make setup` ve `./scripts/start.sh`, yerel PostgreSQL sunucusunda `dagile` rolü ve veritabanını hazırlar. Gerekirse `src/backend/Dagile.Api/appsettings.json` içindeki bağlantı bilgisini veya `ConnectionStrings__Postgres` ortam değişkenini güncelle.

## Eklemeyi Düşündüklerim
1. ~~Not ekleme ve düzenleme kısmında markdown tabanlı bir not tutma sistemi~~ (Tamamlandı)
2. Import ve Export seçenekleriyle notların aktarılması
3. "Etiketleri Düzenle" butonunun yanında bulunacak bir "Kaydet ve Çık" butonu ile stop.sh'ı çalıştırmak
4. ~~Metin, tarih aralığı ve etiket filtrelerini kullanan arama arayüzü~~ (Tamamlandı)
