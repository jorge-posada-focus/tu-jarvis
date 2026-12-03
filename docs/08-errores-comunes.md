# Errores comunes

Primero mira el mensaje que muestra el instalador: dice qué falta y qué hacer. Después esta lista.

## El instalador dice que falta algo en .env

Lee el mensaje. Cada línea dice la variable y el problema. Compara con [.env.example](../.env.example), que dice qué poner en cada una. Corrige y vuelve a correr el instalador. No se pierde nada.

## Windows no deja correr el script

Windows 10 bloquea los scripts por defecto. Corre el instalador así, desde la carpeta del repositorio:

```
powershell -ExecutionPolicy Bypass -File instalar\instalar.ps1
```

No hace falta cambiar la configuración de Windows.

## "Hermes no está" después de instalar

El instalador de Hermes instala el comando, pero la ventana de PowerShell que está abierta no lo ve. Cierra PowerShell, ábrelo de nuevo y corre el instalador otra vez. Ya no descarga nada si Hermes quedó instalado.

## Hermes no responde en 2 minutos

La primera vez, el gateway tarda entre 45 y 60 segundos en abrir el puerto. Eso es normal (confirmado con Hermes 0.23.6). Si pasan 2 minutos sin respuesta, algo falla. Mira los dos archivos de registro que indica el mensaje:

- `.jarvis\logs\gateway.error.log`
- `.jarvis\logs\gateway.log`

Después corre `hermes doctor` para ver qué falta, con `HERMES_HOME` apuntando a `.jarvis\hermes` (ver [00-indice](00-indice.md#usar-los-comandos-de-hermes-con-tu-jarvis)). Casi siempre es una clave mal pegada, un puerto ocupado o el servicio sin arrancar. [pendiente de prueba del mensaje exacto de `hermes doctor` en 0.23.6.]

## "El puerto ya lo usa otro programa"

Otro programa ocupa el puerto 8642 (Hermes) o 8765 (panel). Lo más común es otra instalación de Hermes que ya tenías. Cambia el puerto en `.env` (por ejemplo `API_SERVER_PORT=8643`) y corre el instalador otra vez. El panel y Hermes deben usar puertos distintos.

En algunos PCs, el 8765 del panel ya lo usa otro servidor local. Si el aviso habla de `PANEL_PUERTO`, cambia el puerto del panel en `.env` (por ejemplo `PANEL_PUERTO=8766`). El instalador lo revisa antes de descargar nada, así que no pierdes tiempo.

## La tarea de las 6:00 llega a la una de la mañana

Es la zona horaria. Revisa `JARVIS_ZONA_HORARIA` en `.env` (por ejemplo `America/Bogota`), corre el instalador otra vez y revisa `hermes cron list`. [pendiente de prueba del formato de hora de `hermes cron list`.]

## La tarea de las 6:00 no llegó

Con el PC apagado o suspendido a las 6:00, la tarea de la mañana no corre. Es así: Hermes vive en tu computador, y sin computador prendido no hay quien mande el mensaje.

Qué hacer:

- Deja el computador enchufado a la corriente y sin suspensión. En Windows: Configuración, Sistema, Energía y batería, y en "Suspender" elige "Nunca" cuando esté conectado.
- Si la tarea aparece como atrasada en `hermes cron list`, la máquina no estaba prendida a esa hora. [pendiente de prueba: cómo la marca Hermes 0.23.6.]
- Si necesitas que llegue aunque el computador esté apagado, la opción es un servidor, como extra avanzado: ver [11-servidor-avanzado.md](11-servidor-avanzado.md).

## Te escribe alguien que no conoces

Para el gateway de inmediato (`parar`). Revisa que `TELEGRAM_ALLOWED_USERS` tenga tu número de usuario y no tu @, y que quede escrito en `.jarvis\hermes\.env`. Después vuelve a arrancar.

## Dos Jarvis en la misma carpeta

Si corres dos copias de Hermes sobre la misma carpeta de datos, se pisan la memoria. Para un segundo asistente (uno de trabajo y uno personal), usa otra copia del repositorio. Cada copia tiene su propia carpeta `.jarvis`, pero los puertos no se pueden repetir: cambia `API_SERVER_PORT` y `PANEL_PUERTO` en el `.env` de la segunda. Un perfil de Hermes aparte también serviría [pendiente de prueba del comando de perfiles en 0.23.6].

## Pensé que Claude Pro funcionaría

No funciona en Hermes. La suscripción de la app de Gemini tampoco. Lo que sí sirve está en [03-cerebro-y-costos.md](03-cerebro-y-costos.md).

## Usé el nivel gratis de Gemini para todo

Sirve para probar una tarde. Un agente hace varias llamadas por cada mensaje, el nivel gratis se acaba pronto, y sus condiciones no permiten datos personales.

## El modelo gratis de OpenRouter da error 429

Los modelos gratis tienen un límite que pone su proveedor. Espera unos minutos, o cambia de modelo en `MODELO_ID` y corre el instalador otra vez. Si pasa siempre, revisa que tu cuenta de OpenRouter tenga la compra de USD 10 (ver [03-cerebro-y-costos.md](03-cerebro-y-costos.md)).

## Algo no está en esta lista

Corre `hermes doctor` y `hermes --help` (la ayuda de la versión que tienes instalada), en los dos casos con `HERMES_HOME` apuntando a `.jarvis\hermes`. Hermes cambia seguido: si un comando de esta carpeta ya no existe, la ayuda muestra el nuevo.

---
Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
