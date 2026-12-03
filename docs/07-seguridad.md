# Seguridad

Tu Jarvis tiene acceso a tu computador, a tu Telegram y a la cuenta de un proveedor de IA que cobra por uso. Eso pide cuidado. Esta página dice qué está expuesto, qué es una contraseña y cómo frenar el Jarvis si hace algo que no quieres.

## Qué queda expuesto

- El panel solo escucha dentro de la máquina donde corre (`127.0.0.1`). En tu computador no es visible desde otros equipos ni desde internet. En un servidor, un proxy con https lo muestra detrás de una contraseña.
- La API de Hermes también solo escucha en tu computador, y exige la clave `API_SERVER_KEY`.
- El panel genera un código al arrancar y lo exige en cada pedido. Una página cualquiera abierta en tu navegador no puede hablarle al Jarvis.
- Hermes tiene el mismo acceso a archivos que tu usuario de Windows o Linux. Puede leer tu `.env` del repositorio, donde están tus claves. Esto está en la documentación de Hermes (un perfil aísla su estado, no el sistema de archivos).

Por eso, en tu computador no abras el puerto a internet. Si lo quieres en un servidor, usa el script que lo deja detrás de https y una contraseña (ver [11-servidor-avanzado.md](11-servidor-avanzado.md)), con una contraseña larga y que no repitas en otro sitio.

## Qué es una contraseña

Estas cosas son contraseñas. No van en capturas, chats, grupos ni en el repositorio:

- `API_SERVER_KEY`: la clave entre el panel y Hermes.
- `MODELO_CLAVE`: la clave de tu proveedor de IA. Si alguien la usa, gasta tu saldo.
- `TELEGRAM_BOT_TOKEN`: la llave de tu bot.
- `ELEVENLABS_API_KEY`: la clave de tu cuenta de voz.

Si se te escapa el token del bot, escribe `/revoke` a @BotFather y saca uno nuevo. Si se te escapa una clave de proveedor, bórrala en su página y crea otra. Después cambia el `.env` y reinicia.

El archivo `.env` está en la lista de ignorados de git. Eso evita que se suba al repositorio, pero no lo protege de quien tenga acceso a tu computador.

## Dale los permisos de un empleado nuevo

El primer día, que lea; no que envíe. La guía recomienda empezar así:

- Que lea tu correo antes de dejarlo responder.
- Que mire tu calendario antes de dejarlo crear reuniones.
- Que no borre, envíe, publique ni pague nada sin preguntarte.

El SOUL dice "lo que nunca haces sin preguntarme". Eso es una instrucción, no una barrera técnica. Un modelo puede desobedecerla. Por eso empieza con permisos de lectura.

Para lo que sale por Composio sí hay una barrera técnica: el plugin `confirmar-acciones` bloquea enviar, borrar o publicar hasta que aceptes la tarjeta del panel (ver [13-herramientas-composio.md](13-herramientas-composio.md)). Las demás vías de envío que le conectes no la tienen.

## Mira el gasto la primera semana

Cada mensaje y cada tarea gastan del modelo que conectaste. Una tarea cada hora son 24 llamadas al día. Empieza con dos o tres tareas diarias, mira el consumo en la página de tu proveedor, y después sumas.

Pon un tope de gasto en el proveedor. Con OpenRouter, eso se hace en la configuración de la cuenta.

## El freno de emergencia

Si el Jarvis hace algo que no querías o se pone a escribirte sin parar:

1. `parar` (`instalar\parar.ps1` o `bash instalar/parar.sh`): detiene el gateway y el panel. Es lo primero que haces. Solo toca tu Jarvis.
2. `hermes pause`, con `HERMES_HOME` apuntando a `.jarvis\hermes` (ver [00-indice](00-indice.md#usar-los-comandos-de-hermes-con-tu-jarvis)): deja en pausa las tareas programadas, para que no corran al volver a arrancar. [pendiente de prueba en 0.23.6.]

Para volver a prenderlo: `iniciar`. Si pausaste las tareas, `hermes resume` con el mismo `HERMES_HOME`.

## Copia de seguridad y actualización

- `hermes backup`: guarda toda su carpeta (memoria, personalidad, tareas) en un zip. [pendiente de prueba.]
- `hermes update`: trae la última versión. Hermes cambia casi a diario. Actualiza cada una o dos semanas, y revisa los comandos de esta carpeta después de cada actualización.

Antes de actualizar, haz la copia de seguridad.

## Lo que el instalador no te protege

- No revisa lo que el modelo responde. Confía en lo que lees y en tus permisos.
- Las aprobaciones de acciones que el panel reciba de Hermes se muestran a ti. Ninguna se aprueba sola. La forma de responderlas en el panel todavía no está probada.
- Una tarea programada no puede crear otras tareas. Eso se pide desde el chat, y se puede revisar.

---
Tu Jarvis · creado por Jorge Posada (Focus) · https://recursos.focusagents.cloud/tu-propio-jarvis/
