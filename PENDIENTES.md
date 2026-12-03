# Pendientes

Lo que no se pudo probar, con el comando o la prueba que falta. Nada de esta lista aparece como hecho en el README ni en la página hasta que se pruebe de punta a punta. Cada agente agrega su sección sin borrar las de otros.

Fecha de esta lista: 2026-12-02. Hermes que se probó la guía: 0.21. Versión probada con Hermes real: 0.23.6.

## Probado el 2026-12-03

En una instalación limpia en `F:\pruebas-limpio\jarvis` (con cambios a mano después: panel nuevo, plugin, Composio):

- Instalador de Windows completo con Hermes 0.23.6, tras un primer intento que falló con "Acceso denegado" al renombrar la carpeta del clon (probablemente Defender; no verificado) y otro que se cortó al apagar el PC. Panel y Hermes en línea, chat respondió.
- ElevenLabs desde el servidor del panel: `/api/voz/hablar` devuelve un mp3 y `/api/voz/transcribir` (scribe_v1) devuelve el mismo texto. Jorge probó el micrófono en el navegador y funciona.
- Composio por MCP con OAuth: conectado, Doc creado y correo enviado a la cuenta propia. Detalle en `docs/13-herramientas-composio.md`.
- Plugin `confirmar-acciones`: probado en vivo. La tarjeta de permiso sale, rechazar bloquea el correo y aceptar lo envía. Falta probar que el instalador lo copie y active (agregado a `instalar.ps1` e `instalar.sh`, solo con prueba de sintaxis) y ver la tarjeta en la pantalla del panel.
- Hallazgo: `parar.ps1` no pudo cerrar un panel que arrancó una terminal de administrador (Windows niega el permiso). Si instalas desde una terminal de administrador, el panel queda abierto.

## Agente Instalador

### Confirmado con Hermes 0.23.6 (2026-12-02)

Fuente: `PRUEBAS-HECHAS.md`, en la carpeta del proyecto. Instalación de prueba en `F:\pruebas-jarvis`, con su propio `HERMES_HOME` y la API en el puerto 8643.

- Instalador oficial de Windows con `-HermesHome`, `-InstallDir`, `-NonInteractive`, `-SkipSetup`, `-SkipBrowser` y `-SkipComputerUse`: termina con código 0. Ocupa unos 3 GB. Agrega su carpeta `bin` al PATH del usuario. La instalación vieja de este PC (0.21.6, en `%LOCALAPPDATA%\hermes`) no se tocó.
- El instalador del repo usa `-InstallDir .jarvis\codigo`, `-SkipSetup` y `-SkipComputerUse`. No usa `-SkipBrowser`, porque la búsqueda en internet necesita el navegador. Pendiente: confirmar si `hermes.exe` queda en `.jarvis\hermes\bin` o en `.jarvis\codigo\bin`. El instalador busca en las dos.
- `hermes --version` dice 0.23.6. Con `HERMES_HOME` apuntando a la carpeta de prueba, `hermes config path` devuelve esa carpeta: el aislamiento funciona.
- La API local se activa sola con `API_SERVER_KEY`. `API_SERVER_ENABLED` no hace falta: la documentación estaba equivocada. Escucha solo en `127.0.0.1`.
- Arranque del gateway: tarda 45 a 60 segundos en abrir el puerto la primera vez. El instalador espera hasta 120 segundos.
- `GET /health` responde 200 sin clave. Todo lo demás: sin clave o con clave mala, 401; con clave buena, 200. `GET /v1/models` lista `hermes-agent`.
- `GET /v1/capabilities`: `audio_api` false, `realtime_voice` false, `jobs_admin` false, `admin_config_rw` false, `cors` false; `run_approval_response`, `tool_progress_events`, `approval_events` y el streaming de chat, true.
- Audio: un mensaje con `input_audio` da 400 `unsupported_content_type`.
- Sin proveedor de IA, el chat responde 200 con `finish_reason` "error", `hermes.failed` true y `hermes.error_code` "agent_error", con el mensaje en inglés. El panel tiene que detectarlo y explicarlo en español (aviso para el agente del panel).
- `hermes config set` funciona: `model.default`, `model.provider`, `OPENROUTER_API_KEY` (a `.env`), `model.api_key` (guarda `HERMES_MODEL_API_KEY` en `.env` y deja `${HERMES_MODEL_API_KEY}` en el YAML) y `HERMES_TIMEZONE` (a `.env`). El modelo por defecto de Hermes es `anthropic/claude-opus-4.6`: por eso `MODELO_ID` es obligatorio.
- Tarea programada: `hermes cron create "0 6 * * *" "<prompt>" --deliver local --name <nombre>` funciona y respeta la zona (`-05:00` con `America/Bogota`). `hermes cron list` y `hermes cron status` responden con el gateway vivo. `--deliver` acepta `origin`, `local`, `telegram`, `discord`, `signal`, `plataforma:chat_id` y `bot-chat`.
- Puerto del panel: en este PC el 8765 lo usa un `python -m http.server 8765` ajeno. El instalador revisa los puertos antes de descargar nada.
- Telegram, leído en el código (no probado con bot real): `TELEGRAM_BOT_TOKEN` y `TELEGRAM_ALLOWED_USERS`. Sin usuarios permitidos, Hermes exige `GATEWAY_ALLOW_ALL_USERS=true`. Ese valor NO se usa nunca.

