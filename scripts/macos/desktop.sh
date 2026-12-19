#!/bin/bash
# macOS ships Bash 3.2. Finder starts applications with a minimal PATH.
set -euo pipefail
export PATH="$PATH:$HOME/.docker/bin:/Applications/Docker.app/Contents/Resources/bin:/opt/homebrew/bin:/usr/local/bin"

cd "$(dirname "$0")/../.."
repo=$(pwd -P)
app="$HOME/Desktop/Dagile.app"
bundle_id=local.dagile.launcher
action=${1:-}
mode=${2:-}
project=

fail() {
    echo "$*" >&2
    exit 1
}

read_setting() {
    plutil -extract "$1" raw -o - "$app/Contents/Info.plist"
}

load_settings() {
    [[ ! -L "$app" ]] || fail "Dagile.app bir bağlantı. Masaüstündeki dosyayı kontrol et."
    if [[ ! -e "$app" ]]; then
        [[ "$action" == install ]] || fail "Önce make install veya make install-local çalıştır."
        return
    fi
    [[ "$(read_setting CFBundleIdentifier)" == "$bundle_id" ]] ||
        fail "Masaüstünde başka bir Dagile.app var. Bu dosyaya dokunulmadı."
    [[ "$(read_setting DagileRepo)" == "$repo" ]] ||
        fail "Dagile.app başka bir klasöre bağlı. Önce eski kısayolu kaldır."
    project=$(read_setting DagileProject)
    [[ -n "$project" ]] || fail "Dagile proje adı okunamadı. Kısayolu yeniden kur."
    if [[ "$action" != install ]]; then
        mode=$(read_setting DagileMode)
    fi
}

prepare_app() {
    stage=$(mktemp -d "$HOME/Desktop/.dagile.XXXXXX")
    trap 'rm -rf -- "$stage"' EXIT
    local bundle="$stage/Dagile.app" plist="$stage/Dagile.app/Contents/Info.plist"
    osacompile -o "$bundle" scripts/macos/launcher.applescript
    cp scripts/macos/Dagile.icns "$bundle/Contents/Resources/applet.icns"
    plutil -replace CFBundleIdentifier -string "$bundle_id" "$plist"
    plutil -insert DagileRepo -string "$repo" "$plist"
    plutil -insert DagileMode -string "$mode" "$plist"
    plutil -insert DagileProject -string "$project" "$plist"
    codesign --force --sign - "$bundle"
}

publish_app() {
    if [[ -e "$app" ]]; then
        mv "$app" "$stage/previous.app"
    fi
    if ! mv "$stage/Dagile.app" "$app"; then
        if [[ -d "$stage/previous.app" ]]; then
            mv "$stage/previous.app" "$app"
        fi
        fail "Kısayol masaüstüne taşınamadı."
    fi
}

ensure_docker() {
    command -v docker >/dev/null || fail "Docker Desktop kurulumunu ve Docker CLI yolunu kontrol et."
    docker compose version >/dev/null || fail "Docker Compose bulunamadı. Docker Desktop kurulumunu kontrol et."
    local endpoint
    endpoint=$(docker context inspect --format '{{.Endpoints.docker.Host}}')
    [[ "$endpoint" == unix://* ]] || fail "Dagile için Docker Desktop’ın yerel bağlantısını seç."
    if ! docker info >/dev/null 2>&1; then
        open -gj -a Docker || fail "Docker Desktop açılamadı. Uygulamanın kurulu olduğunu kontrol et."
        local deadline=$((SECONDS + 120))
        until docker info >/dev/null 2>&1; do
            (( SECONDS < deadline )) || fail "Docker 2 dakika içinde hazır olmadı. Docker Desktop’ı kontrol et."
            sleep 2
        done
    fi
}

compose() {
    docker compose -p "$project" "${files[@]}" "$@"
}

# Resolve the published port from the running container, including custom .env ports.
ready_url() {
    local binding port url
    binding=$(compose port web 80) || fail "Dagile web portu bulunamadı."
    [[ "$binding" =~ ^127\.0\.0\.1:([0-9]+)$ ]] || fail "Dagile için yerel web portunu kontrol et."
    port=${BASH_REMATCH[1]}
    url="http://localhost:$port"
    local deadline=$((SECONDS + 30))
    until curl -q -4fs --noproxy '*' --max-time 4 -o /dev/null "$url/health/ready" &&
          curl -q -4fs --noproxy '*' --max-time 4 -o /dev/null "$url/"; do
        (( SECONDS < deadline )) || fail "Dagile hazır olmadı. PostgreSQL bağlantısını ve make docker-logs çıktısını kontrol et."
        sleep 1
    done
    echo "$url"
}

[[ "$(uname -s)" == Darwin ]] || fail "Masaüstü kısayolu yalnızca macOS’ta destekleniyor."
load_settings
if [[ "$action" == uninstall ]]; then
    rm -rf -- "$app"
    echo "Kısayol kaldırıldı. Servisler, kaynak kod ve notlar korundu."
    exit 0
fi

files=(-f compose.yaml)
services=(web api)
case "$mode" in
    standalone) files+=(-f compose.standalone.yaml); services+=(db) ;;
    local) ;;
    *) fail "Geçersiz veritabanı seçimi. Kısayolu yeniden kur." ;;
esac

if [[ "$action" == refresh-launcher ]]; then
    prepare_app
    publish_app
    echo "Dagile.app yenilendi. Veritabanı seçimi ve servislerin durumu korundu."
    exit 0
fi

ensure_docker
if [[ -z "$project" ]]; then
    project=$(docker compose "${files[@]}" config --format json | plutil -extract name raw -o - -)
fi

# Include stopped containers so changing modes cannot silently switch databases.
existing=$(compose ps --all --services --orphans=true)
if grep -qx db <<<"$existing"; then
    existing_mode=standalone
elif grep -qx api <<<"$existing"; then
    existing_mode=local
else
    existing_mode=$mode
fi
if [[ "$existing_mode" != "$mode" ]]; then
    fail "Diğer veritabanı modu kurulu. Önce make docker-down çalıştır. Notlar iki mod arasında taşınmaz."
fi

case "$action" in
    install|update)
        prepare_app
        compose up -d --build --wait --wait-timeout 120 ||
            fail "Kurulum tamamlanamadı. Ayrıntılar için yukarıdaki Docker çıktısını kontrol et."
        url=$(ready_url)
        publish_app
        echo "Dagile hazır. Masaüstündeki Dagile.app ile açabilirsin ($url)."
        ;;
    launch|open)
        running=$(compose ps --status running --services)
        if [[ "$action" == launch ]] && grep -qx web <<<"$running" && grep -qx api <<<"$running"; then
            echo running
            exit 0
        fi
        for service in "${services[@]}"; do
            if ! grep -qx "$service" <<<"$running"; then
                compose up -d --no-build --no-recreate --pull never --wait --wait-timeout 120 >/dev/null 2>&1 ||
                    fail "Dagile başlatılamadı. Web portunu ve PostgreSQL bağlantısını kontrol et. İmajlar eksikse make update çalıştır. Ayrıntılar için make docker-logs kullan."
                break
            fi
        done
        ready_url
        ;;
    stop)
        compose stop "${services[@]}" >/dev/null || fail "Dagile servisleri durdurulamadı."
        ;;
    *) fail "Bilinmeyen Dagile işlemi." ;;
esac
