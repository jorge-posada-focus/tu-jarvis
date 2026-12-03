# Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
# Arranca tu Jarvis: el gateway de Hermes y el panel. Abre el panel en el navegador.
# Cómo se corre, desde la carpeta del repo:
#   powershell -ExecutionPolicy Bypass -File instalar\iniciar.ps1
# Los dos corren ocultos, en segundo plano. Para cerrarlos, usa instalar\parar.ps1.
# Si ya están corriendo, no hace nada más que avisarlo.

$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }
. "$PSScriptRoot\util.ps1"

$Repo = Split-Path -Parent $PSScriptRoot
$EnvRepo = Join-Path $Repo '.env'
$Datos = Join-Path $Repo '.jarvis'
$HermesHome = Join-Path $Datos 'hermes'
$Run = Join-Path $Datos 'run'
$Logs = Join-Path $Datos 'logs'
$env:HERMES_HOME = $HermesHome

New-Item -ItemType Directory -Path $Run -Force | Out-Null
New-Item -ItemType Directory -Path $Logs -Force | Out-Null

if (-not (Test-Path -LiteralPath $EnvRepo)) {
    Write-Host "No encuentro .env en $Repo. Corre primero instalar.ps1." -ForegroundColor Red
    exit 1
}
$valores = Leer-Env $EnvRepo
$puertoHermes = Puerto-o-defecto $valores['API_SERVER_PORT'] 8642
$puertoPanel = Puerto-o-defecto $valores['PANEL_PUERTO'] 8765

$hermesExe = Buscar-HermesExe $Datos
if (-not $hermesExe) {
    Write-Host 'No encuentro hermes.exe de tu Jarvis. Corre primero instalar.ps1.' -ForegroundColor Red
    exit 1
}
if (-not (Test-Path -LiteralPath (Join-Path $HermesHome '.env'))) {
    Write-Host "No hay configuración de Hermes en $HermesHome. Corre primero instalar.ps1." -ForegroundColor Red
    exit 1
}

# --- Gateway de Hermes (la API que usa el panel) -----------------------------------------

$pidGateway = Join-Path $Run 'gateway.pid'
$logGateway = Join-Path $Logs 'gateway.log'
$errorGateway = Join-Path $Logs 'gateway.error.log'
$urlSaludHermes = "http://127.0.0.1:$puertoHermes/health"
$gatewayNuestro = Leer-Proceso $pidGateway @('hermes')

if ($gatewayNuestro -and (Probar-Url $urlSaludHermes)) {
    Write-Host 'Hermes ya está en marcha.'
}
elseif (-not $gatewayNuestro -and (Puerto-Ocupado $puertoHermes)) {
    Write-Host "El puerto $puertoHermes ya lo usa otro programa. Cambia API_SERVER_PORT en .env (por ejemplo 8643) y vuelve a intentar." -ForegroundColor Red
    exit 1
}
else {
    if ($gatewayNuestro) { Parar-Arbol $gatewayNuestro.Id }

    $proceso = Start-Process -FilePath $hermesExe -ArgumentList @('gateway', 'run') -WorkingDirectory $Repo `
        -WindowStyle Hidden -PassThru -RedirectStandardOutput $logGateway -RedirectStandardError $errorGateway
    Escribir-Texto $pidGateway ([string]$proceso.Id)
    Write-Host 'Gateway de Hermes arrancando en segundo plano.'
    Write-Host 'La primera vez tarda entre 45 y 60 segundos en abrir el puerto. Es normal. Esperando hasta 2 minutos...'

    if (-not (Esperar-Url $urlSaludHermes 120)) {
        Write-Host "Hermes no respondió en 2 minutos en $urlSaludHermes." -ForegroundColor Red
        Write-Host "Mira los últimos mensajes en: $errorGateway y $logGateway"
        Write-Host "Después revisa con: & '$hermesExe' doctor (ver docs\08-errores-comunes.md)."
        exit 1
    }
    Write-Host 'Hermes respondió.'
}

# --- Panel ---------------------------------------------------------------------------------

$servidorPanel = Join-Path $Repo 'panel\server.mjs'
if (-not (Test-Path -LiteralPath $servidorPanel)) {
    Write-Host "No encuentro panel\server.mjs dentro de $Repo. Revisa que copiaste el repo completo." -ForegroundColor Red
    exit 1
}
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
    Write-Host 'No encuentro Node.js. Instala la versión 18 o más y vuelve a intentar.' -ForegroundColor Red
    exit 1
}

$pidPanel = Join-Path $Run 'panel.pid'
$logPanel = Join-Path $Logs 'panel.log'
$errorPanel = Join-Path $Logs 'panel.error.log'
$urlPanel = "http://127.0.0.1:$puertoPanel/"
$panelNuestro = Leer-Proceso $pidPanel @('node')

if ($panelNuestro -and (Probar-Url $urlPanel)) {
    Write-Host 'El panel ya está en marcha.'
}
elseif (-not $panelNuestro -and (Puerto-Ocupado $puertoPanel)) {
    Write-Host "El puerto $puertoPanel ya lo usa otro programa. Cambia PANEL_PUERTO en .env (por ejemplo 8766) y vuelve a intentar." -ForegroundColor Red
    exit 1
}
else {
    if ($panelNuestro) { Parar-Arbol $panelNuestro.Id }
    $proceso = Start-Process -FilePath $node.Source -ArgumentList @('panel/server.mjs') -WorkingDirectory $Repo `
        -WindowStyle Hidden -PassThru -RedirectStandardOutput $logPanel -RedirectStandardError $errorPanel
    Escribir-Texto $pidPanel ([string]$proceso.Id)
    if (-not (Esperar-Url $urlPanel 30)) {
        Write-Host "El panel no respondió en 30 segundos en $urlPanel." -ForegroundColor Red
        Write-Host "Mira: $errorPanel"
        exit 1
    }
    Write-Host 'Panel listo.'
}

Start-Process "http://localhost:$puertoPanel/"
Write-Host ''
Write-Host "Tu panel: http://localhost:$puertoPanel (se abrió en el navegador)." -ForegroundColor Green
Write-Host 'Hermes y el panel corren ocultos, en segundo plano. No hay ventanas que cerrar.'
Write-Host 'Para cerrarlos, usa instalar\parar.ps1. No hace falta pulsar Ctrl+C.'
exit 0
