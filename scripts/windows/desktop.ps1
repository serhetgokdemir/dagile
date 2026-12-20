#requires -Version 5.1
param([string]$Action)

$ErrorActionPreference = 'Stop'
$repo = (Get-Item -LiteralPath "$PSScriptRoot/../..").FullName
$launcherArgs = '-NoLogo -NoProfile -STA -WindowStyle Hidden -ExecutionPolicy RemoteSigned -File "{0}" launch' -f [IO.Path]::GetFullPath($PSCommandPath)

function Get-DagileShortcut([string]$Path) {
    if (-not ('Dagile.WindowsShortcut' -as [type])) {
        Add-Type -LiteralPath "$PSScriptRoot/WindowsShortcut.cs"
    }
    return [Dagile.WindowsShortcut]::new($Path)
}

function Save-DagileShortcut($Link, $Mode, $Project) {
    $Link.TargetPath = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
    $Link.Arguments = $launcherArgs
    $Link.WorkingDirectory = $repo
    $Link.IconLocation = Join-Path $PSScriptRoot 'Dagile.ico'
    $Link.Description = "Dagile | $Mode | $Project"
    $Link.Save()
}

function New-DagileMenu {
    Add-Type -AssemblyName System.Windows.Forms
    $form = New-Object System.Windows.Forms.Form
    try {
        $form.Text = 'Dagile çalışıyor'
        $form.Icon = [System.Drawing.Icon]::new("$PSScriptRoot\Dagile.ico")
        $form.FormBorderStyle = 'FixedDialog'
        $form.StartPosition = 'CenterScreen'
        $form.MaximizeBox = $false
        $form.MinimizeBox = $false
        $form.AutoSize = $true
        $form.AutoSizeMode = 'GrowAndShrink'
        $form.TopMost = $true
        $row = New-Object System.Windows.Forms.FlowLayoutPanel
        $row.AutoSize = $true
        $row.WrapContents = $false
        $row.Padding = [System.Windows.Forms.Padding]::new(16)
        foreach ($label in 'Ajandayı Aç', 'Servisleri Durdur', 'Vazgeç') {
            $button = New-Object System.Windows.Forms.Button
            $button.Text = $label
            $button.AutoSize = $true
            $button.Padding = [System.Windows.Forms.Padding]::new(8)
            $row.Controls.Add($button)
        }
        $row.Controls[0].DialogResult = 'OK'
        $row.Controls[1].DialogResult = 'No'
        $row.Controls[2].DialogResult = 'Cancel'
        $form.AcceptButton = $row.Controls[0]
        $form.CancelButton = $row.Controls[2]
        $form.Controls.Add($row)
        return $form
    } catch {
        $form.Dispose()
        throw
    }
}

function Show-DagileMenu {
    $form = New-DagileMenu
    try {
        switch ($form.ShowDialog()) {
            'OK' { return 'open' }
            'No' { return 'stop' }
            default { return 'cancel' }
        }
    } finally { $form.Dispose() }
}

function Get-DockerEngine {
    # Windows PowerShell can surface redirected native stderr as an error record.
    $ErrorActionPreference = 'Continue'
    $engine = & docker.exe info --format '{{.OSType}}' 2>$null
    if ($LASTEXITCODE -eq 0) { return $engine }
}

function Start-DockerDesktop {
    $desktop = @(
        "$env:ProgramFiles\Docker\Docker\Docker Desktop.exe"
        "$env:LOCALAPPDATA\Programs\DockerDesktop\Docker Desktop.exe"
    ) | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
    if (-not $desktop) { throw 'Docker Desktop''ı aç ve yeniden dene.' }
    Start-Process -FilePath $desktop
}

function Wait-DockerDesktop {
    if (-not (Get-Command docker.exe -ErrorAction SilentlyContinue)) {
        throw 'Docker CLI bulunamadı. Docker Desktop kurulumunu ve PATH ayarını kontrol et.'
    }
    $endpoint = & docker.exe context inspect --format '{{.Endpoints.docker.Host}}'
    if ($LASTEXITCODE -ne 0 -or $endpoint -notmatch '^npipe:////\./pipe/') {
        throw 'Docker Desktop''ın yerel Linux bağlantısını seç.'
    }
    $engine = Get-DockerEngine
    if (-not $engine) {
        Start-DockerDesktop
        $deadline = (Get-Date).AddMinutes(2)
        do {
            Start-Sleep -Seconds 2
            $engine = Get-DockerEngine
        } until ($engine -or (Get-Date) -ge $deadline)
    }
    if (-not $engine) { throw 'Docker 2 dakika içinde hazır olmadı. Docker Desktop''ı kontrol et.' }
    if ($engine -ne 'linux') { throw 'Docker Desktop''ta Linux container modunu seç.' }
}

function Invoke-Compose([string[]]$Arguments) {
    & docker.exe compose @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw 'Docker Compose işlemi başarısız oldu. Docker Desktop günlüklerini, web portunu ve PostgreSQL bağlantısını kontrol et. Eksik imajlar için .\dagile.cmd update çalıştır.'
    }
}

