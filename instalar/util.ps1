# Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
# Funciones compartidas de los scripts de Windows (PowerShell 5.1).
# Se cargan con:  . "$PSScriptRoot\util.ps1"
# Al cargarse no hacen nada más que definir funciones.
#
# Reglas de texto:
#   - Lo que se lee (.env, plantillas) se lee como UTF-8, con o sin BOM.
#   - Lo que se escribe (.env de Hermes, SOUL.md, notas) se escribe como UTF-8 SIN BOM.

$script:Utf8SinBom = New-Object System.Text.UTF8Encoding($false)

function Leer-Texto([string]$ruta) {
    if (-not (Test-Path -LiteralPath $ruta)) { return $null }
    return [System.IO.File]::ReadAllText($ruta, [System.Text.Encoding]::UTF8)
}

function Escribir-Texto([string]$ruta, [string]$texto) {
    $carpeta = Split-Path -Parent $ruta
    if ($carpeta -and -not (Test-Path -LiteralPath $carpeta)) {
        New-Item -ItemType Directory -Path $carpeta -Force | Out-Null
    }
    [System.IO.File]::WriteAllText($ruta, $texto, $script:Utf8SinBom)
}

# Devuelve un hashtable con las variables del .env. Si una clave aparece dos veces, gana la última.
function Leer-Env([string]$ruta) {
    $valores = @{}
    $texto = Leer-Texto $ruta
    if ($null -eq $texto) { return $valores }
    foreach ($linea in ($texto -split "`r?`n")) {
        if ($linea -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$') {
            $clave = $matches[1]
            $valor = $matches[2]
            if ($valor.Length -ge 2 -and (($valor.StartsWith('"') -and $valor.EndsWith('"')) -or ($valor.StartsWith("'") -and $valor.EndsWith("'")))) {
                $valor = $valor.Substring(1, $valor.Length - 2)
            }
            $valores[$clave] = $valor
        }
    }
    return $valores
}

# Pone CLAVE=valor en el archivo: reemplaza la línea si existe (todas las repetidas se unen en una),
# o la agrega al final. Conserva los comentarios y el resto de las líneas.
function Poner-EnvValor([string]$ruta, [string]$clave, [string]$valor) {
    $texto = Leer-Texto $ruta
    if ($null -eq $texto) { $texto = '' }
    $fin = "`n"
    if ($texto.Contains("`r`n")) { $fin = "`r`n" }
    $partes = @()
    if ($texto -ne '') { $partes = $texto -split "`r?`n" }
    $lineas = New-Object System.Collections.ArrayList
    $puesta = $false
    $patron = '^\s*' + [regex]::Escape($clave) + '\s*='
    foreach ($linea in $partes) {
        if ($linea -match $patron) {
            if (-not $puesta) {
                [void]$lineas.Add("$clave=$valor")
                $puesta = $true
            }
        }
        else {
            [void]$lineas.Add($linea)
        }
    }
    if (-not $puesta) { [void]$lineas.Add("$clave=$valor") }
    $cuerpo = ($lineas -join $fin).TrimEnd("`r", "`n")
    Escribir-Texto $ruta ($cuerpo + $fin)
}

# Reemplaza {{NOMBRE}} por su valor. Si queda algún marcador sin reemplazar, lanza error.
function Expandir-Plantilla([string]$texto, [hashtable]$marcas) {
    foreach ($nombre in $marcas.Keys) {
        $texto = $texto.Replace('{{' + $nombre + '}}', [string]$marcas[$nombre])
    }
    $resto = [regex]::Matches($texto, '\{\{[A-Z_]+\}\}')
    if ($resto.Count -gt 0) {
        throw ("La plantilla tiene un marcador sin valor: " + $resto[0].Value)
    }
    return $texto
}

# Clave de 48 caracteres hexadecimales (24 bytes aleatorios).
function Nueva-ClaveApi {
    $bytes = New-Object byte[] 24
    $generador = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $generador.GetBytes($bytes)
    $generador.Dispose()
    return ([System.BitConverter]::ToString($bytes)).Replace('-', '').ToLower()
}

