# Inicia Estudia Ya con Docker Compose y lo limpia todo al terminar.
# Lo ejecuta start-local.bat; compatible con Windows PowerShell 5.1 y PowerShell 7.

$ErrorActionPreference = 'Continue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$ProjectDir = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectDir

function Write-Step($msg) { Write-Host "`n> $msg" -ForegroundColor Cyan }
function Write-Ok($msg) { Write-Host "  $msg" -ForegroundColor Green }
function Write-Warn($msg) { Write-Host "  $msg" -ForegroundColor Yellow }

function Test-DockerReady {
    docker info *> $null
    return ($LASTEXITCODE -eq 0)
}

function Test-PortFree([int]$port) {
    # Un puerto está libre si se puede abrir en todas las interfaces (como lo hace Docker).
    foreach ($ip in @([System.Net.IPAddress]::Any, [System.Net.IPAddress]::Loopback)) {
        $listener = New-Object System.Net.Sockets.TcpListener($ip, $port)
        try { $listener.Start() } catch { return $false } finally { try { $listener.Stop() } catch {} }
    }
    return $true
}

function Get-EnvValue([string]$name, [string]$default) {
    if (Test-Path '.env') {
        $line = Get-Content '.env' | Where-Object { $_ -match "^\s*$name\s*=" } | Select-Object -First 1
        if ($line) {
            $value = ($line -split '=', 2)[1].Trim().Trim('"').Trim("'")
            if ($value) { return $value }
        }
    }
    return $default
}

function Stop-App {
    Write-Step 'Deteniendo la aplicación y eliminando contenedores e imágenes...'
    docker compose down --rmi local --remove-orphans
    Write-Ok 'Listo. Tu progreso de estudio se conserva para la próxima vez.'
}

Write-Host '==============================================' -ForegroundColor Cyan
Write-Host '   Estudia Ya' -ForegroundColor Cyan
Write-Host '==============================================' -ForegroundColor Cyan

# 1. Docker disponible
Write-Step 'Verificando Docker...'
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Host '  Docker no está instalado. Instala Docker Desktop: https://www.docker.com/products/docker-desktop/' -ForegroundColor Red
    exit 1
}
if (-not (Test-DockerReady)) {
    $desktop = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'
    if (Test-Path $desktop) {
        Write-Warn 'Docker Desktop no está corriendo; iniciándolo...'
        Start-Process $desktop
        $deadline = (Get-Date).AddMinutes(3)
        while (-not (Test-DockerReady) -and (Get-Date) -lt $deadline) { Start-Sleep -Seconds 3 }
    }
    if (-not (Test-DockerReady)) {
        Write-Host '  Docker no responde. Abre Docker Desktop y vuelve a ejecutar start-local.bat.' -ForegroundColor Red
        exit 1
    }
}
Write-Ok 'Docker listo.'

# 2. Archivo .env local (no versionado)
if (-not (Test-Path '.env')) {
    Copy-Item '.env.example' '.env'
    Write-Warn 'Se creó .env desde .env.example. Pon tu ANTHROPIC_API_KEY ahí para generar preguntas con IA.'
}
if (-not (Get-EnvValue 'ANTHROPIC_API_KEY' '')) {
    Write-Warn 'Sin ANTHROPIC_API_KEY en .env: podrás estudiar e importar bancos JSON, pero no generar preguntas desde documentos.'
}

# 3. Limpia restos de una ejecución anterior que no se cerró bien
docker compose down --remove-orphans *> $null

# 4. Puerto libre
$preferred = [int](Get-EnvValue 'APP_PORT' '4200')
$port = $preferred
while (-not (Test-PortFree $port)) {
    $port++
    if ($port -gt $preferred + 100) {
        Write-Host "  No se encontró un puerto libre entre $preferred y $port." -ForegroundColor Red
        exit 1
    }
}
if ($port -ne $preferred) { Write-Warn "El puerto $preferred está ocupado; se usará el puerto $port." }
$env:APP_PORT = "$port"   # tiene prioridad sobre el valor de .env
$url = "http://localhost:$port"

# 5. Vigilante: si se cierra la ventana, limpia igual (corre oculto, fuera de esta consola)
$watcher = Join-Path $PSScriptRoot 'cleanup-watcher.ps1'
Start-Process powershell -WindowStyle Hidden -ArgumentList @(
    '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$watcher`"",
    '-ParentPid', $PID, '-ProjectDir', "`"$ProjectDir`""
) | Out-Null

$failed = $false
try {
    # 6. Construir e iniciar
    Write-Step 'Construyendo e iniciando backend y frontend (la primera vez tarda unos minutos)...'
    docker compose up -d --build
    if ($LASTEXITCODE -ne 0) { throw 'docker compose up falló.' }

    # 7. Esperar a que la API responda
    Write-Step 'Esperando a que la aplicación esté lista...'
    $ready = $false
    $deadline = (Get-Date).AddMinutes(3)
    while (-not $ready -and (Get-Date) -lt $deadline) {
        try {
            $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 "$url/api/config"
            $ready = ($r.StatusCode -eq 200)
        } catch { Start-Sleep -Seconds 2 }
    }
    if (-not $ready) {
        docker compose logs --tail 40 backend
        throw 'La aplicación no respondió a tiempo.'
    }

    Write-Host ''
    Write-Host '==============================================' -ForegroundColor Green
    Write-Host "   Estudia Ya está lista en $url" -ForegroundColor Green
    Write-Host '==============================================' -ForegroundColor Green
    Write-Host '   Presiona Q (o Ctrl+C, o cierra esta ventana) para detenerla.'
    Write-Host ''
    Start-Process $url

    # 8. Mantener viva hasta que el usuario la detenga o se caiga un contenedor
    while ($true) {
        $pressedQ = $false
        try {
            if ([Console]::KeyAvailable) { $pressedQ = ([Console]::ReadKey($true).Key -eq 'Q') }
        } catch { }   # sin consola interactiva: solo Ctrl+C o cerrar la ventana
        if ($pressedQ) { break }
        $running = @(docker compose ps --status running -q 2>$null)
        if ($running.Count -lt 2) {
            Write-Warn 'Un contenedor se detuvo inesperadamente. Últimos logs:'
            docker compose logs --tail 40
            break
        }
        Start-Sleep -Seconds 2
    }
}
catch {
    Write-Host "  $_" -ForegroundColor Red
    $failed = $true
}
finally {
    Stop-App
}
if ($failed) { exit 1 }
exit 0
