# Tu Jarvis

Creado por Jorge Posada (Focus). Más en [AUTORIA.md](AUTORIA.md).

Un asistente personal con IA que corre en tu computador. Por dentro usa Hermes Agent; por fuera tiene un panel para escribirle desde el navegador y, si quieres, una tarea que te escribe a las 6:00 a. m.

Guía paso a paso en la página: https://recursos.focusagents.cloud/tu-propio-jarvis/ (incluye una versión para armarlo tú mismo, sin descargar este repositorio).

Estado: fase beta. Funciona, pero todavía se está probando y puede fallar en algún paso.

Si algo está mal, no debería estar o no se entiende, dímelo con confianza y con gusto lo corrijo. Puedes abrir un aviso en [Issues](https://github.com/jorge-posada-focus/tu-jarvis/issues) o escribirme desde la página guía.

Es tuyo: personalízalo como quieras. Cámbiale el nombre, el color, la voz, las tareas y la personalidad, quítale lo que no necesites o cámbiale el código. No tienes que seguir mi forma. Si algo te sirve más de otra manera, hazlo.

Este mismo Jarvis se puede llevar a negocios como asistente operativo y cobrarse como instalación (un negocio puede pagar más de 500 USD por un asistente que le lleva la operación). Es el objetivo de la fase 3 de la guía.

## Antes de empezar

- Windows 10 u 11, Mac o Linux.
- Node.js 18 o más, desde nodejs.org.
- Una clave de API de OpenRouter (openrouter.ai).
- Opcional: un bot de Telegram.
- La instalación de Hermes es pesada: si no tienes Git, Python, Node o FFmpeg, el instalador oficial los descarga.

## Tres pasos

1. Copia este repositorio a tu computador.
2. Copia `.env.example` a `.env` y llénalo. Lo obligatorio está marcado en el archivo.
3. Corre el instalador de tu sistema, desde la carpeta del repositorio:
   - Windows: `powershell -ExecutionPolicy Bypass -File instalar\instalar.ps1`
   - Linux o Mac: `bash instalar/instalar.sh`

Antes de descargar algo, el instalador te dice qué va a bajar, de dónde, y te pide confirmar. Es seguro correrlo otra vez.

## Lo que verás cuando termine

- El panel abierto en `http://localhost:8765` (el número sale de `PANEL_PUERTO` en tu `.env`).
- La tarea de las 6:00 a. m. con lo pendiente del día. Con Telegram activo, te llega al chat de tu bot. Sin Telegram, la tarea corre con entrega local: todavía no sabemos dónde queda lo que dice, así que no te llega a ningún lado visible.
- Hermes y el panel corren en segundo plano, sin ventanas abiertas. Para cerrarlos, usa `instalar\parar.ps1` (o `bash instalar/parar.sh`). No hace falta buscar ventanas ni pulsar Ctrl+C. Para volver a arrancarlos: `instalar\iniciar.ps1` (o `bash instalar/iniciar.sh`).

**La tarea de las 6:00 necesita que tu computador esté encendido y sin suspensión a esa hora.** Si está apagado o suspendido, no corre. Deja el computador enchufado y configura Windows (o tu sistema) para que no se suspenda con la corriente conectada.

## Que haga cosas por ti (opcional)

Con Composio tu Jarvis puede mandar correos y crear documentos. Se conecta a mano, una vez, y antes de enviar o borrar siempre te pide permiso en el panel. Pasos en [docs/13-herramientas-composio.md](docs/13-herramientas-composio.md).

## Costos

Cifras estimadas al 2 de diciembre de 2026. Detalle y fuentes en [docs/03-cerebro-y-costos.md](docs/03-cerebro-y-costos.md).

| Fase | Qué incluye | Costo al mes |
|---|---|---|
| 1: casi gratis | Software gratis. Modelos gratis de OpenRouter. Tu PC. | USD 0, más una compra única de USD 10 para subir el límite de 50 a 1.000 llamadas al día |
| 2: pagar poco | Tu PC, modelo barato por API, voz de ElevenLabs (plan Starter) | Entre USD 7 y 27, típico cerca de USD 8 |

Dos cosas que conviene saber de la fase 1. Sin la compra de USD 10, el límite de 50 llamadas al día no alcanza para un uso diario. Y los modelos gratis cambian, a veces fallan, y el proveedor de cada uno puede guardar lo que le envías.

La fase 3 (llamadas en vivo con acciones) es para empresas. No se instala desde este repositorio: se conversa aparte.

Un servidor en la nube es un extra avanzado, para quien quiere Hermes prendido las 24 horas. No es el camino principal: ver [docs/11-servidor-avanzado.md](docs/11-servidor-avanzado.md).

## Seguridad

- En tu computador, el panel solo se abre ahí: no lo expongas a internet. Si quieres tu Jarvis prendido las 24 horas, lo recomendable es un servidor (VPS) con una dirección https y contraseña: `bash instalar/servidor.sh` lo deja listo (ver [docs/11-servidor-avanzado.md](docs/11-servidor-avanzado.md)).
- Las claves son contraseñas: `API_SERVER_KEY`, la clave del modelo y el token de Telegram. No las compartas ni las pegues en un chat.
- Antes de dejar tu Jarvis corriendo solo, lee [docs/07-seguridad.md](docs/07-seguridad.md).

## Si algo falla

- Lo primero es el mensaje del instalador: dice qué falta y qué hacer.
- [docs/08-errores-comunes.md](docs/08-errores-comunes.md) cubre los casos más frecuentes.
- Para revisar a Hermes, los comandos `hermes` solo miran tu Jarvis si `HERMES_HOME` apunta a `.jarvis\hermes`. Cómo hacerlo está en [docs/00-indice.md](docs/00-indice.md#usar-los-comandos-de-hermes-con-tu-jarvis).
- [docs/](docs/00-indice.md) explica cada paso del instalador y cómo funciona por dentro.