function Probar-Url([string]$url) {
    try {
        $respuesta = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 3
        return ($respuesta.StatusCode -eq 200)
    }
    catch {
        return $false
    }
}

function Esperar-Url([string]$url, [int]$segundos) {
    $limite = (Get-Date).AddSeconds($segundos)
    while ((Get-Date) -lt $limite) {
        if (Probar-Url $url) { return $true }
        Start-Sleep -Seconds 2
    }
    return $false
}

# Devuelve el proceso de un archivo de PID si sigue vivo y su nombre es uno de los esperados. Si no, $null.
function Leer-Proceso([string]$ruta, [string[]]$nombres) {
    $texto = Leer-Texto $ruta
    if ($null -eq $texto) { return $null }
    $numero = 0
    if (-not [int]::TryParse($texto.Trim(), [ref]$numero)) { return $null }
    $proceso = Get-Process -Id $numero -ErrorAction SilentlyContinue
    if ($null -eq $proceso) { return $null }
    if ($nombres -notcontains $proceso.ProcessName) { return $null }
    return $proceso
}

# Mata un proceso y sus hijos (el lanzador de Hermes puede tener hijos).
function Parar-Arbol([int]$numero) {
    try { & taskkill.exe /T /F /PID $numero 2>$null | Out-Null } catch { }
}

# Lee el mensaje de una tarea: todo lo que va después del encabezado "## Mensaje para Hermes",
# hasta el siguiente encabezado. Se devuelve en una sola línea, sin comillas dobles.
function Leer-Mensaje([string]$ruta) {
    $texto = Leer-Texto $ruta
    if ($null -eq $texto) { throw ("No encuentro la tarea: " + $ruta) }
    $lineas = $texto -split "`r?`n"
    $dentro = $false
    $partes = New-Object System.Collections.ArrayList
    foreach ($linea in $lineas) {
        if ($linea -match '^##\s+Mensaje para Hermes\s*$') { $dentro = $true; continue }
        if ($dentro -and $linea -match '^##\s') { break }
        if ($dentro -and $linea.Trim() -ne '') { [void]$partes.Add($linea.Trim()) }
    }
    if ($partes.Count -eq 0) { throw ("La tarea no tiene la sección '## Mensaje para Hermes': " + $ruta) }
    return (($partes -join ' ') -replace '"', '')
}

