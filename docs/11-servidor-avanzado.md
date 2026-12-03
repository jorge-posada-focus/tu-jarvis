# Servidor en la nube (extra avanzado)

Esta página es para quien quiere Hermes prendido las 24 horas, aunque su computador esté apagado. No es el camino principal. El camino principal es tu propio computador (ver el README). Si no sabes por qué quieres un servidor, probablemente no lo necesitas todavía.

## Cuándo tiene sentido

- Quieres que la tarea de las 6:00 a. m. llegue aunque tu computador esté apagado o suspendido.
- Tu computador no puede quedarse encendido todo el día.

Si lo que quieres es solo tener el asistente a mano, el computador basta.

## Lo que cuesta

Estimado al 2 de diciembre de 2026, Hostinger KVM 1 (1 procesador, 4 GB de RAM, 50 GB):

- Primer plazo de 24 meses: unos USD 6,49 al mes.
- Renovación: unos USD 11,99 al mes. La renovación casi se duplica, así que mira el precio antes de pagar.

Se suma a lo de la fase 2 (ver [03-cerebro-y-costos.md](03-cerebro-y-costos.md)). Otros proveedores sirven igual; estas cifras son las de referencia.

## Cómo se instala

Se usa `instalar.sh` en un servidor Linux, con Ubuntu 24.04. [pendiente de prueba: instalación completa en servidor.]

Primero entra al servidor desde PowerShell, con la IP que te dio el proveedor:

```
ssh root@IP_DEL_SERVIDOR
```

La primera vez te pregunta si confías en el servidor: escribe `yes`. Después pide la contraseña, que no se ve mientras la escribes. Es normal. Luego crea un usuario para tu Jarvis en vez de trabajar siempre como administrador:

```
adduser jarvis
usermod -aG sudo jarvis
su - jarvis
```

Desde ahí, copia el repositorio, llena el `.env` y corre `bash instalar/instalar.sh`, como en cualquier otro equipo.

## Cómo ver el panel desde tu computador

El panel solo escucha dentro del servidor (`127.0.0.1`). No hay que abrir ningún puerto en el servidor, ni dejar el panel expuesto a internet. La única forma de verlo desde tu computador es un túnel SSH.

Desde tu computador, en PowerShell (en Windows 10 y 11 viene el cliente `ssh`):

```
ssh -N -L 8765:127.0.0.1:8765 jarvis@IP_DEL_SERVIDOR
```

Deja esa ventana abierta. Mientras esté abierta, el panel se ve en `http://localhost:8765` de tu computador. Cuando cierres la ventana, el túnel se cierra. [pendiente de prueba: el túnel y el chequeo de Host del panel a través de `localhost`.]

Si cambiaste `PANEL_PUERTO` en el `.env` del servidor, cambia los dos números del comando.

## Qué no hace el servidor por ti

- No abre el panel en internet. No lo hagas: las claves del `.env` son contraseñas.
- No cambia el costo de la voz ni del modelo: esos siguen igual que en la fase 2.
- Hermes en el servidor tiene el mismo acceso a sus propios archivos. Revisa [07-seguridad.md](07-seguridad.md) antes de dejarlo corriendo solo.

---
Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
