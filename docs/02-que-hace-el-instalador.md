# Qué hace el instalador

Hay seis scripts y dos archivos de apoyo. `instalar.ps1` (Windows, PowerShell 5.1) e `instalar.sh` (Linux y Mac) hacen la instalación completa. `iniciar` y `parar`, en `.ps1` y en `.sh`, prenden y apagan el Jarvis. `util.ps1` y `lib.sh` tienen las funciones comunes. Esta página sigue el orden de `instalar.ps1`. `instalar.sh` hace lo mismo, con dos diferencias que están marcadas abajo.

Cómo se corre, desde la carpeta del repositorio:

```
powershell -ExecutionPolicy Bypass -File instalar\instalar.ps1
```

En Linux o Mac: `bash instalar/instalar.sh`.

## Paso 1: revisar tu .env

Lee el `.env` y revisa lo obligatorio: tu nombre, tu zona horaria, la fase, el proveedor, el modelo y la clave del modelo. Si algo falta o tiene mal formato, muestra la lista completa de errores y se detiene. No empieza a descargar nada con datos malos.

El modelo (`MODELO_ID`) es obligatorio a propósito. Si queda vacío, Hermes usa un modelo por defecto (anthropic/claude-opus-4.6) que este chat no puede usar, y el chat falla.

Si `API_SERVER_KEY` está vacía, el instalador genera una de 48 caracteres y la escribe en tu `.env`. Esa clave es la contraseña entre el panel y Hermes.

Telegram: se activa solo si pones el token y tu número en `TELEGRAM_ALLOWED_USERS`. Si falta el número, el instalador avisa y no activa Telegram. Nunca usa la opción que deja hablar a cualquiera.

Puertos: el instalador comprueba que la API de Hermes (`API_SERVER_PORT`) y el panel (`PANEL_PUERTO`) estén libres antes de descargar nada. En algunos PCs el 8765 ya lo usa otro servidor local. Si está ocupado, te dice qué cambiar.

## Paso 2: revisar Node.js

El panel corre con Node.js 18 o más. El instalador solo revisa que esté instalado. No lo instala.

## Paso 3: Hermes Agent

El instalador busca `hermes.exe` en tu Jarvis (en `.jarvis\hermes\bin` o `.jarvis\codigo\bin`). Si ya está, no descarga nada.

Si no está, te muestra lo que va a descargar y te pide que escribas S:

- Desde `https://hermes-agent.nousresearch.com/install.ps1` (Windows) o `install.sh` (Linux y Mac). Es el instalador oficial de Hermes.
- Ese instalador baja Git, Python 3.14, Node.js, pnpm, ripgrep y FFmpeg si no los tienes. Ocupa unos 3 GB en disco.
- Lo instala dentro de `.jarvis\codigo`. Tus datos quedan en `.jarvis\hermes`.
- Aviso antes de confirmar: el instalador oficial agrega su carpeta `bin` al PATH de tu usuario. El PATH es la lista de carpetas donde Windows busca programas. El instalador de tu Jarvis no depende de ese cambio: llama a Hermes por la ruta completa de `hermes.exe`.

En la prueba con Hermes 0.23.6 se usaron `-NonInteractive`, `-HermesHome`, `-InstallDir`, `-SkipSetup` y `-SkipComputerUse`. El instalador terminó bien, y la instalación que ya tuvieras en `%LOCALAPPDATA%\hermes` no se tocó. El instalador oficial corre en un proceso aparte, para que un cierre suyo no cierre el instalador de tu Jarvis.

[Diferencia con `instalar.sh`: en Linux y Mac el instalador llama a `hermes` por el PATH, no por ruta completa. Ese paso queda pendiente de prueba.]

## Paso 4: configurar Hermes

Todo lo que el instalador escribe para Hermes va dentro de `.jarvis\hermes`. Escribe:

