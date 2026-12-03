# Memoria

Tu Jarvis recuerda en archivos de texto, no en la conversación. Cada conversación nueva empieza leyendo esos archivos. Por eso lo que importa de verdad queda escrito en ellos.

## Los archivos

Están en `.jarvis\hermes` (en Linux y Mac, `.jarvis/hermes`):

- `SOUL.md`: su personalidad y sus reglas. Es lo primero que lee siempre. El instalador lo crea a partir de `hermes\SOUL.plantilla.md` con tu nombre y el de tu asistente.
- `memories/USER.md`: lo que sabe de ti. Tiene espacio limitado (unos 1.375 caracteres según la guía; [pendiente de verificar en 0.23.6]), así que va lo importante.
- `memories/MEMORY.md`: sus propias notas. Lo escribe él solo a medida que aprende. Límite de unos 2.200 caracteres [pendiente de verificar].

Y en `.jarvis\notas` (en Linux y Mac, `.jarvis/notas`), que son tuyos y los usa Jarvis con reglas del SOUL:

- `pendientes.md`: lo que queda por hacer. Cuando le dices "anota: llamar al contador el viernes", lo agrega con la fecha.
- `diario.md`: cómo te fue en el día, si se lo cuentas.

## Por qué los pendientes van en un archivo

Las tareas programadas, como la de las 6:00 a. m., arrancan una conversación nueva cada vez. No se acuerdan de lo que hablaron ayer. Solo leen lo que está en el archivo de pendientes. Si lo que tienes que hacer no está en ese archivo, a las 6:00 no lo va a saber.

Por eso la tarea de las 6:00 dice "lee el archivo de pendientes" y no "acuérdate de lo que hablamos".

## Cómo le dices quién eres

Cuando tu Jarvis ya esté conectado a Telegram, mándale este mensaje con tus datos. Él lo guarda en `USER.md`:

```
Guarda esto en tu perfil de usuario (USER.md) y úsalo siempre:
- Me llamo [nombre]. Vivo en [ciudad, país].
- Me dedico a [tu trabajo, en una frase].
- Un día normal mío: [lo que más haces].
- Cómo hablo: [tuteo o usted, formal o relajado, palabras que uso].
- Lo que me molesta: [respuestas largas, emojis, que me den la razón por darla].
- Las herramientas que uso: [Gmail, Google Calendar, Excel, WhatsApp].
- Lo más importante para mí estos meses: [tu meta].
```

Después, cada vez que le digas "recuerda que...", lo guarda. Lo guardado se lee al empezar la siguiente conversación.

## Cómo cambiar la personalidad

Abre `.jarvis\hermes\SOUL.md` con cualquier editor de texto, cambia lo que quieras y guarda. Hermes lo toma en la siguiente conversación.

Si vuelves a correr el instalador, lo reemplaza por la plantilla con tu nombre. Antes guarda una copia como `SOUL.md.anterior-...`. Si cambiaste algo a mano, copia ese cambio de vuelta después de instalar.

## Qué no es memoria

- El historial de chat no es memoria confiable. Lo que queda de forma estable son los archivos de arriba. [pendiente de verificar cómo maneja Hermes 0.23.6 las sesiones.]
- Las notas no se resumen solas. Cuando un archivo se llena, Jarvis junta o borra entradas, según la guía. Revisa lo que hay de vez en cuando.

---
Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
