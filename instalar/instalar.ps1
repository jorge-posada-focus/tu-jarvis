# Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
# Instalador de tu Jarvis para Windows (PowerShell 5.1).
# Cómo se corre, desde la carpeta del repo:
#   powershell -ExecutionPolicy Bypass -File instalar\instalar.ps1
#
# Es seguro correrlo otra vez: lo que ya está hecho no se repite ni se rompe.
# Hermes se instala aparte, dentro de .jarvis, y no toca otra instalación de Hermes que tengas.

$ErrorActionPreference = 'Stop'
Write-Host 'Tu Jarvis, creado por Jorge Posada (Focus), con ayuda de Claude.'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }
. "$PSScriptRoot\util.ps1"

$Repo = Split-Path -Parent $PSScriptRoot
$Datos = Join-Path $Repo '.jarvis'
$HermesHome = Join-Path $Datos 'hermes'
$CodigoHermes = Join-Path $Datos 'codigo'
$Notas = Join-Path $Datos 'notas'
$Run = Join-Path $Datos 'run'
$EnvRepo = Join-Path $Repo '.env'
$Plantilla = Join-Path $Repo 'hermes\SOUL.plantilla.md'
$TareaSeis = Join-Path $Repo 'hermes\tareas\00-seis-de-la-manana.md'
$UrlInstaladorHermes = 'https://hermes-agent.nousresearch.com/install.ps1'

# Hermes lee HERMES_HOME para saber dónde guardar su estado. Se fija aquí y en todos los scripts,
# para no tocar la carpeta de Hermes que la persona ya tuviera.
$env:HERMES_HOME = $HermesHome
$script:HermesExe = $null

function Paso([string]$titulo) {
    Write-Host ''
    Write-Host "== $titulo ==" -ForegroundColor Cyan
}

function Parar-Instalacion([string]$mensaje) {
    Write-Host ''
    Write-Host $mensaje -ForegroundColor Red
    Write-Host 'No se perdió nada: puedes corregir eso y volver a correr instalar.ps1.'
    exit 1
}

# Llama a hermes.exe por su ruta completa, sin depender del PATH.
# Con -silencioso no muestra la salida (se usa para comandos que llevan una clave).
function Ejecutar-Hermes([string[]]$argumentos, [string]$descripcion, [switch]$silencioso) {
    if ($silencioso) {
        & $script:HermesExe @argumentos | Out-Null
    }
    else {
        & $script:HermesExe @argumentos | Out-Host
    }
    if ($LASTEXITCODE -ne 0) {
        Parar-Instalacion ("Hermes no pudo: $descripcion. Para ver qué falta, corre: & '$script:HermesExe' doctor")
    }
}

# --- 1. Leer y revisar la configuración -------------------------------------------------

Paso '1 de 6: revisar tu .env'

if (-not (Test-Path -LiteralPath $EnvRepo)) {
    Parar-Instalacion ("No encuentro el archivo .env en $Repo. Copia .env.example a .env, llénalo y vuelve a correr el instalador.")
}

$valores = Leer-Env $EnvRepo
$revision = Revisar-Env $valores
foreach ($aviso in $revision.Avisos) { Write-Host "Aviso: $aviso" -ForegroundColor Yellow }
if ($revision.Errores.Count -gt 0) {
    Write-Host 'Revisa estos datos en .env:' -ForegroundColor Red
    foreach ($falla in $revision.Errores) { Write-Host " - $falla" -ForegroundColor Red }
    Parar-Instalacion 'Corrige el .env y vuelve a correr el instalador.'
}

if (-not $valores['API_SERVER_KEY']) {
    $claveNueva = Nueva-ClaveApi
    Poner-EnvValor $EnvRepo 'API_SERVER_KEY' $claveNueva
    $valores['API_SERVER_KEY'] = $claveNueva
    Write-Host 'Generé API_SERVER_KEY y la guardé en .env. Es una contraseña: no la compartas.'
}

