# Cerebro y costos

El cerebro es el modelo de IA que piensa y escribe. Hermes no trae uno: se conecta a un proveedor con una clave de API. Esta página explica qué sirve, qué no sirve y cuánto cuesta. Las cifras son estimados de la fecha indicada, no precios garantizados.

Fecha de consulta de todas las cifras: 2026-12-02. Moneda: dólares (USD).

## Qué sirve con este instalador

El instalador solo conecta cuentas con clave de API. Cada proveedor tiene la suya.

| Opción | ¿Sirve? | Por qué |
|---|---|---|
| OpenRouter con clave de API | Sí, previsto para la fase 1 | Una sola clave para muchos modelos. Pagas por uso. Hay modelos gratis. |
| Clave de API de Gemini (aistudio.google.com) | Técnicamente sí | Pero las condiciones del nivel gratis dicen que Google puede usar lo que envías, y que no se deben mandar datos personales. Para un asistente que conoce tu vida, no. |
| Clave de API de Anthropic (Claude) | Sí, si la pagas por uso | La suscripción Claude Pro no sirve en Hermes. Claude Max solo gasta créditos extra. |
| Suscripción de ChatGPT Plus o superior | Como paso opcional después de instalar | El instalador pide clave de API, así que la suscripción no entra por ahí. Ver "Usar tu suscripción de ChatGPT" más abajo. [sin probar con Hermes 0.23.6] |
| Suscripción de la app de Gemini | No | No sirve en Hermes. |
| Ollama en tu computador | Solo para tareas nocturnas, y no probado | Con 8 GB de RAM y sin tarjeta de video, cada mensaje tarda mucho. Sirve para una tarea de las 6:00 con el computador encendido. No sirve para chatear. |

## Fase 1: casi gratis

Lo que cuesta:

- Software: USD 0. Hermes es MIT.
- OpenRouter: sin comprar nada, 50 llamadas al día con modelos gratis. Con una compra única de USD 10 en tu cuenta, el límite sube a 1.000 llamadas al día.

El uso estimado de un Jarvis es de unas 60 llamadas al día: 15 mensajes tuyos y una tarea de las 6:00, cada uno con unas tres llamadas al modelo. Por eso sin la compra de USD 10 no alcanza. Con la compra sí.

Los límites, con su fuente y su fecha:

- 20 peticiones por minuto, con o sin compra.
- Con menos de 10 créditos comprados: 50 peticiones por día.
- Con al menos 10 créditos comprados: 1.000 peticiones por día. Si el saldo se agota, vuelve a 50.

Los modelos gratis de OpenRouter tienen cosas que debes saber:

- Cambian. Un modelo gratis puede dejar de existir o cambiar de nombre. Si falla, eliges otro en openrouter.ai/models.
- Pueden dar error 429 (demasiadas peticiones) de forma intermitente. Según la investigación, el origen suele ser el proveedor del modelo, no OpenRouter [estimado, no medido].
- El proveedor de cada modelo decide si registra lo que envías. La política de OpenRouter dice que no guarda los mensajes por defecto, pero cada modelo gratis tiene su proveedor. Revisa la pestaña de privacidad de cada uno antes de mandarle datos sensibles.

Veredicto honesto: la fase 1 funciona con la compra de USD 10. Sin esa compra, no alcanza para un uso diario. Los modelos gratis son de prueba y pueden cambiar. [pendiente de prueba: tool calling con los modelos gratis dentro de Hermes 0.23.6.]

## Fase 2: pagar poco, en tu propio PC

La fase 2 corre en el mismo computador de la fase 1, con dos servicios de pago:

- Un modelo barato por API. Según el uso estimado, entre USD 0,72 (DeepSeek Flash) y USD 1,71 (gpt-6-luna) al mes.
- La voz de ElevenLabs, plan Starter: USD 6 al mes. El primer mes cuesta USD 1, pero esa promoción termina el 15 de diciembre de 2026.

| Parte | USD al mes |
|---|---|
| Modelo barato por API | 0,72 a 1,71 |
| Voz de ElevenLabs, plan Starter | 6 |
| Total con el uso estimado | unos 7 a 8 (típico cerca de 8) |
| Tope si el uso se triplica | unos 27 (modelo con tres veces el uso más ElevenLabs Creator, USD 22) |

Estimado al 2 de diciembre de 2026. Las cifras salen de un uso de 15 mensajes diarios y una tarea a las 6:00, con 8.000 tokens de entrada por llamada. Ese tamaño de contexto es una suposición: no está medido todavía en Hermes. Hay que medirlo antes de confiar en la cifra.

Lo que hay que saber:

- El computador tiene que estar encendido y sin suspensión. Si no, la tarea de las 6:00 no corre. Ver [08-errores-comunes.md](08-errores-comunes.md).
- No hay servidor en la fase 2. Hermes corre en tu PC.
- Un tope de gasto en el proveedor evita sorpresas. Empieza con 5 o 10 dólares la primera semana.

Si quieres Hermes prendido las 24 horas, existe una opción de servidor, de unos USD 6,49 a 11,99 al mes. Es un extra avanzado, no el camino principal: ver [11-servidor-avanzado.md](11-servidor-avanzado.md).

## Fase 3: para empresas

No se instala desde este repositorio. Llamadas en vivo con acciones (ElevenLabs Agents, y teléfono con Twilio si se pide) cuestan desde unos USD 85 al mes con poco uso y cientos con mucho. Se ofrece solo si de verdad le sirve al negocio. Si te interesa, se conversa aparte.

## Cómo cambiar de modelo

Cambias el modelo con los comandos de Hermes, sin volver a instalar. Recuerda apuntar `HERMES_HOME` a tu Jarvis (ver [00-indice.md](00-indice.md#usar-los-comandos-de-hermes-con-tu-jarvis)):

```
hermes config set model.default NUEVO_MODELO
```

Confirmado con 0.23.6: la clave del modelo se cambia con `hermes config set model.api_key NUEVA_CLAVE`, y la de OpenRouter con `hermes config set OPENROUTER_API_KEY NUEVA_CLAVE`. Si cambias el proveedor o la clave, edita también tu `.env` para que el próximo instalador no vuelva a poner el modelo anterior. El instalador escribe el modelo de `.env` cada vez que corre.

## Usar tu suscripción de ChatGPT (paso opcional)

Si ya pagas ChatGPT Plus, esa suscripción sale más barata que cualquier clave de API. El instalador no la conecta, porque exige clave de API en `.env`. Se activa después de instalar, a mano:

1. Instala primero con una clave de API, como en el README. Así todo queda armado.
2. Con `HERMES_HOME` apuntando a `.jarvis\hermes`, corre `hermes model`. Es un menú interactivo.
3. Elige **ChatGPT or Codex Subscription** y entra con tu cuenta. Te da un código para poner en el navegador.
4. Revisa con `hermes config get model` que quedó el modelo nuevo.

[sin probar con Hermes 0.23.6: el menú, la opción exacta y el uso de límites de la suscripción. Ver PENDIENTES.md.]

Aviso: volver a correr el instalador pone de nuevo el modelo de tu `.env`. Si usas ChatGPT, pon ese modelo también en `.env`, o vuelve a hacer el paso 2 después de cada instalación.

---
Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