# Revisa la configuración. Devuelve @{ Errores = ...; Avisos = ... }. No cambia nada.
function Revisar-Env([hashtable]$v) {
    $errores = New-Object System.Collections.ArrayList
    $avisos = New-Object System.Collections.ArrayList

    if (-not $v['TU_NOMBRE']) { [void]$errores.Add('TU_NOMBRE está vacío. Pon tu nombre.') }

    $zona = $v['JARVIS_ZONA_HORARIA']
    if (-not $zona) {
        [void]$errores.Add('JARVIS_ZONA_HORARIA está vacía. Pon tu zona, por ejemplo America/Bogota.')
    }
    elseif ($zona -notmatch '^[A-Za-z]+(/[A-Za-z0-9_+\-]+)+$') {
        [void]$errores.Add('JARVIS_ZONA_HORARIA no tiene forma de zona horaria. Usa Continente/Ciudad, por ejemplo America/Bogota.')
    }

    $fase = $v['FASE']
    if ($fase -ne '1' -and $fase -ne '2') {
        [void]$errores.Add('FASE debe ser 1 o 2. La fase 3 no se instala desde aquí.')
    }

    foreach ($clave in 'MODELO_PROVEEDOR', 'MODELO_ID', 'MODELO_CLAVE') {
        if (-not $v[$clave]) { [void]$errores.Add("$clave está vacía. Ver .env.example para saber qué poner.") }
    }

    $clave = $v['API_SERVER_KEY']
    if ($clave -and $clave.Length -lt 16) {
        [void]$errores.Add('API_SERVER_KEY tiene menos de 16 caracteres. Bórrala para que el instalador genere una nueva.')
    }

    foreach ($clave in 'API_SERVER_PORT', 'PANEL_PUERTO') {
        $puerto = $v[$clave]
        if ($puerto -and -not (Es-Puerto $puerto)) {
            [void]$errores.Add("$clave debe ser un número entre 1024 y 65535.")
        }
    }
    if ($v['API_SERVER_PORT'] -and $v['PANEL_PUERTO'] -and ($v['API_SERVER_PORT'] -eq $v['PANEL_PUERTO'])) {
        [void]$errores.Add('API_SERVER_PORT y PANEL_PUERTO no pueden ser el mismo número.')
    }

    $token = $v['TELEGRAM_BOT_TOKEN']
    $usuario = $v['TELEGRAM_ALLOWED_USERS']
    if ($token -and $token -notmatch '^\d+:[A-Za-z0-9_\-]+$') {
        [void]$errores.Add('TELEGRAM_BOT_TOKEN no tiene la forma de un token de BotFather (números, dos puntos y letras).')
    }
    if ($usuario -and $usuario -notmatch '^\d+$') {
        [void]$errores.Add('TELEGRAM_ALLOWED_USERS debe tener solo tu número de usuario de Telegram.')
    }
    if ($token -and -not $usuario) {
        [void]$avisos.Add('Telegram no se activará: falta TELEGRAM_ALLOWED_USERS (tu número de usuario; lo da @userinfobot). Sin él, el bot no contesta a nadie. El resto de la instalación sigue igual.')
    }
    if ($usuario -and -not $token) {
        [void]$avisos.Add('Hay TELEGRAM_ALLOWED_USERS pero no TELEGRAM_BOT_TOKEN. Telegram no se activará.')
    }
    if ($v['FASE'] -eq '2' -and -not $v['ELEVENLABS_API_KEY']) {
        [void]$avisos.Add('Fase 2 sin ELEVENLABS_API_KEY: la voz de ElevenLabs no funcionará hasta que la pongas.')
    }

    return @{ Errores = $errores; Avisos = $avisos }
}

function Es-Puerto([string]$texto) {
    $numero = 0
    if (-not [int]::TryParse($texto, [ref]$numero)) { return $false }
    return ($numero -ge 1024 -and $numero -le 65535)
}

function Puerto-o-defecto([string]$texto, [int]$defecto) {
    if ($texto) { return [int]$texto }
    return $defecto
}

# Telegram se activa solo con el token y tu número de usuario permitido. Sin el número, no se activa.
function Telegram-Activo([hashtable]$v) {
    return ([bool]$v['TELEGRAM_BOT_TOKEN'] -and [bool]$v['TELEGRAM_ALLOWED_USERS'] -and ($v['TELEGRAM_ALLOWED_USERS'] -match '^\d+$'))
}

# Quita todas las líneas de una clave del archivo (sirve para que no quede un token viejo activo).
function Quitar-EnvValor([string]$ruta, [string]$clave) {
    $texto = Leer-Texto $ruta
    if ($null -eq $texto) { return }
    $patron = '^\s*' + [regex]::Escape($clave) + '\s*='
    $lineas = @($texto -split "`r?`n" | Where-Object { $_ -notmatch $patron })
    Escribir-Texto $ruta (($lineas -join "`n").TrimEnd("`r", "`n") + "`n")
}

# Busca hermes.exe en las carpetas donde el instalador oficial lo deja. Devuelve la ruta o $null.
function Buscar-HermesExe([string]$datos) {
    $candidatos = @(
        (Join-Path $datos 'hermes\bin\hermes.exe'),
        (Join-Path $datos 'codigo\bin\hermes.exe')
    )
    foreach ($c in $candidatos) {
        if (Test-Path -LiteralPath $c) { return $c }
    }
    return $null
}

# $true si algo ya escucha en 127.0.0.1 en ese puerto (cualquier respuesta cuenta).
function Puerto-Ocupado([int]$puerto) {
    $cliente = New-Object System.Net.Sockets.TcpClient
    try {
        $espera = $cliente.BeginConnect('127.0.0.1', $puerto, $null, $null)
        $listo = $espera.AsyncWaitHandle.WaitOne(1000)
        return ($listo -and $cliente.Connected)
    }
    catch {
        return $false
    }
    finally {
        $cliente.Close()
    }
}