### Pendiente, sin probar

Estas pruebas cuestan dinero o necesitan una cuenta. Hace falta OK de Jorge antes de correrlas.

1. Telegram con un bot real: confirmar que un mensaje desde otra cuenta de Telegram no recibe respuesta; `/sethome`; y si `--deliver telegram` necesita `TELEGRAM_HOME_CHANNEL`.
2. Salida de `--deliver local`: no sabemos dónde queda lo que dice la tarea de las 6:00. Prueba: correr `hermes cron run` con una tarea de prueba y buscar la salida. Hasta entonces, la tarea sin Telegram no llega a ningún lado visible.
3. Formato exacto de `hermes cron list`: el instalador busca el nombre `buenos-dias` dentro de esa salida.
4. Chat de verdad con una clave de modelo: streaming, memoria de sesión con `X-Hermes-Session-Id`, herramientas y `approval.request`.
5. Tool calling de los modelos gratis de OpenRouter dentro de Hermes, y los tokens y la RAM de la tarea de las 6:00.
6. Voz: micrófono, voces del navegador, ElevenLabs.
7. Paso opcional de ChatGPT Plus: `hermes model`, opción "ChatGPT or Codex Subscription" (ver `docs/03`). Confirmar también que el instalador vuelve a poner el modelo de `.env` cada vez que corre.
8. Instalación completa en un Windows limpio, siguiendo solo el README. Es la prueba final.
9. `iniciar.ps1` y `parar.ps1` con procesos reales: puerto ocupado por otro programa y PID que ya no es nuestro.
10. `instalar.sh`, `iniciar.sh` y `parar.sh` en Linux y en Mac. Mac trae bash 3.2; `lib.sh` no se probó con esa versión (usa `${var//pat/"rep"}`, `[[ =~ ]]`, `od`, `pgrep`). En POSIX, el instalador llama a `hermes` por el PATH: falta confirmar dónde deja el lanzador el instalador oficial de Linux y Mac.
11. Prefijo `HERMES_HOME` en los comandos que la persona corre a mano (`hermes doctor`, `hermes cron list`, `hermes pause`, `hermes resume`): confirmar que la variable de entorno basta para todos.
12. `hermes gateway stop --yes`: confirmar que para solo el gateway de nuestro `HERMES_HOME` y no toca otro Hermes.
13. `hermes pause`, `hermes resume`, `hermes backup`, `hermes update` y el mensaje de `hermes doctor` que cita `docs/08`.
14. Servidor extra (`docs/11-servidor-avanzado.md`): instalación con `instalar.sh` en Ubuntu 24.04, el túnel `ssh -N -L 8765:127.0.0.1:8765` y que el panel acepte el `Host: localhost:8765` que llega por el túnel.
15. Búsqueda en internet y la habilidad `himalaya` / "Configura Google Workspace" (`docs/06`).

