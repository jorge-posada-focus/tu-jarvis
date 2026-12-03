# Tareas

Una tarea es algo que Jarvis hace solo, a una hora fijada, o que hace una sola vez cuando se lo pides. Hay dos tipos de cosas que llamamos tareas en esta carpeta:

- La tarea de las 6:00 a. m., la que el instalador programa.
- Las ocho tareas de la guía, que tú le pides por Telegram. Están en `hermes\tareas\`, cada una con el texto exacto para copiar.

## La tarea de las 6:00 a. m.

Es la del reloj. Todos los días a las 6:00 a. m., hora de tu zona en `.env`, te manda por Telegram lo que quedó pendiente, lo que toca hoy y la primera cosa que debería hacer. Si no hay nada pendiente, te dice buenos días.

El instalador la crea sola. Con Telegram activo, la entrega va a tu chat del bot. Sin Telegram, la entrega es `local`: la tarea corre, pero todavía no sabemos dónde queda lo que dice, así que no te llega a ningún lado visible. Su texto sale de `hermes\tareas\00-seis-de-la-manana.md`.

Para revisar que existe (antes, `HERMES_HOME` debe apuntar a `.jarvis\hermes`, ver [00-indice](00-indice.md#usar-los-comandos-de-hermes-con-tu-jarvis)):

```
hermes cron list
```

[Confirmado con 0.23.6: `hermes cron list` responde con el gateway vivo. Pendiente: el formato exacto de su salida; el instalador busca el nombre `buenos-dias` dentro de ella.]

Para pedir que corra ya, sin esperar a mañana, escribe `hermes cron run` seguido del número de la tarea que aparece en la lista. [pendiente de prueba.]

Si quieres crearla a mano, en vez de dejar que lo haga el instalador:

```
hermes cron create "0 6 * * *" "MENSAJE" --deliver telegram --name buenos-dias
```

Sin Telegram, cambia `telegram` por `local`. `0 6 * * *` quiere decir: minuto 0, hora 6, todos los días. Cambia el mensaje por el texto de `00-seis-de-la-manana.md`, en una sola línea y sin comillas dobles dentro. El comando funciona en 0.23.6 con esa forma (confirmado).

Para que funcione, el computador tiene que estar encendido y sin suspensión a las 6:00. Si está apagado o suspendido, la tarea no corre. Ver [08-errores-comunes.md](08-errores-comunes.md).

## Las ocho tareas

Se las pides a tu Jarvis por Telegram, como se las pedirías a una persona. Cambia lo que va entre corchetes. Están en `hermes\tareas\`:

1. `01-cierre-del-dia.md`: todos los días a las 9:00 p. m. te pregunta cómo te fue y qué quedó sin hacer.
2. `02-noticias.md`: de lunes a viernes a las 7:00 a. m., las tres noticias de tu tema que de verdad importan.
3. `03-repaso-domingo.md`: los domingos a las 6:00 p. m., lo que terminaste y lo que se te queda.
4. `04-recordatorio.md`: un recordatorio de una sola vez.
5. `05-vigilar-pagina.md`: cada 6 horas revisa una página y te avisa solo si cambió algo.
6. `06-correo.md`: revisa tus correos de las últimas 24 horas y te dice cuáles necesitan respuesta tuya. Necesita tu correo conectado.
7. `07-agenda.md`: las reuniones de hoy en tu Google Calendar. Necesita tu calendario conectado.
8. `08-antes-de-reunion.md`: antes de cada reunión, lo último que hablaste por correo con esa persona. Necesita correo y calendario.

Las tareas 1 a 5 no necesitan conectar nada más. Las 6 a 8 necesitan tu correo y tu calendario conectados. [pendiente de prueba de cada una en Hermes 0.23.6.]

Antes de dejarlas correr, ver [07-seguridad.md](07-seguridad.md): empieza con dos o tres tareas por día.

## Cómo conectar correo y calendario

Escríbele a tu Jarvis: "Configura Google Workspace". Hermes trae una habilidad para Gmail, Calendar, Drive y Sheets, y te guía: crear un proyecto en Google Cloud, dar permiso con tu cuenta y pegar el enlace que te devuelve. [pendiente de prueba en 0.23.6.]

Para que mande correos y cree documentos desde el panel, con permiso tuyo antes de enviar, usa Composio: [13-herramientas-composio.md](13-herramientas-composio.md). Una tarea programada que intente enviar o borrar con Composio se bloquea, porque no hay nadie para aceptar.

Si solo necesitas el correo, pídele la habilidad `himalaya`. Usa una contraseña de aplicación de Gmail y no necesita Google Cloud. [pendiente de prueba.]

## Ver y quitar tareas

- Ver las que hay: `hermes cron list`, o pregúntale "qué tareas tienes programadas".
- Quitar una: pídeselo por su nombre, o usa el comando de Hermes para eliminarla. [pendiente de prueba del comando exacto.]

## Tareas que no gastan modelo

Una tarea puede correr un script guardado en `.jarvis\hermes\scripts`, sin llamar al modelo. Si el script no imprime nada, no te escribe. Sirve para vigilar algo sin gastar. [pendiente de prueba.]

## Palabra [SILENT]

Si una tarea solo debe escribirte cuando pasa algo, su texto termina en "responde solo [SILENT]". Cuando no hay novedad, Hermes no te manda nada. Sin esa palabra, te llega un "no hay novedades" cada vez.

---
Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
