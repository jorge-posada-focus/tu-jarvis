# Telegram

Telegram es la forma en que le hablas a tu Jarvis desde el celular y donde te llegan las tareas. Lo configuras una vez, en tres pasos. Es opcional: sin Telegram, puedes usar el panel de la computadora, pero entonces no hay tarea de las 6:00 (ver [06-tareas.md](06-tareas.md)).

## Paso 1: crear el bot

1. En Telegram busca a @BotFather (el oficial, con la marca azul de verificado).
2. Escríbele `/newbot`.
3. Ponle un nombre, por ejemplo Jarvis. Después un usuario que termine en `bot`, por ejemplo `jarvis_de_ana_bot`.
4. BotFather te responde con un token, un texto largo con esta forma: `123456789:ABCdef...`. Es la llave del bot. Guárdala. No la mandes por chat ni la pongas en una captura.

## Paso 2: tu número de usuario

Escríbele a @userinfobot en Telegram. Te responde con tu número de usuario, solo números. No es tu @ ni tu teléfono.

Este número es lo que hace que tu bot solo te conteste a ti. Sin él, cualquiera que encuentre tu bot puede escribirle y gastar tu saldo del modelo.

## Paso 3: ponerlo en .env

Abre tu `.env` y llena estas dos líneas:

```
TELEGRAM_BOT_TOKEN=el_token_de_BotFather
TELEGRAM_ALLOWED_USERS=tu_numero
```

Telegram se activa solo si pones los dos. Si falta el número, el instalador avisa y no activa Telegram: el bot no contesta a nadie. Si pones el número y no el token, también avisa.

El instalador pasa esos dos datos a la configuración de Hermes, con los nombres `TELEGRAM_BOT_TOKEN` y `TELEGRAM_ALLOWED_USERS` (confirmados con Hermes 0.23.6 en el código). Nunca se usa la opción que deja hablar a cualquiera.

Después corre el instalador (o `iniciar` si ya estaba instalado).

## Paso 4: hablarle

Abre el chat con tu bot y escribe `/sethome`. Eso le dice a Hermes que ese chat es el tuyo y que las tareas se entregan ahí. [pendiente de prueba: que `/sethome` exista en 0.23.6 con ese nombre.]

Después salúdalo. Si te contesta, Telegram quedó conectado.

## Notas de voz

Puedes mandarle notas de voz. Según la guía, las transcribe solo. Eso depende de cómo esté configurado el reconocimiento de voz de Hermes, que el instalador todavía no configura. [pendiente de prueba: transcripción de notas de voz de Telegram en Hermes 0.23.6.]

## Si algo no responde

- Revisa que el token esté bien copiado, sin espacios.
- Revisa que el gateway esté corriendo: `instalar\iniciar.ps1` (o `bash instalar/iniciar.sh`).
- Si cambiaste el token, reinicia el Jarvis: el gateway lee la configuración al arrancar.
- Si te contesta a ti pero a nadie más, es lo esperado. Si te contesta alguien que no conoces, para el gateway (`parar`), revisa `TELEGRAM_ALLOWED_USERS` y vuelve a arrancar.

---
Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