function Wait-DagileWeb([string]$Binding) {
    $ProgressPreference = 'SilentlyContinue'
    if ($Binding -notmatch '^127\.0\.0\.1:([0-9]{1,5})$') {
        throw 'Dagile web portu yalnızca 127.0.0.1 üzerinde yayımlanmalı.'
    }
    $port = $Matches[1]
    $deadline = (Get-Date).AddSeconds(30)
    do {
        try {
            foreach ($path in '/health/ready', '/') {
                $response = Invoke-WebRequest -Uri "http://127.0.0.1:$port$path" -UseBasicParsing -TimeoutSec 4 -MaximumRedirection 0
                if ($response.StatusCode -ne 200) { throw 'Hazır değil' }
            }
            return "http://localhost:$port"
        } catch {
            Start-Sleep -Seconds 1
        }
    } while ((Get-Date) -lt $deadline)
    throw 'Dagile hazır olmadı. PostgreSQL bağlantısını ve Docker Desktop günlüklerini kontrol et.'
}

function Invoke-DagileDesktop([string]$Operation, [string]$DesktopDirectory) {
    if ($Operation -notin 'install', 'install-local', 'launch', 'update', 'refresh-launcher', 'uninstall') {
        throw 'Komutlar için install, install-local, update, refresh-launcher veya uninstall kullan.'
    }
    $shortcut = Join-Path $DesktopDirectory 'Dagile.lnk'
    $link = Get-DagileShortcut $shortcut
    $project = $null
    if (Test-Path -LiteralPath $shortcut) {
        if ($link.Arguments -ne $launcherArgs -or
            $link.Description -cnotmatch '^Dagile \| (local|standalone) \| ([a-z0-9][a-z0-9_-]*)$') {
            throw 'Masaüstündeki Dagile kısayolu bu repoya ait değil. Başka bir kısayolun üzerine yazılmadı.'
        }
        $mode = $Matches[1]
        $project = $Matches[2]
    } elseif ($Operation -notin 'install', 'install-local') {
        throw 'Önce .\dagile.cmd install veya .\dagile.cmd install-local çalıştır.'
    }

    switch ($Operation) {
        'install' { $mode = 'standalone' }
        'install-local' { $mode = 'local' }
        'refresh-launcher' {
            Save-DagileShortcut $link $mode $project
            Write-Host 'Dagile kısayolu yenilendi.'
            return
        }
        'uninstall' {
            Remove-Item -LiteralPath $shortcut
            Write-Host 'Kısayol kaldırıldı. Servisler ve notlar korundu.'
            return
        }
    }

    Wait-DockerDesktop
    $files = @('-f', 'compose.yaml')
    $services = @('web', 'api')
    if ($mode -eq 'standalone') {
        $files += '-f', 'compose.standalone.yaml'
        $services += 'db'
    }
    if (-not $project) {
        $config = Invoke-Compose ($files + @('config', '--format', 'json'))
        $project = (ConvertFrom-Json -InputObject ($config -join "`n")).name
        if ($project -cnotmatch '^[a-z0-9][a-z0-9_-]*$') { throw 'Compose proje adı okunamadı.' }
    }
    $compose = @('-p', $project) + $files
    $existing = @(Invoke-Compose ($compose + @('ps', '--all', '--services', '--orphans=true')))
    if (($mode -eq 'local' -and 'db' -in $existing) -or
        ($mode -eq 'standalone' -and 'api' -in $existing -and 'db' -notin $existing)) {
        throw 'Diğer veritabanı modu kurulu. Önce docker compose -f compose.yaml -f compose.standalone.yaml down çalıştır. Notlar modlar arasında taşınmaz.'
    }

    $up = $compose + @('up', '-d', '--wait', '--wait-timeout', '120')
    if ($Operation -eq 'launch') {
        $running = @(Invoke-Compose ($compose + @('ps', '--status', 'running', '--services')))
        if ('web' -in $running -and 'api' -in $running) {
            switch (Show-DagileMenu) {
                'cancel' { return }
                'stop' {
                    Invoke-Compose ($compose + 'stop' + $services)
                    return
                }
            }
        }
        if ($services | Where-Object { $_ -notin $running }) {
            Invoke-Compose ($up + @('--no-build', '--no-recreate', '--pull', 'never'))
        }
    } else {
        Invoke-Compose ($up + '--build')
    }

    $url = Wait-DagileWeb (Invoke-Compose ($compose + @('port', 'web', '80')))
    if ($Operation -eq 'launch') {
        Start-Process -FilePath $url
    } else {
        Save-DagileShortcut $link $mode $project
        Write-Host "Dagile hazır. Masaüstündeki Dagile kısayoluyla açabilirsin ($url)."
    }
}

# Tests dot-source this file and supply a temporary desktop.
if ($MyInvocation.InvocationName -ne '.') {
    try {
        Set-Location -LiteralPath $repo
        Invoke-DagileDesktop $Action ([Environment]::GetFolderPath('DesktopDirectory'))
    } catch {
        if ($Action -eq 'launch') {
            Add-Type -AssemblyName System.Windows.Forms
            [void][System.Windows.Forms.MessageBox]::Show($_.Exception.Message, 'Dagile', 'OK', 'Warning')
        } else {
            [Console]::Error.WriteLine($_.Exception.Message)
        }
        exit 1
    }
}