- En `.jarvis\hermes\.env`: la clave y el puerto de la API local (`API_SERVER_KEY`, `API_SERVER_PORT`, `API_SERVER_HOST=127.0.0.1`), la zona horaria (`HERMES_TIMEZONE`) y, si Telegram está activo, `TELEGRAM_BOT_TOKEN` y `TELEGRAM_ALLOWED_USERS`. La API arranca sola con `API_SERVER_KEY`: no hace falta ninguna otra variable (confirmado con Hermes 0.23.6).
- Con `hermes config set`, sin preguntas:
  - `model.default`: el modelo (lo que pusiste en `MODELO_ID`).
  - `model.provider`: el proveedor (`MODELO_PROVEEDOR`).
  - `model.api_key`: la clave del modelo. Hermes la guarda en `.env` como `HERMES_MODEL_API_KEY`.
  - Si el proveedor es `openrouter`, también `OPENROUTER_API_KEY`, que Hermes guarda en `.env`.
  La salida de estos comandos se descarta, para que la clave no aparezca en pantalla.
- `SOUL.md`: la personalidad, a partir de la plantilla `hermes\SOUL.plantilla.md` con tu nombre y el de tu asistente. Si ya había un `SOUL.md` distinto, lo copia antes como `SOUL.md.anterior-AAAAMMDD-HHMMSS`.
- `.jarvis\notas\pendientes.md` y `diario.md`: solo si no existen. Nunca borra lo que Jarvis ya anotó.

Por qué una carpeta propia: `HERMES_HOME` separa los datos de cada instalación. Confirmado con Hermes 0.23.6: `hermes config path` devuelve la carpeta indicada. Por eso el instalador también fija `HERMES_HOME` cada vez que llama a Hermes.

## Paso 5: la tarea de las 6:00 a. m.

El texto de la tarea sale de `hermes\tareas\00-seis-de-la-manana.md`, en la sección "Mensaje para Hermes". Se crea con `hermes cron create "0 6 * * *"`, el nombre `buenos-dias` y la entrega que corresponda:

- Con Telegram activo: `--deliver telegram`. Te llega al chat del bot.
- Sin Telegram: `--deliver local`. La tarea corre, pero todavía no sabemos dónde queda lo que dice. No te llega a ningún lado visible, y el instalador lo dice en pantalla.

Antes busca si ya existe una tarea con ese nombre, así que correr el instalador dos veces no crea dos. [pendiente de prueba: el formato exacto de `hermes cron list` que el instalador busca.]

La tarea solo corre si el computador está encendido y sin suspensión a las 6:00.

## Paso 6: arrancar

Llama a `iniciar`, que hace esto:

1. Gateway de Hermes: lo arranca en segundo plano con `hermes gateway run`, guarda su PID en `.jarvis\run\gateway.pid` y espera hasta 2 minutos a que `http://127.0.0.1:8642/health` responda. La primera vez tarda entre 45 y 60 segundos en abrir el puerto. Es normal.
2. Si el puerto ya lo usa otro programa que no es nuestro, se detiene y te dice que cambies `API_SERVER_PORT`. Así no toma por suyo un Hermes ajeno.
3. Panel: lo arranca con `node panel/server.mjs`, guarda su PID y espera a que `http://127.0.0.1:8765` responda. Si el puerto ya lo usa otro programa, se detiene y te dice que cambies `PANEL_PUERTO`.
4. Abre `http://localhost:8765` en el navegador.

Hermes y el panel corren ocultos, en segundo plano. No hay ventanas que cerrar: para cerrarlos, usa `parar`.

## Por qué se puede correr dos veces

El instalador revisa antes de cambiar algo. Si Hermes ya está, no lo descarga. Si la tarea de las 6:00 ya existe, no la crea otra vez. Si el SOUL ya está igual, no hace copia. Si el Jarvis ya corre, lo detiene y lo arranca de nuevo, para que tome la configuración nueva. Al final, lo que quedó es lo mismo que la primera vez.

## Parar y arrancar

- `parar` detiene el gateway (con el comando oficial de Hermes y, si no responde, por su PID) y el panel. No borra nada. Es la única forma de cerrarlos: no hace falta buscar ventanas ni pulsar Ctrl+C.
- `iniciar` vuelve a arrancar los dos. Si ya están corriendo, solo lo dice.

Ninguno toca tus notas ni tu memoria.

## Qué no hace el instalador

- No instala Hermes si ya lo tienes en tu Jarvis.
- No toca otra instalación de Hermes que tengas en la misma computadora.
- No borra archivos. Lo único que reemplaza es el SOUL, y deja copia.
- No configura Telegram por ti: los datos los pones en `.env`.
- No usa el usuario que deja hablar a cualquiera en Telegram.
- No crea la fase 3 ni las llamadas. Esas se configuran con Focus.

---
Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
