# WhatsApp

Puedes hablarle a tu Jarvis desde WhatsApp. Hermes trae un puente hecho con Baileys, una librería no oficial que imita a WhatsApp Web. No necesitas cuenta de Meta ni cuenta de empresa. Es opcional y se hace después de instalar.

## Lo que tienes que saber antes

Es una vía no oficial. WhatsApp no la apoya y existe un riesgo pequeño de que restrinja el número. Para bajarlo: no le mandes mensajes a gente que no te escribió primero, no hagas envíos masivos y úsalo como conversación. Si algún día lo quieres para un negocio con clientes, WhatsApp tiene su API oficial (WhatsApp Business Cloud API) y Hermes también la soporta. Pide una cuenta de Meta Business y una dirección pública, y esta guía no la cubre. Ahí no hay riesgo de bloqueo por usar una librería no oficial.

Si WhatsApp cambia su protocolo, el puente puede dejar de funcionar hasta que Hermes lo actualice. Entonces se vuelve a vincular.

## Dos formas de usarlo

- **Autochat** (la de por defecto). Usas tu propio WhatsApp: abres el chat contigo mismo ("Mensajes para mí") y ahí le escribes a Jarvis. Es lo más rápido y no necesitas otro número. Si WhatsApp restringiera la cuenta, sería la tuya.
- **Bot**. Un número aparte (una SIM prepago sirve) que será el de tu Jarvis. Le escribes desde tu WhatsApp personal. Es la opción más segura para tu cuenta. Para elegirla, pon en el `.env` `WHATSAPP_MODO=bot` y `WHATSAPP_NUMERO=` con tu número personal, con código de país y sin `+`.

## Conectarlo

Con tu Jarvis ya instalado, corre desde la carpeta del repo:

```
powershell -ExecutionPolicy Bypass -File instalar\whatsapp.ps1
```

O pídeselo a tu Jarvis en el panel: "conéctate a WhatsApp". Él corre el mismo script.

Qué pasa:

1. La primera vez instala unas piezas del puente (unos minutos, una sola vez).
2. Se abre en tu navegador una página con un código QR.
3. En el celular: WhatsApp, Ajustes, Dispositivos vinculados, Vincular un dispositivo, y apuntas al código. En modo bot, usa el WhatsApp del número de tu Jarvis.
4. El script deja la configuración lista y reinicia tu Jarvis en unos segundos. Recarga el panel.

Quién le puede hablar: en autochat, solo tu número, que el script lee al vincular. En modo bot, solo el que pusiste en `WHATSAPP_NUMERO`. Nadie más.

## Si algo falla

- El código vence en unos 20 segundos y la página lo cambia sola. Si pasaron 5 minutos sin escanear, el script termina: vuelve a correrlo.
- Si no te contesta, revisa que el gateway esté corriendo (`instalar\iniciar.ps1`) y que el número que le escribe sea el permitido.
- Si se desvincula (cambiaste de celular o cerraste la sesión en el teléfono), borra la carpeta `.jarvis\hermes\platforms\whatsapp\session` y vuelve a correr el script.
- El puente usa el puerto 3000 de tu computador. Si otro programa lo usa, el gateway no podrá abrir WhatsApp. [pendiente de prueba: cambiar ese puerto desde el instalador.]

## Qué está probado y qué no

El puente de Hermes con WhatsApp funciona: Jorge lo probó él mismo. Lo que falta probar es solo el script `instalar\whatsapp.ps1` (la página con el QR y el reinicio automático). Mac y Linux todavía no tienen el script (`whatsapp.sh`).

---
Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
