# Herramientas conectadas: Composio

Composio es un enrutador: une a tu agente con miles de plataformas (correo, calendario, hojas de cálculo, CRM, Slack, Notion, redes sociales y muchas más). Tú eliges las que más usas y conectas solo esas. Con eso tu Jarvis puede mandar un correo, crear un documento o leer tu bandeja. Sin esto solo conversa y anota. Gmail y Google Docs son el ejemplo con el que probé esto, no un límite. Composio es un servicio aparte, con su propia cuenta, y tú decides qué cuentas le conectas.

Estado: probado de punta a punta con Gmail y Google Docs en una instalación limpia (3 de diciembre de 2026). Los límites y el precio del plan gratis de Composio no están verificados: míralos en su página antes de usarlo a diario.

## Conectarlo

Este paso no lo hace el instalador. Hermes exige una terminal normal para el permiso de Composio, y desde un script falla. Hazlo una vez, desde la carpeta del repositorio.

En Windows (PowerShell):

```
$env:HERMES_HOME = "$PWD\.jarvis\hermes"
hermes mcp add composio --url https://connect.composio.dev/mcp --auth oauth
```

En Linux o Mac:

```
HERMES_HOME="$PWD/.jarvis/hermes" hermes mcp add composio --url https://connect.composio.dev/mcp --auth oauth
```

1. Hermes abre la página de Composio en tu navegador. Entra con tu cuenta (o crea una) y acepta el permiso. Python tarda entre 10 y 30 segundos en arrancar: espera sin cerrar la terminal.
2. Si la terminal pregunta si habilitas las herramientas de Composio, responde `Y` y Enter. Si no respondes, no se guarda nada.
3. Reinicia tu Jarvis: `instalar\parar.ps1` y luego `instalar\iniciar.ps1` (o `bash instalar/parar.sh` y `bash instalar/iniciar.sh`).
4. Pídele a tu Jarvis que conecte las plataformas que uses (Gmail y Google Docs, o la que prefieras). Composio te manda a otra página para dar el permiso de Google. Eso también lo apruebas tú.

Si el navegador no se abre, copia el enlace que imprime la terminal. Cada intento genera un enlace nuevo.

## Antes de enviar o borrar, te pregunta

El instalador activa un plugin llamado `confirmar-acciones`. Cuando el Jarvis va a ejecutar con Composio una acción que sale hacia otras personas o borra algo, Hermes se detiene y el panel te muestra una tarjeta con Aceptar y Rechazar. La tarjeta dice qué quiere hacer y a quién.

Pide permiso: enviar, responder, reenviar, borrar, quitar, vaciar, publicar, compartir, invitar, cancelar, pagar, transferir, cobrar y reembolsar. También las herramientas de Composio que corren código o llamadas libres, y cualquier acción que el plugin no pueda leer.

No pide permiso: buscar, leer, y crear cosas tuyas como un Google Doc.

Esto no depende de que el modelo obedezca: Hermes bloquea la acción hasta que respondas. Si nadie está presente, por ejemplo en la tarea de las 6:00, la acción se bloquea y no se ejecuta. Si quieres que tu Jarvis envíe algo a esa hora, no va a poder sin ti.

Dos límites que conviene saber:
- Solo cubre Composio. Si le conectas otra vía para enviar (la habilidad de Google Workspace de Hermes, `himalaya`, comandos de terminal), esa vía no pasa por este plugin.
- Si el plugin dejara de cargar, el Jarvis enviaría sin preguntar. Después de actualizar Hermes, pídele que te escriba a ti mismo y comprueba que salga la tarjeta.

## Cómo comprobarlo

Escríbele: "Envíame un correo de prueba a mi propia dirección". Debe salir la tarjeta. Rechaza una vez: no debe salir nada. Acepta otra: llega el correo.

Para ver si el plugin está activo: `hermes plugins list` con `HERMES_HOME` apuntando a tu carpeta.

---
Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