### Decisiones y avisos

- Contrato: el contrato dice `TELEGRAM_USER_ID`. El instalador y `.env.example` usan `TELEGRAM_ALLOWED_USERS`, por indicación de coordinación. El contrato hay que actualizarlo.
- Tarea de las 6:00 sin Telegram: corre con entrega local. Falta saber dónde queda su salida (punto 2).
- Tarea de las 6:00 con la PC apagada o suspendida: no corre, y así está dicho en README y `docs/08`. Decisión de Jorge: el PC queda enchufado y sin suspensión; el servidor es el extra para quien lo necesite.
- Ruta absoluta en el SOUL y en la tarea de las 6:00: si la persona mueve el repositorio, tiene que volver a correr el instalador para que las rutas apunten a la carpeta nueva (`docs/02`).
- Las plantillas usan `{{RUTA_PENDIENTES}}` y `{{RUTA_DIARIO}}`, con la ruta completa que arma cada instalador. Antes había una barra invertida fija, que daba rutas mixtas en Linux y Mac.
- Textos del panel que hablan de ventanas: `panel/server.mjs` (línea 191) pide que "la ventana de hermes gateway run siga abierta", y al arrancar escribe "pulsa Ctrl+C en esta ventana". El gateway y el panel corren ocultos. Hay que alinear esos textos con los instaladores. Es del agente del panel.

### Ideas (no implementadas)

- Tarea de Windows que corra `iniciar.ps1` al iniciar sesión, para que el gateway y el panel arranquen solos y la tarea de las 6:00 no dependa de que alguien abra nada. Pedido de Jorge: solo anotarla. Probar antes de pasarla a implementación.

### Lo que se probó sin Hermes (carpeta temporal)