$nombreJarvis = $valores['JARVIS_NOMBRE']
if (-not $nombreJarvis) { $nombreJarvis = 'Jarvis' }
$puertoHermes = Puerto-o-defecto $valores['API_SERVER_PORT'] 8642
$puertoPanel = Puerto-o-defecto $valores['PANEL_PUERTO'] 8765
Write-Host "Tu asistente: $nombreJarvis. Tu nombre: $($valores['TU_NOMBRE']). Zona: $($valores['JARVIS_ZONA_HORARIA']). Fase: $($valores['FASE'])."

# Los puertos tienen que estar libres antes de descargar nada. Si son nuestros (una instalación anterior
# que sigue corriendo), se permiten: el paso 3 los para.
$gatewayNuestro = Leer-Proceso (Join-Path $Run 'gateway.pid') @('hermes')
$panelNuestro = Leer-Proceso (Join-Path $Run 'panel.pid') @('node')
if (-not $gatewayNuestro -and (Puerto-Ocupado $puertoHermes)) {
    Parar-Instalacion "El puerto $puertoHermes (API de Hermes) ya lo usa otro programa. Cambia API_SERVER_PORT en .env (por ejemplo 8643) y vuelve a correr el instalador."
}
if (-not $panelNuestro -and (Puerto-Ocupado $puertoPanel)) {
    Parar-Instalacion "El puerto $puertoPanel (el panel) ya lo usa otro programa. En este tipo de PC suele ser otro servidor local. Cambia PANEL_PUERTO en .env (por ejemplo 8766) y vuelve a correr el instalador."
}

# --- 2. Node.js (lo usa el panel) --------------------------------------------------------

Paso '2 de 6: revisar Node.js'

$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
    Parar-Instalacion 'No encuentro Node.js. Instala la versión 18 o más desde nodejs.org y vuelve a correr el instalador.'
}
$versionNode = [int](& node -p "process.versions.node.split('.')[0]")
if ($versionNode -lt 18) {
    Parar-Instalacion "Tienes Node.js $versionNode. Hace falta la versión 18 o más."
}
Write-Host "Node.js $versionNode encontrado."

# --- 3. Hermes Agent ---------------------------------------------------------------------

Paso '3 de 6: Hermes Agent'

$script:HermesExe = Buscar-HermesExe $Datos
if ($script:HermesExe) {
    Write-Host "Hermes de tu Jarvis ya está instalado en $($script:HermesExe). No se descarga nada."
}
else {
    Write-Host ''
    Write-Host 'Hermes Agent no está instalado. Este paso DESCARGA software:' -ForegroundColor Yellow
    Write-Host "  - Desde: $UrlInstaladorHermes (instalador oficial de Nous Research)."
    Write-Host '  - El instalador oficial baja Git, Python, Node.js, pnpm, ripgrep y FFmpeg si no los tienes. Ocupa unos 3 GB en disco.'
    Write-Host "  - Lo instala aparte, en $CodigoHermes. Tus datos de Jarvis quedan en $HermesHome."
    Write-Host '  - AVISO: el instalador oficial agrega su carpeta bin al PATH de tu usuario. El PATH es la lista de carpetas donde Windows busca programas. Este instalador no depende de ese cambio: usa la ruta completa de hermes.exe.' -ForegroundColor Yellow
    Write-Host '  - No toca otra instalación de Hermes que ya tengas en el PC.'
    Write-Host ''
    $respuesta = Read-Host 'Escribe S y Enter para descargar e instalar, o cualquier otra cosa para cancelar'
    if ("$respuesta".Trim().ToUpper() -ne 'S') {
        Parar-Instalacion 'Cancelado. No se descargó nada.'
    }

    # El instalador oficial se guarda en un archivo temporal y corre en otro proceso de PowerShell,
    # para que un 'exit' suyo no cierre este instalador.
    $instalador = Invoke-RestMethod -Uri $UrlInstaladorHermes -UseBasicParsing
    $archivoInstalador = Join-Path ([System.IO.Path]::GetTempPath()) 'jarvis-instalar-hermes.ps1'
    [System.IO.File]::WriteAllText($archivoInstalador, $instalador, (New-Object System.Text.UTF8Encoding($true)))
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $archivoInstalador -NonInteractive -HermesHome $HermesHome -InstallDir $CodigoHermes -SkipSetup -SkipComputerUse
    if ($LASTEXITCODE -ne 0) {
        Parar-Instalacion 'El instalador oficial de Hermes terminó con error. Lee los mensajes de arriba y vuelve a correr este instalador.'
    }
    Remove-Item -LiteralPath $archivoInstalador -ErrorAction SilentlyContinue

    $script:HermesExe = Buscar-HermesExe $Datos
    if (-not $script:HermesExe) {
        Parar-Instalacion "El instalador de Hermes terminó, pero no encuentro hermes.exe en $HermesHome\bin ni en $CodigoHermes\bin. Anota esta carpeta y avísalo: queda en PENDIENTES.md."
    }
    Write-Host "Hermes instalado en $($script:HermesExe)."
}

