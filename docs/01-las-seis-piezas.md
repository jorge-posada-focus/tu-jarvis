# Las seis piezas de un Jarvis

Un chat de IA espera a que le escribas. Un Jarvis vive en una máquina que sigue prendida, recuerda quién eres, puede hacer cosas por ti y te escribe cuando toca. Para eso hacen falta seis piezas. Cada una resuelve una sola cosa.

## Cuerpo: dónde vive

Es la máquina que se queda prendida. El camino principal es tu propio computador: es gratis y es lo que instala este repositorio.

- En tu computador, Hermes corre mientras el computador esté encendido y sin suspensión. Si se apaga o se suspende, el Jarvis no te escribe a las 6:00 a. m. El instalador no cambia la configuración de energía: tienes que hacerlo tú, en Opciones de energía, para que no se suspenda cuando esté conectado a la corriente.
- En un servidor en la nube (un VPS), Hermes queda prendido aunque cierres tu computador. Es lo recomendable si lo vas a usar todos los días. Cuesta una mensualidad y el panel se abre desde cualquier navegador, con una dirección https y una contraseña. Está explicado en [11-servidor-avanzado.md](11-servidor-avanzado.md).

## Manos: el programa que lo deja hacer cosas

Es Hermes Agent, un programa gratis y de código abierto de Nous Research (licencia MIT). Abre archivos, busca en internet, corre tareas programadas y habla con tu Telegram. El instalador lo baja del sitio oficial. Lo que se descarga y de dónde está en [02-que-hace-el-instalador.md](02-que-hace-el-instalador.md).

Hermes no trae un modelo de IA propio. Le conectas el que quieras y lo cambias cuando quieras (ver [03-cerebro-y-costos.md](03-cerebro-y-costos.md)).

## Cerebro: el modelo de IA

Es el que piensa y escribe. Este instalador lo conecta con una clave de API de un proveedor, y hoy el proveedor previsto para la fase 1 es OpenRouter.

## Memoria: quién eres

Son archivos de texto donde queda quién es el asistente y quién eres tú. Hermes los lee al empezar cada conversación, así que no tienes que volver a explicar a qué te dedicas. Detalle en [04-memoria.md](04-memoria.md).

## Voz: por dónde le hablas

En esta versión, tu Telegram. Le escribes, o le mandas una nota de voz, y te contesta. Pasos en [05-telegram.md](05-telegram.md).

## Reloj: lo que lo vuelve Jarvis

Son las tareas con horario. La principal es la de las 6:00 a. m.: lee tus pendientes y te manda lo que toca hoy. Sin esta pieza tienes un chat más. Si el computador está apagado o suspendido a esa hora, esa tarea no corre. Detalle en [06-tareas.md](06-tareas.md).

## Y el panel

El panel es la pantalla verde que se abre en `http://localhost:8765`. Es un sitio que corre solo en tu computador y te deja escribirle al Jarvis desde el navegador, sin pasar por Telegram. No es una pieza de Hermes: es el panel de este repositorio, y habla con Hermes por su API local. Qué hace y qué no hace todavía está en [09-siguiente-nivel.md](09-siguiente-nivel.md).

---
Tu Jarvis · creado por Jorge Posada (Focus) · https://recursos.focusagents.cloud/tu-propio-jarvis/