- `util.ps1` (lectura de `.env` con BOM, sin BOM, CRLF, comillas y acentos; escritura idempotente; marcadores con `&`, `$`, `\` y `/`; validación; plantillas sin barras tras los marcadores): todas las comprobaciones pasan.
- `lib.sh` (las mismas comprobaciones en bash 5, más PID y mensaje de la tarea): todas pasan.
- Sintaxis: los `.ps1` pasan el parser de PowerShell y tienen BOM. Los `.sh` pasan `bash -n`.
- `instalar.ps1`, una corrida en una copia de scratch con un `.env` a propósito malo: se detuvo en el paso 1, mostró los errores en español, no creó `.jarvis` y no tocó el `.env`. No descargó nada.
- `instalar.sh` no se corrió. El contrato prohíbe ejecutar instaladores. Queda como prueba pendiente con el mismo `.env` malo.
- Panel (`panel/server.mjs`) arrancado a mano con `PANEL_ENV_RUTA` apuntando a un `.env` de scratch: `GET /` responde 200 en `127.0.0.1` y en `localhost`.

## Agente Panel

Probado con el simulador de Hermes (`panel/test/mock-hermes.mjs`) y `node --test`: 34 de 34 pruebas. Revisión visual en el navegador de prueba a 1280 y 390 px. Lo de abajo no se pudo probar aquí.

### Pendientes de prueba en vivo

1. Micrófono y dictado. Abrir `http://localhost:PUERTO` en Chrome, pulsar Hablar, aceptar el aviso y decir una frase. Esperado: aparece "Te escucho", el mensaje se envía solo y el núcleo reacciona al nivel de voz. Anotar en DevTools (pestaña Red) a qué dominio va el audio. Repetir en Edge (confirmar Microsoft), Brave y Firefox (confirmar el mensaje de respaldo).
2. Modo "mantener": sostener el botón o la barra espaciadora, y soltar para parar. No se probó.
3. Voces de síntesis. El navegador de prueba devolvió 0 voces, así que no se pudo elegir ni medir la voz. Probar en Windows 10 y 11 con `speechSynthesis.getVoices()` filtrado por `es`. Confirmar si llegan eventos `boundary`; si no llegan, el núcleo se marca solo al empezar cada frase (ya está en el código, sin probar).
4. Formato real de `approval.request`. El panel busca `run_id`, `description` y `request_id` en el evento. Esos nombres no aparecen en el código leído (la construcción está en `gateway/platforms/api_server.py`, función `_approval_request_event`, fuera del fragmento). Si faltan, el panel muestra el permiso con los botones desactivados y dice por qué. Probar con una acción real de Hermes.
5. Cuerpo de la respuesta de aprobación. Tomado de `gateway/platforms/api_server_runs.py` (`_handle_run_approval`): `{"choice": "once" | "deny"}`, con `request_id` opcional. Probar en vivo que Hermes responde 200 y la acción se ejecuta o se cancela.
6. Hermes real. Todo el chat se probó contra el simulador. Falta: `hermes gateway run` con la clave del `.env`, memoria de sesión con `X-Hermes-Session-Id`, y la respuesta cuando Hermes se apaga a mitad de una respuesta.
7. ElevenLabs (fase 2 y 3). Las rutas `/api/voz/hablar`, `/api/voz/transcribir` y `/api/llamada/firma` están escritas según la documentación pública, sin leerla en esta sesión: modelo `eleven_multilingual_v2` para voz, `scribe_v1` para transcripción, ruta `convai/conversation/get_signed_url`. Sin clave devuelven error claro (probado). Con clave no se ha probado nada. Cada prueba gasta créditos: pedir OK antes. La interfaz todavía no reproduce audio de ElevenLabs; solo la voz del navegador suena.
8. Llamada (fase 3). La zona está apagada a propósito. `/api/llamada/herramienta` responde 503 a propósito hasta que exista la fase 3.
9. Animación con el sistema en "reducir movimiento". El navegador de prueba no lo reporta, así que la rama "auto con movimiento reducido" solo está en el código. Probar en el PC de Jorge (animaciones de Windows apagadas): con "Según el sistema" el núcleo debe quedar quieto y con "Sí" debe moverse.
10. Pantalla real y otros navegadores. La revisión fue en el navegador de prueba. Falta ver en el PC de Jorge y en Firefox.
11. Teclado y lector de pantalla. Las pestañas responden a flechas y Enter envía, pero no se probó con un lector de pantalla.

### Variables nuevas

- `PANEL_COLOR`: color de acento en hexadecimal (`#rrggbb`). Si no es válido se usa el verde por defecto. Agregado a `.env.example` por el instalador.
- `PANEL_ENV_RUTA`: ruta alternativa del `.env` del panel. Solo sirve para las pruebas (aísla de cualquier `.env` real). No hace falta en `.env.example`.

### Cómo probar el panel con el simulador

1. `node panel/test/mock-hermes.mjs` (puerto con `MOCK_PUERTO`, por defecto 8643).
2. En otra terminal, desde la raíz del repo: `PANEL_PUERTO=8766 API_SERVER_PORT=8643 API_SERVER_KEY=clave-de-prueba-0123456789 node panel/server.mjs`.
3. Abrir `http://localhost:8766/`. Para capturas de la demostración: `http://localhost:8766/?demo=1`.
4. Pruebas: `node --test panel/test/unidades.test.mjs panel/test/seguridad.test.mjs panel/test/chat.test.mjs`. No usar `node --test` sin lista de archivos: el simulador y los ayudantes también quedan dentro de `test/`.

## WhatsApp (agregado 2026-12-02)

- Probar `instalar\whatsapp.ps1` con un celular real: QR, vinculación, respuesta, número permitido. Necesita a Jorge (de preferencia con un número aparte).
- Probar que el Jarvis pueda correr el script desde el chat y que el reinicio en segundo plano no corte la respuesta de forma fea.
- Confirmar `whatsapp.unauthorized_dm_behavior: ignore` (hoy un desconocido recibe un código de emparejamiento si escribe a un número en modo bot).
- Puerto 3000 del puente: detectar ocupado y cambiarlo (`platforms.whatsapp.extra.bridge_port`).
- Escribir `whatsapp.sh` para Mac y Linux.