# Si había un Jarvis corriendo de una instalación anterior, se detiene para que tome la nueva configuración.
& "$PSScriptRoot\parar.ps1" | Out-Host

# --- 4. Configurar Hermes ----------------------------------------------------------------

Paso '4 de 6: configurar Hermes para tu Jarvis'

# La API arranca sola con API_SERVER_KEY (confirmado con Hermes 0.23.6). No hace falta otra variable.
$envHermes = Join-Path $HermesHome '.env'
Poner-EnvValor $envHermes 'API_SERVER_HOST' '127.0.0.1'
Poner-EnvValor $envHermes 'API_SERVER_PORT' ([string]$puertoHermes)
Poner-EnvValor $envHermes 'API_SERVER_KEY' $valores['API_SERVER_KEY']
Poner-EnvValor $envHermes 'HERMES_TIMEZONE' $valores['JARVIS_ZONA_HORARIA']

# Telegram solo se activa con el token y el número de usuario. Si falta el número, no se activa:
# se quitan los datos de Telegram que pudiera tener Hermes de antes, y nunca se usa GATEWAY_ALLOW_ALL_USERS.
$telegram = Telegram-Activo $valores
if ($telegram) {
    Poner-EnvValor $envHermes 'TELEGRAM_BOT_TOKEN' $valores['TELEGRAM_BOT_TOKEN']
    Poner-EnvValor $envHermes 'TELEGRAM_ALLOWED_USERS' $valores['TELEGRAM_ALLOWED_USERS']
    Write-Host 'Telegram activado para tu usuario.'
}
else {
    Quitar-EnvValor $envHermes 'TELEGRAM_BOT_TOKEN'
    Quitar-EnvValor $envHermes 'TELEGRAM_ALLOWED_USERS'
    Write-Host 'Telegram no se activa en esta instalación (ver el aviso del paso 1).'
}
Write-Host 'Configuración de la API y la zona horaria escrita en la carpeta de Hermes.'

# El modelo y su clave se escriben con el comando de Hermes, sin preguntas.
# MODELO_ID es obligatorio: sin él, Hermes usa un modelo por defecto que este chat no puede usar.
$claveModelo = $valores['MODELO_CLAVE']
Ejecutar-Hermes @('config', 'set', 'model.default', $valores['MODELO_ID']) 'fijar el modelo'
Ejecutar-Hermes @('config', 'set', 'model.provider', $valores['MODELO_PROVEEDOR']) 'fijar el proveedor'
Ejecutar-Hermes @('config', 'set', 'model.api_key', $claveModelo) 'guardar la clave del modelo' -silencioso
if ($valores['MODELO_PROVEEDOR'] -eq 'openrouter') {
    Ejecutar-Hermes @('config', 'set', 'OPENROUTER_API_KEY', $claveModelo) 'guardar la clave de OpenRouter' -silencioso
}
Write-Host "Modelo fijado: $($valores['MODELO_ID']) (proveedor $($valores['MODELO_PROVEEDOR']))."

