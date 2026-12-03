# Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
# Para tu Jarvis: el panel y el gateway de Hermes. No borra nada.
# Cómo se corre, desde la carpeta del repo:
#   powershell -ExecutionPolicy Bypass -File instalar\parar.ps1
# Si ya estaba parado, no pasa nada. Hermes y el panel corren ocultos: esto es la forma de cerrarlos.

$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }
. "$PSScriptRoot\util.ps1"

$Repo = Split-Path -Parent $PSScriptRoot
$Datos = Join-Path $Repo '.jarvis'
$HermesHome = Join-Path $Datos 'hermes'
$Run = Join-Path $Datos 'run'
$env:HERMES_HOME = $HermesHome

# Primero, la forma oficial de parar el gateway (solo para este HERMES_HOME).
$hermesExe = Buscar-HermesExe $Datos
if ($hermesExe -and (Test-Path -LiteralPath $HermesHome)) {
    try { & $hermesExe gateway stop --yes 2>$null | Out-Host } catch { }
}

# Después, lo que quedó con su PID, por si el comando oficial no lo paró.
$pidGateway = Join-Path $Run 'gateway.pid'
$gateway = Leer-Proceso $pidGateway @('hermes')
if ($gateway) {
    Parar-Arbol $gateway.Id
    Write-Host 'Gateway de Hermes parado.'
}
Remove-Item -LiteralPath $pidGateway -ErrorAction SilentlyContinue

$pidPanel = Join-Path $Run 'panel.pid'
$panel = Leer-Proceso $pidPanel @('node')
if ($panel) {
    Parar-Arbol $panel.Id
    Write-Host 'Panel parado.'
}
Remove-Item -LiteralPath $pidPanel -ErrorAction SilentlyContinue

Write-Host 'Listo. Tu Jarvis está parado. Para volver a arrancarlo: instalar\iniciar.ps1'
exit 0
