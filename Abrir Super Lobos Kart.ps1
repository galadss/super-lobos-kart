$ErrorActionPreference = 'Stop'
$projectRoot = $PSScriptRoot

function Test-SuperLobosGameReady {
    param([int]$Port)
    try {
        $page = Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:$Port/" -TimeoutSec 1
        return $page.StatusCode -eq 200 -and
            $page.Content -match '<title>Super Lobos Kart</title>' -and
            $page.Content -match '/src/main.js'
    } catch {
        return $false
    }
}

function Test-SuperLobosPortAvailable {
    param([int]$Port)
    $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $Port)
    try {
        $listener.Start()
        return $true
    } catch {
        return $false
    } finally {
        $listener.Stop()
    }
}

try {
    $freePort = $null
    foreach ($port in 5173..5192) {
        if (Test-SuperLobosPortAvailable $port) {
            if ($null -eq $freePort) { $freePort = $port }
        } elseif (Test-SuperLobosGameReady $port) {
            Start-Process "http://127.0.0.1:$port/"
            exit 0
        }
    }
    if ($null -eq $freePort) { throw 'Nenhuma porta local disponivel para iniciar o jogo.' }

    $node = Get-Command node.exe -ErrorAction SilentlyContinue
    if (-not $node) { throw 'Instale o Node.js para abrir o jogo.' }
    $viteEntry = Join-Path $projectRoot 'node_modules\vite\bin\vite.js'
    if (-not (Test-Path -LiteralPath $viteEntry)) {
        $npm = Get-Command npm.cmd -ErrorAction SilentlyContinue
        if (-not $npm) { throw 'O npm nao foi encontrado. Reinstale o Node.js.' }
        Write-Host 'Preparando os arquivos do jogo...'
        Push-Location $projectRoot
        try {
            & $npm.Source ci
            if ($LASTEXITCODE -ne 0) { throw 'Falha ao preparar os arquivos do jogo.' }
        } finally {
            Pop-Location
        }
    }

    $logRoot = Join-Path ([System.IO.Path]::GetTempPath()) 'SuperLobosKart'
    New-Item -ItemType Directory -Path $logRoot -Force | Out-Null
    $serverSettings = @{
        FilePath = $node.Source
        ArgumentList = ('"{0}" --host 127.0.0.1 --port {1} --strictPort' -f $viteEntry, $freePort)
        WorkingDirectory = $projectRoot
        WindowStyle = 'Hidden'
        PassThru = $true
        RedirectStandardOutput = (Join-Path $logRoot 'server-out.log')
        RedirectStandardError = (Join-Path $logRoot 'server-error.log')
    }
    $server = Start-Process @serverSettings
    for ($attempt = 0; $attempt -lt 60; $attempt++) {
        Start-Sleep -Milliseconds 500
        if (Test-SuperLobosGameReady $freePort) {
            Start-Process "http://127.0.0.1:$freePort/"
            exit 0
        }
        if ($server.HasExited) { break }
    }
    throw "Nao foi possivel iniciar o jogo. Consulte os logs em $logRoot."
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
}
