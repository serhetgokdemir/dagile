#!/bin/bash
# Real app compilation and signing, simulated Docker, browser and HTTP access.
set -euo pipefail
cd "$(dirname "$0")/../.."
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
trap 'echo "Masaüstü testi başarısız, satır $LINENO" >&2' ERR
export HOME="$work/home" PATH="$work/bin:$PATH" trace="$work/trace"
mkdir -p "$HOME/Desktop" "$work/bin" "$work/Dagile'ın test klasörü/scripts"
cp -R scripts/macos "$work/Dagile'ın test klasörü/scripts/"
cd "$work/Dagile'ın test klasörü"
app="$HOME/Desktop/Dagile.app"

cat > "$work/bin/docker" <<'MOCK'
#!/bin/bash
echo "$*" >> "$trace"
case "$*" in
    "context inspect "*) echo unix:///docker.sock ;;
    info) [[ -e "$HOME/started" ]] ;;
    "compose version") ;;
    *" config --format json") echo '{"name":"dagile-test"}' ;;
    *" ps --all "*) echo "${existing:-}" ;;
    *" ps --status running "*) echo "${running:-}" ;;
    *" port web 80") echo "${binding:-127.0.0.1:8181}" ;;
    *" up "*) [[ -z "${broken:-}" ]] ;;
    *" stop "*) ;;
    *) exit 1 ;;
esac
MOCK
cat > "$work/bin/open" <<'MOCK'
#!/bin/bash
[[ "$*" == "-gj -a Docker" ]] && touch "$HOME/started"
MOCK
cat > "$work/bin/curl" <<'MOCK'
#!/bin/bash
echo "$*" >> "$trace"
if [[ -f "$HOME/not-ready" ]]; then
    mv "$HOME/not-ready" "$HOME/retried"
    exit 22
fi
MOCK
chmod +x "$work/bin/"*
desktop() { /bin/bash scripts/macos/desktop.sh "$@"; }
check_launcher() {
    # Execute the compiled AppleScript path check without opening a browser or Docker.
    osascript - "$app" <<'APPLESCRIPT'
on run argv
    set appPath to item 1 of argv
    set launcher to load script (POSIX file (appPath & "/Contents/Resources/Scripts/main.scpt"))
    return launcher's launcherCommand(appPath)
end run
APPLESCRIPT
}
reject() {
    if desktop "$@" >"$work/out" 2>&1; then
        echo "İşlem beklenmedik şekilde başarılı oldu. $*" >&2
        exit 1
    fi
}

reject update
reject refresh-launcher
desktop install standalone
test -f "$HOME/started"
codesign --verify --strict "$app"
check_launcher
mv scripts/macos/desktop.sh scripts/macos/missing.sh
if check_launcher >"$work/out" 2>&1; then exit 1; fi
grep -q "Dagile klasörüne erişilemiyor" "$work/out"
mv scripts/macos/missing.sh scripts/macos/desktop.sh
test "$(plutil -extract DagileRepo raw -o - "$app/Contents/Info.plist")" = "$(pwd -P)"
grep -q -- '-p dagile-test -f compose.yaml -f compose.standalone.yaml up -d --build' "$trace"
export existing=$'api\ndb\nweb'
reject install local
: > "$trace"
touch "$HOME/not-ready"
test "$(desktop launch)" = http://localhost:8181
grep -q -- 'up -d --no-build --no-recreate --pull never' "$trace"
test "$(grep -c '8181/health/ready$' "$trace")" = 2
grep -q '8181/$' "$trace"
broken=yes reject launch
test "$(running=web desktop launch)" = http://localhost:8181
export running="$existing"
: > "$trace"
test "$(desktop launch)" = running
test "$(desktop open)" = http://localhost:8181
if grep -q ' up ' "$trace"; then exit 1; fi
binding=0.0.0.0:8181 reject open
desktop stop
grep -q 'stop web api db$' "$trace"

export existing=$'api\nweb'
reject install standalone
desktop install local
broken=yes reject update
desktop update
test "$(plutil -extract DagileMode raw -o - "$app/Contents/Info.plist")" = local
desktop stop
grep -q -- '-f compose.yaml stop web api$' "$trace"
: > "$trace"
desktop refresh-launcher
check_launcher
test "$(plutil -extract DagileMode raw -o - "$app/Contents/Info.plist")" = local
test "$(plutil -extract DagileProject raw -o - "$app/Contents/Info.plist")" = dagile-test
test ! -s "$trace"
desktop uninstall
test ! -e "$app"
test ! -s "$trace"
mkdir "$app"
reject install standalone
reject uninstall
test -d "$app"
echo "macOS masaüstü testleri geçti."
