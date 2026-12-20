# Dagile

Dagile, toplantı notlarını, sprint planlarını ve hatırlatmaları aylık takvimde tutabileceğin bir ajanda. Notlarını Markdown ile yazabilir, etiketleyebilir ve tüm takvimde arayabilirsin.

[Hızlı başlangıç](#hızlı-başlangıç) · [Windows masaüstü](#windows-masaüstü) · [macOS masaüstü](#macos-masaüstü) · [Kullanım](#kullanım) · [Yerel geliştirme](#yerel-geliştirme) · [Testler](#testler) · [API](#api)

![Aralık ayı takviminde günlük notlar ve bugünün vurgusu](repo-assets/mainmenu.png)

## Hızlı başlangıç

Masaüstüne kısayol eklemek istiyorsan doğrudan [Windows](#windows-masaüstü) veya [macOS](#macos-masaüstü) kurulumuna geç.

Docker Desktop ve Docker Compose v2 veya üzeri kuruluysa proje kökünde aşağıdaki komutu çalıştır. Bu seçenek PostgreSQL’i de Docker içinde başlatır.

```bash
make docker-standalone
```

[Dagile’ı aç](http://localhost:8080) · [Hazır olma durumunu kontrol et](http://localhost:8080/health/ready)

`make` kurulu değilse aynı işlemi `docker compose -f compose.yaml -f compose.standalone.yaml up -d --build` ile yapabilirsin.

### Hangi veritabanını kullanmalıyım?

| Komut | Veritabanı | Arayüz |
| --- | --- | --- |
| `make docker-standalone` | Docker içinde ayrı PostgreSQL 18 ve kalıcı `dagile_pgdata` birimi | [localhost:8080](http://localhost:8080) |
| `make docker-up` | Bilgisayarında çalışan PostgreSQL ve mevcut `dagile` veritabanı | [localhost:8080](http://localhost:8080) |
| `./scripts/start.sh` | Yerel PostgreSQL, varsayılan olarak `localhost:5432/dagile` | [localhost:5173](http://localhost:5173) |

**Mevcut yerel notlarını Docker’da görmek için** `make docker-up` kullan. API, bilgisayarındaki PostgreSQL’e varsayılan olarak `host.docker.internal:5432` üzerinden bağlanır. Ayrı Docker veritabanı ile yerel veritabanı arasında otomatik veri aktarımı yoktur.

- Docker modunu değiştirmeden önce `make docker-down` çalıştır. Bu komut kalıcı verileri korur.
- Günlükleri `make docker-logs` ile izle. Web portunu değiştirmek için örneğin `DAGILE_PORT=8081 make docker-standalone` kullan.
- Web arayüzü yalnızca `127.0.0.1` üzerinde yayımlanır. Nginx, `/api` ve `/health` isteklerini Docker ağı üzerinden API’ye iletir.

## Windows masaüstü

Docker Desktop’ı kur ve ilk açılışı tamamla. Linux container modunu kullan. Başlatıcı Windows PowerShell 5.1 ile çalışır. Standart kurulum için Make, .NET SDK, Node.js veya PostgreSQL kurmana gerek yok.

### İlk kurulum

Git kullanıyorsan PowerShell’de repoyu indirip proje klasörüne geç.

```powershell
git clone https://github.com/serhetgokdemir/dagile.git
cd dagile
```

Git kullanmıyorsan güvenilir kaynaktan indirdiğin ZIP dosyasının **Özellikler** penceresinde **Engellemeyi kaldır** seçeneği görünüyorsa işaretleyip uygula. Arşivi kalıcı bir klasöre çıkar. `dagile.cmd` dosyasının bulunduğu klasörde PowerShell aç.

Yeni bir ajanda için şu komutu çalıştır.

```powershell
.\dagile.cmd install
```

Kurulum ilk kez çalışırken internet gerekir. Docker imajları derlenir, PostgreSQL dahil tüm servisler başlar. Arayüz ve API hazır olduğunda masaüstüne **Dagile** kısayolu eklenir.

**Bilgisayarındaki PostgreSQL’de mevcut notların varsa** kurulumda `.\dagile.cmd install-local` kullan. PostgreSQL’in açık olması gerekir. Özel bağlantı bilgilerini ve web portunu kurulumdan önce [`.env` dosyasında](#yapılandırma) ayarla. İki kurulum arasında otomatik veri aktarımı yoktur. Mod değiştirmek için önce `docker compose -f compose.yaml -f compose.standalone.yaml down` çalıştır, ardından istediğin kurulum komutunu kullan.

### Kısayolu kullanma

Masaüstündeki **Dagile** simgesine çift tıkla. Gerektiğinde Docker Desktop ve Dagile servisleri açılır. Başlatıcı sayfa hazır olunca varsayılan tarayıcına gider. Servisler zaten çalışıyorsa **Ajandayı Aç**, **Servisleri Durdur** veya **Vazgeç** seçeneklerini görürsün. Kurulumdan hemen sonra da bu menü açılır.

Sekmeyi kapatmak servisleri durdurmaz. Durdurmak için önce notlarını kaydet, ardından simgeye tekrar çift tıklayıp **Servisleri Durdur** seçeneğini kullan. Docker Desktop ve bilgisayardaki PostgreSQL çalışmaya devam eder.

| Proje klasöründe çalıştırılacak komut | İşlev |
| --- | --- |
| `.\dagile.cmd update` | Güncel koddan imajları derler ve kısayolu yeniler. Veritabanı seçimini korur. Önce Git ile `git pull` çalıştır veya güncel dosyaları aynı klasöre çıkar. |
| `.\dagile.cmd refresh-launcher` | Docker’a dokunmadan mevcut kısayolu yeniler. |
| `.\dagile.cmd uninstall` | Yalnızca bu repoya bağlı kısayolu kaldırır. Servisler, notlar ve repo korunur. |

Kısayol repo klasöründeki betiği kullanır. Klasörü taşıyacaksan önce kısayolu kaldır, ardından yeni konumda aynı kurulum komutunu çalıştır. Docker’daki notlarına erişebilmek için Compose proje adını koru. Varsayılan olarak bu ad klasör adından gelir.

## macOS masaüstü

Dagile’ı masaüstünden başlatıp varsayılan tarayıcında kullanabilirsin. İlk kurulum için Docker Desktop’ın ilk açılışını tamamla. Git ve Make için gerekirse `xcode-select --install` ile Apple’ın komut satırı araçlarını kur. Node.js ve .NET SDK Docker içinde çalışır.

Repoyu daha önce indirdiysen doğrudan proje klasörüne geç. İlk kez indiriyorsan şu komutları kullan.

```bash
git clone https://github.com/serhetgokdemir/dagile.git
cd dagile
```

**Bir kurulum komutu seç.** Kurulum imajları derler, servisleri başlatır ve hazır olduklarında masaüstüne `Dagile.app` ekler.

| Komut | Ne zaman kullanılır? |
| --- | --- |
| `make install` | Yeni bir ajanda için veya `make docker-standalone` ile tuttuğun notlara erişmek için. PostgreSQL’i Docker yönetir. |
| `make install-local` | `./scripts/start.sh` veya `make docker-up` ile kullandığın yerel notlara erişmek için. Bilgisayarındaki PostgreSQL’in çalışması ve bağlantı ayarlarının doğru olması gerekir. |

Mod değiştireceksen önce `make docker-down` çalıştır, ardından istediğin kurulum komutunu kullan. Bu işlem notları taşımaz. Özel port veya veritabanı bilgilerini kurulumdan önce [`.env` dosyana](#yapılandırma) yaz. Finder terminal oturumundaki geçici değişkenleri kullanmaz.

### Günlük kullanım

1. **Dagile** simgesine çift tıkla. İlk açılışta macOS masaüstüne erişim izni isteyebilir. İstersen simgeyi Dock’a da sürükleyebilirsin.
2. Servisler kapalıysa başlatıcı gerekirse Docker Desktop’ı açar ve Dagile’ı yeniden derlemeden çalıştırır. Arayüz ile API hazır olduğunda tarayıcın açılır.
3. Dagile zaten çalışıyorsa **Ajandayı Aç**, **Servisleri Durdur** veya **Vazgeç** seçeneklerinden birini seç. Kurulum servisleri başlattığı için ilk çift tıklamada da bu menüyü görebilirsin.

Sekmeyi kapattığında servisler çalışmaya devam eder. Durdurmak için önce değişikliklerini kaydet, ardından simgeye tekrar çift tıkla ve **Servisleri Durdur** seçeneğini kullan. Docker Desktop ve bilgisayarındaki PostgreSQL açık kalır.

### Güncelleme ve kaldırma

- Yalnızca masaüstü kısayolunu yenilemek için `make refresh-launcher` çalıştır. Bu komut mevcut veritabanı seçimini korur ve Docker servislerine dokunmaz.
- Güncellemek için proje klasöründe `git pull` ardından `make update` çalıştır. Bu komut seçtiğin veritabanı modunu korur, imajları yeniden derler ve kısayolu yeniler. İmajlar silindiyse de `make update` kullanabilirsin.
- Kısayolu kaldırmak için `make uninstall` çalıştır. Bu komut yalnızca bu repoya bağlı masaüstü uygulamasını siler. Servisleri de durdurmak istiyorsan önce menüden durdur. Notlar ve proje dosyaları korunur.
- Başlatıcı repo klasöründeki betiği çalıştırır. Klasörü taşıyacaksan önce kısayolu kaldır ve ardından yeni konumda aynı kurulum komutunu çalıştır. Docker’daki notlara erişmek için Compose proje adını koru. Varsayılan olarak bu ad klasör adından gelir.

## Kullanım

| İşlem | Nasıl yapılır? |
| --- | --- |
| Gün seçme | Takvimde güne tıkla veya odaktaki günü `Enter` ya da boşluk tuşuyla aç. Ay başlığından ay ve yılı değiştirebilirsin. |
| Not yazma | Gün penceresinde **+** düğmesini kullan. Markdown önizlemesini kontrol et ve etiket ekle. Aynı sekmede sayfayı yenilersen ilgili editörü tekrar açarak taslağı kurtarabilirsin. |
| Sıralama | Gün içindeki notları sürükle veya odaktaki notu `Alt + ↑` ve `Alt + ↓` ile taşı. |
| Arama | **Ara ve Filtrele** düğmesini veya `Ctrl + K` / `⌘ + K` kısayolunu kullan. Metin, tarih ve etiket filtrelerini birlikte kullanabilirsin. Hızlı seçimler arasında **Bu hafta**, **Bu ay** ve **Son 7 gün** bulunur. |
| Sonuçtan devam etme | Notun tam metnini aç. **Düzenle** ile aramadan ayrılmadan değişiklik yap veya **Takvimde göster** ile ilgili güne git. |
| Etiket yönetimi | **Etiketleri Düzenle** ile etiket adlarını ve renklerini topluca değiştir. Bir nota birden fazla etiket ekleyebilirsin. |
| Tema | **Ayarlar → Tema** bölümünde Yeşil, Turkuaz, Mavi, Mor, Bordo veya Kiremit seç. Önizleme anında değişir. Beyaz zemin ve etiket renkleri korunur. |

Tema tercihi tarayıcıda saklanır. Aynı adresteki sekmeler değişikliği paylaşır. `localhost:5173` ve `localhost:8080` aynı notları kullansa bile tema tercihleri ayrıdır.

<details>
<summary>Gün, arama, etiket ve tema ekranlarını göster</summary>

| Gün ve Markdown detayı | Arama ve filtreler |
| --- | --- |
| [![Gün içindeki notlar ve Markdown detayı](repo-assets/notemenu.png)](repo-assets/notemenu.png) | [![Vurgulanan eşleşmeler ve seçilen not](repo-assets/search.png)](repo-assets/search.png) |
| **Etiket yönetimi** | **Tema seçimi** |
| [![Etiket adları ve renk paleti](repo-assets/tagsmenu.png)](repo-assets/tagsmenu.png) | [![Turkuaz tema ve takvim önizlemesi](repo-assets/settings.png)](repo-assets/settings.png) |

</details>

## Yerel geliştirme

### Gereksinimler

- .NET 10 SDK, Make ve Bash
- Node.js 22.12 veya üzeri ve npm. Kilitli Vite sürümü Node.js 20 serisinde 20.19 ve üzerini de destekler.
- UTF-8 ve `und-x-icu` destekli çalışan bir PostgreSQL sunucusu. Ayrı Docker kurulumu PostgreSQL 18 kullanır.
- `PATH` içinde `psql`, `pg_isready`, `createuser` ve `createdb`. Betikler port kontrolü için `lsof`, hazır olma kontrolü için `curl` kullanır.

### Kurulum ve çalıştırma

> [!IMPORTANT]
> `make setup` ve `./scripts/start.sh` PostgreSQL’de eksik rol ve veritabanını oluşturur. **Rol zaten varsa parolasını da ayarlanan değere günceller.** Varsayılan rol, veritabanı ve geliştirme parolası `dagile` değerini kullanır. Bu nedenle uygulamaya özel bir geliştirme rolü kullan. Gerekirse PostgreSQL süper kullanıcısını `PGUSER` ile belirt.
>
> Başlatma ve durdurma betikleri 5093 ve 5173 portlarını dinleyen süreçleri sonlandırır. Bu portları başka bir uygulamanın kullanmadığını kontrol et.

İlk kurulumda `make setup` bağımlılıkları yükler, veritabanını hazırlar ve iki tarafı derler. Sonraki açılışlarda yalnızca başlatma betiğini çalıştırabilirsin.

```bash
make setup
./scripts/start.sh
```

Arayüz [localhost:5173](http://localhost:5173), API [localhost:5093](http://localhost:5093/health/ready) adresinde çalışır. Vite, `/api` ve sağlık kontrolü isteklerini API’ye iletir.

- Tarayıcının açılmasını istemiyorsan `DAGILE_AUTO_OPEN=0 ./scripts/start.sh` kullan.
- Günlükleri çalışırken `/tmp/dagile-backend.log` ve `/tmp/dagile-frontend.log` dosyalarında bulabilirsin. `./scripts/stop.sh` süreçleri durdurur ve bu günlükleri siler.
- Yalnızca derlemek için `make build` çalıştır. Ön yüz bağımlılıklarını yenilemek için `make frontend-install` kullan. Yerel kurulum ve Docker derlemesi `npm ci` çalıştırır. Bağımlılık değişikliklerinde `package.json` ve `package-lock.json` birlikte güncellenmelidir.

### Yapılandırma

Docker Compose için isteğe bağlı [.env.example](.env.example) dosyasını proje kökünde `.env` adıyla kopyalayabilirsin. Kişisel bağlantı bilgilerini yalnızca yerel dosyana yaz. Yerel betikler bu dosyayı otomatik okumaz.

| Kapsam | Değişkenler |
| --- | --- |
| Docker web portu | `DAGILE_PORT` (varsayılan `8080`) |
| Bilgisayardaki PostgreSQL’e bağlanan Docker API’si | `DAGILE_DOCKER_POSTGRES_HOST`, `DAGILE_POSTGRES_PORT`, `DAGILE_POSTGRES_DB`, `DAGILE_POSTGRES_USER`, `DAGILE_POSTGRES_PASSWORD` |
| Ayrı Docker veritabanı ve API’si | `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` |
| Yerel veritabanı hazırlığı | `DAGILE_POSTGRES_HOST` ve aynı `DAGILE_POSTGRES_` önekli port, veritabanı, kullanıcı ve parola değişkenleri |
| Yerel API | `ConnectionStrings__Postgres` veya [appsettings.json](src/backend/Dagile.Api/appsettings.json) içindeki `ConnectionStrings:Postgres` |

Yerel bağlantı ayarlarını değiştirirsen hazırlık betiği ile API’nin aynı veritabanını hedeflediğini kontrol et. API her açılışta bekleyen EF Core migration’larını uygular. [Migration dosyaları](src/backend/Dagile.Infrastructure/Persistence/Migrations) veritabanındaki değişiklikleri tanımlar.

- `InitialCreate` beş varsayılan etiketi bir kez ekler. Silinen etiketler sonraki açılışta geri gelmez.
- `NoteVersionAndUniqueTags` notlara sürüm ekler ve eşdeğer etiket adlarını mevcut not bağlantılarını koruyarak numaralandırır.
- `IndexAgendaNotesByDate` gün ve ay sorguları için `NoteDate` indeksi oluşturur.

## Testler

İlk çalıştırmada `make frontend-install` ile ön yüz bağımlılıklarını yükle. `make test` için PostgreSQL veya çalışan bir API gerekmez.

| Komut | Kapsam |
| --- | --- |
| `make frontend-test` | TypeScript tip kontrolü ve Vitest ile bileşen ve hook testleri |
| `make backend-test` | xUnit ile .NET birim testleri |
| `make test` | Ön yüz ve .NET birim testleri |
| `make integration-test` | Gerçek API ve geçici PostgreSQL ile entegrasyon testleri |
| `make test integration-test` | Ön yüz ve backend testlerinin tamamı |
| `make desktop-test` | macOS’ta geçici bir masaüstünde gerçek uygulama derleme ve imzalama, sahte Docker ve HTTP yanıtlarıyla başlatıcı testleri |
| `powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\tests\windows\desktop.ps1` | Windows’ta geçici kısayol, menü ve CMD giriş noktası ile sahte Docker ve HTTP yanıtları üzerinden başlatıcı testleri |

Entegrasyon testleri için Unix soketleri ve `PATH` içinde `initdb` ile `pg_ctl` gerekir. Testleri normal kullanıcıyla çalıştır. Testler kendi geçici veritabanlarını kurar ve bitince temizler. macOS Homebrew kurulumunda `postmaster` başlatılamazsa `LC_ALL=C make integration-test` komutunu dene. `dotnet test Dagile.slnx` her iki .NET test projesini de çalıştırır.

## API

| Yöntem ve yol | İşlev |
| --- | --- |
| `GET /health/live` | API sürecinin çalıştığını denetler. |
| `GET /health/ready`, `GET /health` | Not tablosuna erişimi de denetler. Hazırsa 200, bağlantı hatasında 503 döner. |
| `GET /api/calendar/month?year=2026&month=12` | Haftalara ayrılmış ay görünümünü getirir. |
| `GET /api/dates/{date}/notes` | Günün not özetlerini getirir. |
| `PUT /api/dates/{date}/notes/order` | Gün içi sıralamayı not kimlikleriyle kaydeder. |
| `GET /api/notes/search` | Sayfalı arama sonuçlarını getirir. |
| `GET /api/notes/{id}` | Tam Markdown içeriğini ve not sürümünü getirir. |
| `POST /api/notes`, `PUT /api/notes/{id}`, `DELETE /api/notes/{id}?version={version}` | Not oluşturur, düzenler veya siler. |
| `GET /api/tags`, `PUT /api/tags` | Etiketleri listeler veya topluca kaydeder. |
| `POST /api/tags`, `PUT /api/tags/{id}`, `DELETE /api/tags/{id}` | Tekil etiket işlemlerini yürütür. |

Yeni not için istemci her taslağa bir `requestId` (UUID) verir. Aynı kaydı tekrar denerken bu kimliği korur. Düzenleme gövdesinde ve silme sorgusunda not detayından alınan `version` gerekir. Eski sürümle yazma girişiminde API 409 döndürür.

### Not arama

```http
GET /api/notes/search?q=sprint&from=2026-12-01&to=2026-12-31&page=1&pageSize=25&sort=newest
```

- `q` başlıkta ve Markdown kaynağında arar. Büyük/küçük harf ve Türkçe I, İ, ı, i ayrımı yapılmaz.
- `from` ve `to` sınırları dahildir. Her ikisi de tek başına kullanılabilir. Tarih biçimi `YYYY-MM-DD`, geçerli yıl aralığı 1900–2100’dür.
- Birden fazla etiket için `tagIds` parametresini her GUID için tekrarla. Not, seçilen etiketlerden en az birini ve diğer etkin filtrelerin tümünü karşılamalıdır.
- Varsayılan istek en yeni 25 notu getirir. En eski notlar için `sort=oldest` kullan. Sayfa 1’den başlar. `pageSize` 1–100 arasında olabilir.
- Yanıttaki `items` tarihli özetleri, `totalCount` tüm eşleşmelerin sayısını, `page` ve `pageSize` sayfa bilgilerini taşır. Eşleşme başlıkta veya ilk 96 metin öğesinde yoksa `contentPreview` ilk eşleşmenin çevresini gösterir.

## Proje yapısı

| Konum | İçerik |
| --- | --- |
| [src/frontend](src/frontend) | React 19, TypeScript, Vite ve modüler CSS |
| [Dagile.Api](src/backend/Dagile.Api) | ASP.NET Core Minimal API, uç noktalar ve sağlık kontrolleri |
| [Dagile.Application](src/backend/Dagile.Application) | Uygulama servisleri, veri sözleşmeleri ve depo arayüzleri |
| [Dagile.Domain](src/backend/Dagile.Domain) | Not ve etiket modelleri, iş kuralları |
| [Dagile.Infrastructure](src/backend/Dagile.Infrastructure) | PostgreSQL, EF Core ve migration’lar |
| [Ön yüz testleri](src/frontend/tests) ve [backend testleri](tests/backend) | Vitest ve xUnit test projeleri |
| [scripts](scripts) ve [Makefile](Makefile) | Yerel kurulum, çalıştırma, derleme ve test komutları |
| [dagile.cmd](dagile.cmd) ve [scripts/windows](scripts/windows) | Windows masaüstü kurulumu ve PowerShell başlatıcısı |

## Planlanan özellikler

- Notları içe ve dışa aktarma
- Yerel uygulamayı arayüzden durdurmak için **Kaydet ve Çık** düğmesi