# Personalidad. Si ya había un SOUL.md distinto, se guarda una copia antes de reemplazarlo.
$archivoPendientes = Join-Path $Notas 'pendientes.md'
$archivoDiario = Join-Path $Notas 'diario.md'
$marcas = @{
    JARVIS_NOMBRE   = $nombreJarvis
    TU_NOMBRE       = $valores['TU_NOMBRE']
    RUTA_PENDIENTES = $archivoPendientes
    RUTA_DIARIO     = $archivoDiario
}
$soulNuevo = Expandir-Plantilla (Leer-Texto $Plantilla) $marcas
$soulDestino = Join-Path $HermesHome 'SOUL.md'
$soulActual = Leer-Texto $soulDestino
if ($soulActual -ne $soulNuevo) {
    if ($null -ne $soulActual) {
        $copia = $soulDestino + '.anterior-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
        Copy-Item -LiteralPath $soulDestino -Destination $copia
        Write-Host "Tu SOUL.md anterior quedó guardado en: $copia"
    }
    Escribir-Texto $soulDestino $soulNuevo
    Write-Host 'SOUL.md escrito con tu nombre.'
}
else {
    Write-Host 'SOUL.md ya estaba al día.'
}

# Confirmar acciones: Hermes pide tu permiso antes de que Composio envíe, borre o publique.
# Es un plugin, no una instrucción del SOUL: el modelo no puede saltárselo. Obligatorio.
$pluginOrigen = Join-Path $Repo 'hermes\plugins\confirmar-acciones'
$pluginDestino = Join-Path $HermesHome 'plugins\confirmar-acciones'
New-Item -ItemType Directory -Path $pluginDestino -Force | Out-Null
Copy-Item -LiteralPath (Join-Path $pluginOrigen 'plugin.yaml'), (Join-Path $pluginOrigen '__init__.py') -Destination $pluginDestino -Force
Ejecutar-Hermes @('plugins', 'enable', 'confirmar-acciones') 'activar la confirmación de acciones'
Write-Host 'Confirmación de acciones activada: Jarvis te pide permiso antes de enviar, borrar o publicar.'

# Pendientes y diario: solo se crean si no existen, para no borrar lo que Jarvis ya anotó.
if (-not (Test-Path -LiteralPath $archivoPendientes)) {
    Escribir-Texto $archivoPendientes "# Pendientes`n`nAquí anota Jarvis lo que queda por hacer. Cada línea: - [ ] tarea (fecha).`n"
}
if (-not (Test-Path -LiteralPath $archivoDiario)) {
    Escribir-Texto $archivoDiario "# Diario`n`n"
}
Write-Host "Notas listas en: $Notas"

# --- 5. Tarea de las 6:00 a. m. ----------------------------------------------------------

Paso '5 de 6: tarea de las 6:00 a. m.'

$entrega = 'local'
if ($telegram) { $entrega = 'telegram' }
$listaTareas = ''
try { $listaTareas = (& $script:HermesExe cron list 2>$null) | Out-String } catch { }
if ($listaTareas -match 'buenos-dias') {
    Write-Host 'La tarea buenos-dias ya existe. No se crea otra.'
}
else {
    $mensaje = Expandir-Plantilla (Leer-Mensaje $TareaSeis) $marcas
    Ejecutar-Hermes @('cron', 'create', '0 6 * * *', $mensaje, '--deliver', $entrega, '--name', 'buenos-dias') 'crear la tarea de las 6:00'
    Write-Host "Tarea de las 6:00 a. m. creada, con entrega a $entrega."
}
if (-not $telegram) {
    Write-Host 'Aviso: sin Telegram, la tarea corre con entrega local. Todavía no sabemos dónde queda lo que dice, así que no te llega a ningún lado visible (ver PENDIENTES.md).' -ForegroundColor Yellow
}
Write-Host 'Recuerda: la tarea de las 6:00 solo corre si el computador está encendido y sin suspensión a esa hora.' -ForegroundColor Yellow

# --- 6. Arrancar -------------------------------------------------------------------------

Paso '6 de 6: arrancar tu Jarvis'

& "$PSScriptRoot\iniciar.ps1"
if ($LASTEXITCODE -ne 0) { exit 1 }

Write-Host ''
Write-Host 'Instalación terminada.' -ForegroundColor Green
Write-Host "Panel: http://localhost:$puertoPanel"
if ($telegram) {
    Write-Host 'Telegram: escribe /sethome en el chat con tu bot para que ahí lleguen las tareas (pendiente de prueba en Hermes 0.23.6).'
}
Write-Host 'Para parar todo: instalar\parar.ps1. Para volver a arrancar: instalar\iniciar.ps1.'
exit 0
