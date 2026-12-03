# Cómo está explicado Jarvis

Esta carpeta explica, paso a paso, qué hay dentro de tu Jarvis y qué hace el instalador por dentro. Si solo quieres instalarlo, no hace falta leerla: el README tiene los tres pasos. Si algo falla, o si quieres entender por qué el instalador hace cada cosa, empieza aquí.

## Orden de lectura

1. [Las seis piezas](01-las-seis-piezas.md): qué es cada parte de tu Jarvis y para qué sirve.
2. [Qué hace el instalador](02-que-hace-el-instalador.md): cada paso del instalador, qué toca y dónde deja los archivos.
3. [Cerebro y costos](03-cerebro-y-costos.md): qué modelo usar, qué cuesta y qué límites tiene.
4. [Memoria](04-memoria.md): cómo sabe quién eres y dónde anota lo pendiente.
5. [Telegram](05-telegram.md): cómo conectar el bot y quién puede hablarle.
6. [Tareas](06-tareas.md): la tarea de las 6:00 y las otras ocho.
7. [Seguridad](07-seguridad.md): qué está expuesto, qué es una contraseña y cómo frenarlo.
8. [Errores comunes](08-errores-comunes.md): qué mirar cuando algo no sale.
9. [Siguiente nivel](09-siguiente-nivel.md): voz, llamadas y lo que todavía no está en el instalador.
10. [Referencias](10-referencias.md): de dónde sale cada dato.
11. [Servidor en la nube](11-servidor-avanzado.md): extra avanzado, para quien quiere Hermes prendido las 24 horas. No es el camino principal.
12. [WhatsApp](12-whatsapp.md): hablarle a tu Jarvis por WhatsApp con un QR (vía no oficial, en prueba).
13. [Herramientas conectadas](13-herramientas-composio.md): que tu Jarvis mande correos y cree documentos, con permiso tuyo antes de enviar o borrar.

## Estado de los comandos

La guía original se probó con Hermes Agent 0.21. La última versión es la 0.23.6, publicada el 1 de diciembre de 2026. Los comandos de Hermes que aparecen en esta carpeta tienen que volver a probarse contra la 0.23.6. Donde un comando o un nombre de variable todavía no está confirmado, va marcado así: [pendiente de prueba]. No se da por bueno hasta que esa marca desaparezca.

Esta carpeta no cubre Hermes Desktop ni OpenClaw. La guía de la página los menciona como alternativas; este repositorio usa solo Hermes Agent.

## Usar los comandos de Hermes con tu Jarvis

Si escribes `hermes` a secas, Hermes usa su carpeta por defecto. Si tienes otra instalación de Hermes, esa es la que se revisa o se pausa, y no la de tu Jarvis. Para que el comando mire tu Jarvis, antes apunta `HERMES_HOME` a la carpeta de datos. Desde la carpeta del repositorio:

PowerShell:

```
$env:HERMES_HOME = "$PWD\.jarvis\hermes"
hermes doctor
```

Linux o Mac:

```
HERMES_HOME="$PWD/.jarvis/hermes" hermes doctor
```

Lo mismo vale para cualquier otro comando `hermes` de estas páginas (`cron`, `pause`, `config`). En PowerShell, la variable dura solo esa ventana. [pendiente de prueba: que `HERMES_HOME` en el entorno baste para todos los comandos en 0.23.6.]

## Dónde está cada cosa

- Tu configuración: `.env` en la raíz del repositorio. Lo llenas tú.
- Los datos de Hermes (memoria, personalidad, tareas, su propia configuración): `.jarvis\hermes` en Windows, o `.jarvis/hermes` en Linux y Mac. Son independientes de cualquier otro Hermes que tengas.
- Tus notas de pendientes y diario: `.jarvis\notas`.
- Los PID y los registros de arranque: `.jarvis\run` y `.jarvis\logs`.

Todo lo que está dentro de `.jarvis` es local y no se sube a git.

---
Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
