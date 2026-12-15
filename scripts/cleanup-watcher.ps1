# Corre oculto mientras la app está abierta. Cuando la ventana de start-local.bat se
# cierra (aunque sea con la X), detiene la app y elimina sus contenedores e imágenes.
param(
    [Parameter(Mandatory = $true)][int]$ParentPid,
    [Parameter(Mandatory = $true)][string]$ProjectDir
)

Wait-Process -Id $ParentPid -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2   # deja terminar la limpieza normal si ya estaba en curso

Set-Location $ProjectDir
# Idempotente: si la limpieza normal ya se hizo, no hace nada.
docker compose down --rmi local --remove-orphans *> $null
