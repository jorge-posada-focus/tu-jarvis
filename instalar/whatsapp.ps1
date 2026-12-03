# Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
# Conecta tu Jarvis a WhatsApp con el puente de Hermes (Baileys, librería no oficial).
# Cómo se corre, desde la carpeta del repo:
#   powershell -ExecutionPolicy Bypass -File instalar\whatsapp.ps1
# Se abre una página con un código QR. Lo escaneas desde WhatsApp (Dispositivos vinculados).
# Al terminar, el script deja la configuración lista y reinicia tu Jarvis solo.
# Opciones en .env: WHATSAPP_MODO (autochat o bot, por defecto autochat) y WHATSAPP_NUMERO
# (solo para el modo bot: tu número personal, con código de país y sin +).

$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }
. "$PSScriptRoot\util.ps1"

$Repo = Split-Path -Parent $PSScriptRoot
$Datos = Join-Path $Repo '.jarvis'
$HermesHome = Join-Path $Datos 'hermes'
$Puente = Join-Path $Datos 'codigo\scripts\whatsapp-bridge'
$Sesion = Join-Path $HermesHome 'platforms\whatsapp\session'
$Pagina = Join-Path $Datos 'whatsapp-qr.html'
$envHermes = Join-Path $HermesHome '.env'
$env:HERMES_HOME = $HermesHome

$valores = Leer-Env (Join-Path $Repo '.env')
$modo = if ($valores['WHATSAPP_MODO'] -eq 'bot') { 'bot' } else { 'self-chat' }
$numero = ([string]$valores['WHATSAPP_NUMERO']) -replace '\D', ''

if (-not (Test-Path -LiteralPath (Join-Path $Puente 'bridge.js'))) {
    Write-Host 'No encuentro el puente de WhatsApp de Hermes. Corre primero instalar.ps1.' -ForegroundColor Red
    exit 1
}
if ($modo -eq 'bot' -and -not $numero) {
    Write-Host 'Modo bot: pon en .env WHATSAPP_NUMERO con tu número personal (con código de país, sin +) y vuelve a correr esto.' -ForegroundColor Red
    exit 1
}
$node = Get-Command node -ErrorAction SilentlyContinue
$npm = Get-Command npm -ErrorAction SilentlyContinue
if (-not $node -or -not $npm) {
    Write-Host 'Falta Node.js (18 o más). Instálalo desde nodejs.org y vuelve a intentar.' -ForegroundColor Red
    exit 1
}

if (-not (Test-Path -LiteralPath (Join-Path $Puente 'node_modules'))) {
    Write-Host 'Instalando las piezas del puente de WhatsApp (una sola vez, puede tardar unos minutos)...'
    Push-Location $Puente
    try { & $npm.Source install --no-fund --no-audit --progress=false | Out-Null } finally { Pop-Location }
    if ($LASTEXITCODE -ne 0) {
        Write-Host 'No se pudieron instalar las piezas del puente. Revisa tu conexión y vuelve a intentar.' -ForegroundColor Red
        exit 1
    }
}

Write-Host 'Abriendo el código QR en tu navegador. Escanéalo desde WhatsApp: Ajustes, Dispositivos vinculados, Vincular un dispositivo.'
if ($modo -eq 'bot') { Write-Host 'Modo bot: escanéalo con el WhatsApp del número que será el de tu Jarvis, no el tuyo personal.' }
$salida = & $node.Source (Join-Path $PSScriptRoot 'whatsapp-qr.mjs') $Puente $Sesion $Pagina
$linea = $salida | Where-Object { $_ -like 'CONECTADO *' } | Select-Object -Last 1
if (-not $linea) {
    Write-Host 'No se llegó a vincular (el código vence en 5 minutos o se cerró). Vuelve a correr este script.' -ForegroundColor Red
    exit 1
}
$conectado = ($linea -replace 'CONECTADO\s*', '').Trim()

# En autochat el número que acaba de vincularse es el tuyo; en modo bot, el permitido es el de .env.
$permitido = if ($modo -eq 'bot') { $numero } else { $conectado }
if (-not $permitido) {
    Write-Host 'WhatsApp se vinculó, pero no pude leer tu número. Pon WHATSAPP_NUMERO en .env y vuelve a correr esto.' -ForegroundColor Red
    exit 1
}
Poner-EnvValor $envHermes 'WHATSAPP_ENABLED' 'true'
Poner-EnvValor $envHermes 'WHATSAPP_MODE' $modo
Poner-EnvValor $envHermes 'WHATSAPP_ALLOWED_USERS' $permitido
Write-Host "WhatsApp vinculado. Solo contestará al número $permitido."

Write-Host 'Reiniciando tu Jarvis para que lea WhatsApp (el panel se recarga en unos segundos)...'
# Aparte y con una espera, para que esto funcione también cuando lo corre el propio Jarvis.
$reinicio = "Start-Sleep 6; & '$PSScriptRoot\parar.ps1'; & '$PSScriptRoot\iniciar.ps1'"
Start-Process powershell.exe -WindowStyle Hidden -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', $reinicio)
if ($modo -eq 'bot') { Write-Host 'Escríbele a ese número desde tu WhatsApp personal.' }
else { Write-Host 'Abre WhatsApp, entra al chat contigo mismo (Mensajes para mí) y escríbele a tu Jarvis ahí.' }
exit 0
