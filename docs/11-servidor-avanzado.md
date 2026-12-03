# Tu Jarvis en un servidor, prendido las 24 horas

Si quieres que tu Jarvis corra todo el día, es bastante recomendable tenerlo en un servidor en internet (un VPS) en vez de en tu computador. Responde y corre sus tareas aunque tu PC esté apagado, y lo abres desde cualquier navegador con una dirección y una contraseña, sin abrir terminales ni túneles.

Si lo usas unas horas al día, tu computador basta y es más simple (ver el README).

## Qué vas a tener

- Tu Jarvis prendido siempre. Si se cae, se reinicia solo. Si reinicias el servidor, arranca solo.
- Una dirección https (por ejemplo `https://tu-dominio.com`) que abre una pantalla de contraseña y, al entrar, tu panel. Desde el computador o el celular, sin instalar nada.
- La tarea de las 6:00 a. m. y las demás corren a su hora, aunque tu PC esté apagado.

## Lo que cuesta

Un servidor pequeño cuesta entre 4 y 7 dólares al mes. Para Hermes busca 2 procesadores, 4 GB de memoria y Ubuntu 24.04. Hetzner, Contabo y otros sirven; Hostinger también, pero suele subir de precio al renovar. Los precios cambian: mira el de cada proveedor antes de pagar. Se suma a lo de la fase 2 si usas voz y un modelo de pago (ver [03-cerebro-y-costos.md](03-cerebro-y-costos.md)).

Un dominio propio es opcional. Sin dominio, el script usa una dirección gratis de la forma `IP.sslip.io`, que también funciona con https.

## Cómo se instala

Estado: sin probar todavía en un servidor real. El panel con contraseña sí está probado con pruebas automáticas; el script del servidor no.

Necesitas un servidor nuevo y vacío: el script ocupa los puertos 80 y 443, así que no sirve en uno que ya tenga otra web o un panel de control.

1. Contrata el servidor con Ubuntu 24.04 y entra a él. Desde PowerShell, con la IP que te dio el proveedor:

```
ssh root@IP_DEL_SERVIDOR
```

La primera vez te pregunta si confías en el servidor: escribe `yes`. La contraseña no se ve mientras la escribes. Es normal. Si prefieres no usar PowerShell, casi todos los proveedores traen una terminal dentro de su página.

2. Descarga el repositorio:

```
git clone https://github.com/jorge-posada-focus/tu-jarvis.git
cd tu-jarvis
```

3. Crea tu `.env` y llénalo, igual que en la fase 1:

```
cp .env.example .env
nano .env
```

Para guardar en `nano`: Ctrl+O, Enter y Ctrl+X.

4. Corre el script del servidor:

```
bash instalar/servidor.sh
```

Te pregunta si tienes un dominio (Enter para usar `IP.sslip.io`) y la contraseña con la que vas a entrar al panel (mínimo 12 caracteres; si pulsas Enter, te genera una y te la muestra una sola vez). Después instala todo, deja Hermes y el panel como servicios y activa el https.

5. Abre la dirección que te muestra al final, desde cualquier navegador, y escribe tu contraseña.

Puedes volver a correr el script cuando quieras: no repite lo que ya está hecho.

## Qué hace el script

- Crea un usuario `jarvis` sin permisos de administrador y corre todo con él.
- Instala Caddy, que consigue y renueva solo el certificado https, y le pasa el tráfico al panel.
- Deja Hermes (`jarvis-hermes`) y el panel (`jarvis-panel`) como servicios que se reinician si se caen.
- Activa el cortafuegos: solo quedan abiertos SSH, 80 y 443. El panel y Hermes siguen escuchando solo dentro del servidor.

## Seguridad: lee esto

Tu panel queda visible en internet. La única barrera es la contraseña, y detrás hay un asistente que puede actuar. Por eso:

- Usa una contraseña larga y que no uses en ningún otro sitio. Doce caracteres es el mínimo; veinte o más es mejor.
- El panel bloquea 15 minutos a quien falle 5 veces, y la sesión dura 7 días en cada navegador.
- Las acciones que envían, borran o cobran siguen pidiendo tu permiso en el panel (ver [13-herramientas-composio.md](13-herramientas-composio.md)).
- Si crees que la contraseña se filtró, cámbiala en `/home/jarvis/jarvis/.env` (`PANEL_CLAVE`) y corre `systemctl restart jarvis-panel`: todas las sesiones se cierran.
- Las claves del `.env` siguen siendo contraseñas. El archivo queda legible solo por el usuario `jarvis`.
- No hay verificación en dos pasos. Si lo vas a usar para algo delicado, pon el panel detrás de una VPN.

## Comandos útiles

```
systemctl status jarvis-hermes jarvis-panel
journalctl -u jarvis-panel -n 50
journalctl -u jarvis-hermes -n 50
systemctl restart jarvis-panel
```

## Si no abre

- Que el dominio apunte a la IP del servidor (con `sslip.io` ya lo hace solo).
- Que el proveedor deje abiertos los puertos 80 y 443 en su propio cortafuegos.
- El primer https puede tardar un minuto en estar listo.

## Qué no cambia el servidor

- No cambia el costo de la voz ni del modelo: siguen igual que en la fase 2.
- Hermes en el servidor tiene el mismo acceso a sus propios archivos. Revisa [07-seguridad.md](07-seguridad.md) antes de dejarlo corriendo solo.

---
Tu Jarvis · creado por Jorge Posada (Focus) · https://recursos.focusagents.cloud/tu-propio-jarvis/
