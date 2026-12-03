# Siguiente nivel: cara, voz, llamadas y tu computador

Con lo de las otras páginas, tu Jarvis ya vive solo, sabe quién eres y te escribe primero. Lo que sigue lo acerca al de la película. Esta página dice qué es cada cosa y qué necesita. Lo que no está probado en este repositorio está marcado.

## Panel: su propia pantalla

El panel es la pantalla que se abre en `http://localhost:8765`. Es lo que este repositorio agrega: una forma de escribirle al Jarvis desde el navegador de tu computador, con el mismo Hermes de debajo.

Lo que el instalador deja: el panel corriendo y abierto. Qué zonas tiene (escribir, hablar, llamar) depende de la fase que pusiste en `.env`. Lo que todavía no está probado de punta a punta se marca en el repositorio, en PENDIENTES.md.

## Voz: que te conteste hablando

En vez de texto, tu Jarvis puede contestarte con voz. En la fase 2, la voz la da ElevenLabs. Necesitas una cuenta, su clave (`ELEVENLABS_API_KEY`) y el identificador de una voz (`ELEVENLABS_VOICE_ID`). El plan Starter cuesta unos USD 6 al mes, y el primer mes USD 1 (la promoción termina el 15 de diciembre de 2026).

La API de Hermes no recibe audio. Si quieres hablarle, el panel tiene que transcribir tu voz y mandar el texto. Eso todavía no está probado en este repositorio.

## Llamadas: que te llame a las 6

Para una empresa, una llamada en vivo con acciones (ElevenLabs Agents, y teléfono con Twilio si se pide) es posible. Cuesta desde unos USD 85 al mes con poco uso. Es la fase 3. No se instala con este repositorio: se configura con Focus, por conversación, y solo si de verdad le sirve al negocio. No hay una guía pública para eso todavía.

Twilio cobra un número al mes y cada minuto de entrada. Un número en Colombia cuesta unos USD 17,50 al mes, según su página de precios consultada el 2026-12-02.

## Tu computador: que maneje programas

Hermes puede manejar el computador: abrir programas, hacer clic y escribir por ti, en segundo plano. Funciona en Windows, Mac y Linux con cualquier modelo, y se instala en el computador que quieres que maneje. El instalador no lo prepara. Si lo quieres, lo instalas aparte con los comandos de Hermes [pendiente de prueba]. En un computador de 8 GB de RAM conviene probarlo con cuidado antes de dejarlo corriendo.

## Despertarlo con la voz

Di "Hey Hermes" y te escucha. Funciona en la app de escritorio de Hermes y en su terminal. No está en el instalador de este repositorio.

## Lo que no existe todavía

- Una guía pública de llamadas. Se conversa aparte.
- Las voces en español del navegador, como alternativa gratis a ElevenLabs. Se está evaluando.
- Un instalador para servidores que incluya el panel. El `instalar.sh` existe, pero la prueba completa en servidor está pendiente.

Si quieres que alguno de estos se pruebe primero, avísalo a quien mantiene el repositorio.

---
Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
