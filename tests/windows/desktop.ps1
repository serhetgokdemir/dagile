#requires -Version 5.1
$ErrorActionPreference = 'Stop'
$work = Join-Path ([IO.Path]::GetTempPath()) ("dagile-" + [guid]::NewGuid())
$desktop = Join-Path $work 'Masaüstü'
$source = Join-Path $work "Dagile'ın test klasörü/scripts"
[void][IO.Directory]::CreateDirectory($desktop)
[void][IO.Directory]::CreateDirectory($source)
$shortcut = Join-Path $desktop 'Dagile.lnk'

function Assert-True([bool]$Result, [string]$Message) {
    if (-not $Result) { throw $Message }
}

function Assert-Rejected([string]$Operation, [string]$Reason) {
    try { Invoke-DagileDesktop $Operation $desktop }
    catch {
        if ($_.Exception.Message -notlike "*$Reason*") { throw }
        return
    }
    throw "İşlem reddedilmeliydi. $Operation"
}

try {
    Copy-Item -LiteralPath "$PSScriptRoot/../../scripts/windows" -Destination $source -Recurse
    $scriptPath = (Get-Item -LiteralPath "$source/windows/desktop.ps1").FullName
    . $scriptPath

    if ($env:OS -eq 'Windows_NT') {
        Copy-Item -LiteralPath "$PSScriptRoot/../../dagile.cmd" -Destination $repo
        $ErrorActionPreference = 'Continue'
        $output = & "$repo\dagile.cmd" invalid 2>&1
        $ErrorActionPreference = 'Stop'
        Assert-True ($LASTEXITCODE -eq 1 -and "$output" -match 'install-local') 'CMD giriş noktası çalışmadı.'
        # Exercise Windows Forms, the icon and the Unicode Shell link implementation.
        $menu = New-DagileMenu
        try {
            Assert-True ($menu.AcceptButton.Text -eq 'Ajandayı Aç') 'Menü varsayılanı yanlış.'
            Assert-True ($menu.CancelButton.Text -eq 'Vazgeç') 'Vazgeç düğmesi bulunamadı.'
        } finally { $menu.Dispose() }
    } else {
        function Get-DagileShortcut($Path) {
            $link = [pscustomobject]@{
                TargetPath = ''; Arguments = ''; WorkingDirectory = ''; IconLocation = ''; Description = ''
            }
            if (Test-Path -LiteralPath $Path) {
                $link = Get-Content -LiteralPath $Path -Raw | ConvertFrom-Json
            }
            $link | Add-Member ScriptMethod Save {
                $this | ConvertTo-Json | Set-Content -LiteralPath $shortcut
            }
            return $link
        }
    }

    $trace = [Collections.Generic.List[string]]::new()
    $endpoint = 'npipe:////./pipe/dockerDesktopLinuxEngine'
    $engine = $null
    $existing = @()
    $running = @()
    $binding = '127.0.0.1:8181'
    $broken = $false
    function docker.exe {
        $script:LASTEXITCODE = 0
        $line = $args -join ' '
        $trace.Add($line)
        switch -Wildcard ($line) {
            'context inspect *' { return $endpoint }
            'info *' { return $script:engine }
            '* config --format json' { return '{"name":"dagile-test"}' }
            '* ps --all *' { return $existing }
            '* ps --status running *' { return $running }
            '* port web 80' { return $binding }
            '* up *' { if ($broken) { $script:LASTEXITCODE = 1 }; return }
            '* stop *' { return }
            default { throw "Beklenmeyen Docker komutu $line" }
        }
    }
    function Show-DagileMenu { return $choice }
    function Start-DockerDesktop {
        $trace.Add('start docker')
        $script:engine = 'linux'
    }
    function Start-Process($FilePath) { $trace.Add("open $FilePath") }
    function Invoke-WebRequest($Uri) {
        $trace.Add($Uri)
        if ($script:retry) {
            $script:retry = $false
            return @{ StatusCode = 503 }
        }
        return @{ StatusCode = 200 }
    }

    Assert-Rejected update 'Önce'
    Assert-Rejected refresh-launcher 'Önce'
    Invoke-DagileDesktop install $desktop
    $link = Get-DagileShortcut $shortcut
    Assert-True ($trace.Contains('start docker')) 'Docker Desktop açılmadı.'
    Assert-True ($link.Description -eq 'Dagile | standalone | dagile-test') 'Seçim kaydedilmedi.'
    $expected = '-File "{0}" launch' -f $scriptPath
    Assert-True ($link.Arguments.EndsWith($expected, [StringComparison]::OrdinalIgnoreCase)) "Kısayol yolu hatalı. Beklenen son bölüm [$expected], okunan [$($link.Arguments)]"
    Assert-True ($link.WorkingDirectory -eq $repo) "Çalışma klasörü hatalı. Beklenen [$repo], okunan [$($link.WorkingDirectory)]"
    $icon = (Get-Item -LiteralPath "$source/windows/Dagile.ico").FullName
    Assert-True ($link.IconLocation -eq $icon) "Simge yolu hatalı. Beklenen [$icon], okunan [$($link.IconLocation)]"
    Assert-True (($trace -match 'compose.standalone.yaml up .*--build$').Count -gt 0) 'Bağımsız kurulum eksik.'
    $existing = 'web', 'api', 'db'
    Assert-Rejected install-local 'Diğer veritabanı'
    $trace.Clear()
    $retry = $true
    Invoke-DagileDesktop launch $desktop
    Assert-True (($trace -match '--no-build --no-recreate --pull never').Count -gt 0) 'Başlatma komutu hatalı.'
    Assert-True (($trace -match '8181/health/ready$').Count -eq 2) 'Hazır olma kontrolü yinelenmedi.'
    Assert-True ($trace[-2] -eq 'http://127.0.0.1:8181/' -and $trace[-1] -eq 'open http://localhost:8181') 'Web kontrolü veya port hatalı.'
    $running = $existing
    $trace.Clear()
    $choice = 'open'
    Invoke-DagileDesktop launch $desktop
    Assert-True (-not ($trace -match ' up ')) 'Çalışan servisler yeniden başlatıldı.'
    $binding = '0.0.0.0:8181'
    Assert-Rejected launch '127.0.0.1'
    $binding = '127.0.0.1:8181'
    $trace.Clear()
    $choice = 'cancel'
    Invoke-DagileDesktop launch $desktop
    Assert-True (-not ($trace -match ' stop |^open | up ')) 'Vazgeç işlemi etkisiz.'
    $choice = 'stop'
    Invoke-DagileDesktop launch $desktop
    Assert-True ($trace[-1] -match ' stop web api db$') 'Bağımsız durdurma hatalı.'

    $existing = 'web', 'api'
    $running = $existing
    Assert-Rejected install 'Diğer veritabanı'
    Invoke-DagileDesktop install-local $desktop
    $broken = $true
    Assert-Rejected update 'Docker Compose'
    $broken = $false
    $trace.Clear()
    Invoke-DagileDesktop update $desktop
    Assert-True (($trace -match '-p dagile-test -f compose.yaml up .*--build$').Count -gt 0) 'Yerel güncelleme hatalı.'
    Invoke-DagileDesktop launch $desktop
    Assert-True ($trace[-1] -match ' stop web api$') 'Yerel PostgreSQL durdurulmamalı.'
    $engine = 'windows'
    Assert-Rejected launch 'Linux container'
    $endpoint = 'tcp://example.invalid:2375'
    Assert-Rejected launch 'yerel Linux'
    $trace.Clear()
    Invoke-DagileDesktop refresh-launcher $desktop
    Assert-True ((Get-DagileShortcut $shortcut).Description -eq 'Dagile | local | dagile-test') 'Seçim kayboldu.'
    Invoke-DagileDesktop uninstall $desktop
    Assert-True (-not (Test-Path -LiteralPath $shortcut)) 'Kısayol kaldırılmadı.'
    Assert-True ($trace.Count -eq 0) 'Yenileme ve kaldırma Docker çağırmamalı.'
    $foreign = Get-DagileShortcut $shortcut
    $foreign.TargetPath = "$env:SystemRoot\System32\cmd.exe"
    $foreign.Description = 'Başka uygulama'
    $foreign.Save()
    Assert-Rejected install 'bu repoya ait'
    Assert-Rejected uninstall 'bu repoya ait'
    Assert-True (Test-Path -LiteralPath $shortcut) 'Başka kısayol silindi.'
} finally {
    Remove-Item -LiteralPath $work -Recurse -Force
}

# Report success only after all assertions and cleanup. Otherwise GitHub Actions
# inherits the expected exit code 1 from the invalid CMD invocation.
Write-Host 'Windows başlatıcı testleri geçti.'
exit 0
