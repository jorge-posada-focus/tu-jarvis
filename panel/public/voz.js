// Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
// Voz del navegador. Dictado con Web Speech API, nivel del microfono con AnalyserNode
// y lectura en voz alta por frases con speechSynthesis. No guarda audio.

// Con clave de ElevenLabs (fase 2) el audio va por el servidor del panel: transcribe y habla ElevenLabs.
let eleven = null;
export function activarEleven(api) {
  eleven = api && 'MediaRecorder' in window ? api : null;
}
export function usaEleven() {
  return !!eleven;
}

export function hayDictado() {
  return !!eleven || !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function haySintesis() {
  return !!eleven || ('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window);
}

// Dictado con ElevenLabs: graba, corta tras 1,4 s de silencio (o a los 30 s) y manda el audio a transcribir.
function crearDictadoEleven({ alParcial, alError, alTerminar }) {
  let activo = false;
  let rec = null;
  let stream = null;
  let ctx = null;
  let timer = 0;
  const limpiar = () => {
    clearInterval(timer);
    stream?.getTracks().forEach((t) => t.stop());
    ctx?.close();
    stream = ctx = null;
  };
  return {
    async iniciar() {
      activo = true;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch {
        activo = false;
        alError(MENSAJES_ERROR['not-allowed']);
        return alTerminar('');
      }
      const trozos = [];
      rec = new MediaRecorder(stream);
      rec.ondataavailable = (e) => e.data.size && trozos.push(e.data);
      rec.onstop = async () => {
        limpiar();
        const blob = new Blob(trozos, { type: rec.mimeType || 'audio/webm' });
        let texto = '';
        if (blob.size > 1500) {
          alParcial('Transcribiendo...');
          try {
            const r = await eleven('/api/voz/transcribir', { method: 'POST', headers: { 'Content-Type': blob.type }, body: blob });
            if (r.ok) texto = ((await r.json()).texto || '').trim();
            else alError('No pude transcribir con ElevenLabs. Revisa la clave y el saldo, o escribe en el chat.');
          } catch {
            alError('No pude conectar con el panel para transcribir. Escribe tu mensaje en el chat.');
          }
        }
        activo = false;
        alTerminar(texto);
      };
      rec.start();
      // Silencio: nivel bajo durante 1,4 s despues de haber oido voz.
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const an = ctx.createAnalyser();
      an.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(an);
      const d = new Float32Array(an.fftSize);
      let oyoVoz = false;
      let calladoDesde = 0;
      const inicio = performance.now();
      timer = setInterval(() => {
        an.getFloatTimeDomainData(d);
        let sum = 0;
        for (const x of d) sum += x * x;
        const nivel = Math.sqrt(sum / d.length);
        const ahora = performance.now();
        if (nivel > 0.02) {
          oyoVoz = true;
          calladoDesde = 0;
        } else if (oyoVoz && !calladoDesde) calladoDesde = ahora;
        if ((oyoVoz && calladoDesde && ahora - calladoDesde > 1400) || ahora - inicio > 30000) this.detener();
      }, 100);
    },
    detener() {
      if (activo && rec && rec.state === 'recording') rec.stop();
    },
    get activo() {
      return activo;
    },
  };
}

// Lectura con ElevenLabs: junta la respuesta y la pide hablada al terminar (hasta 1900 caracteres).
function crearHablaEleven({ alFrase, alPalabra, alTerminar }) {
  let texto = '';
  let audio = null;
  let pulso = 0;
  let cancelado = false;
  const fin = () => {
    clearInterval(pulso);
    if (!cancelado) alTerminar();
  };
  return {
    agregar(t) {
      if (!cancelado) texto += t;
    },
    async terminar() {
      if (cancelado) return;
      const hablado = texto.replace(/\s+/g, ' ').trim().slice(0, 1900);
      if (!hablado) return alTerminar();
      try {
        const r = await eleven('/api/voz/hablar', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ texto: hablado }),
        });
        if (!r.ok || cancelado) return fin();
        audio = new Audio(URL.createObjectURL(await r.blob()));
        audio.onended = audio.onerror = fin;
        await audio.play();
        alFrase();
        pulso = setInterval(alPalabra, 220);
      } catch {
        fin();
      }
    },
    cancelar() {
      cancelado = true;
      clearInterval(pulso);
      audio?.pause();
    },
  };
}

const MENSAJES_ERROR = {
  'not-allowed': 'El navegador no te dio permiso para usar el micrófono. Revísalo en el candado de la barra de direcciones.',
  'service-not-allowed': 'El navegador no permite el reconocimiento de voz aquí. Escribe tu mensaje en el chat.',
  'no-speech': 'No escuché nada. Intenta de nuevo.',
  'audio-capture': 'No encuentro un micrófono conectado.',
  network: 'El reconocimiento de voz no pudo conectarse a su servicio. Escribe tu mensaje en el chat.',
  'language-not-supported': 'Este navegador no reconoce el idioma elegido. Cambia el idioma o escribe en el chat.',
};

// Crea un dictado de una sola frase: el navegador corta cuando la persona deja de hablar.
export function crearDictado({ idioma, alParcial, alFinal, alError, alTerminar }) {
  if (eleven) return crearDictadoEleven({ alParcial, alError, alTerminar });
  const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
  const rec = new Ctor();
  rec.lang = idioma;
  rec.interimResults = true;
  rec.continuous = false;
  rec.maxAlternatives = 1;
  let final = '';
  let parcial = '';
  let activo = false;
  rec.onresult = (ev) => {
    parcial = '';
    final = '';
    for (let i = 0; i < ev.results.length; i++) {
      const r = ev.results[i];
      if (r.isFinal) final += r[0].transcript;
      else parcial += r[0].transcript;
    }
    if (parcial) alParcial((final + parcial).trim());
  };
  rec.onerror = (ev) => {
    alError(MENSAJES_ERROR[ev.error] || 'Hubo un problema con el micrófono. Escribe tu mensaje en el chat.');
  };
  rec.onend = () => {
    activo = false;
    alTerminar((final || parcial).trim());
  };
  return {
    iniciar() {
      final = '';
      parcial = '';
      activo = true;
      try {
        rec.start();
      } catch {
        activo = false;
        alError('El micrófono ya estaba en uso. Intenta de nuevo en un momento.');
      }
    },
    detener() {
      if (activo) rec.stop();
    },
    get activo() {
      return activo;
    },
  };
}

// Nivel del microfono de 0 a 1 para que el nucleo reaccione. Devuelve una funcion para parar.
export async function seguirNivel(alNivel) {
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    return null;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC();
  const fuente = ctx.createMediaStreamSource(stream);
  const analizador = ctx.createAnalyser();
  analizador.fftSize = 512;
  fuente.connect(analizador);
  const datos = new Float32Array(analizador.fftSize);
  let rafId = 0;
  const bucle = () => {
    analizador.getFloatTimeDomainData(datos);
    let suma = 0;
    for (const x of datos) suma += x * x;
    const rms = Math.sqrt(suma / datos.length);
    alNivel(Math.min(1, rms * 6));
    rafId = requestAnimationFrame(bucle);
  };
  bucle();
  return () => {
    cancelAnimationFrame(rafId);
    stream.getTracks().forEach((t) => t.stop());
    ctx.close();
  };
}

// Divide el texto en frases para leerlas una a una. Pura: se puede probar sin navegador.
export function frasesDe(texto) {
  const limpio = String(texto).replace(/\s+/g, ' ').trim();
  if (!limpio) return [];
  const piezas = limpio.match(/[^.!?;:\n]+[.!?;:]+["')\]]*|[^.!?;:\n]+$/g) || [limpio];
  const salida = [];
  for (const pieza of piezas) {
    let resto = pieza.trim();
    while (resto.length > 200) {
      const corte = resto.lastIndexOf(' ', 200);
      const punto = corte > 60 ? corte : 200;
      salida.push(resto.slice(0, punto).trim());
      resto = resto.slice(punto).trim();
    }
    if (resto) salida.push(resto);
  }
  return salida.filter(Boolean);
}

// Elige la mejor voz en espanol disponible, con preferencia por el idioma pedido.
export function elegirVoz(voces, idioma) {
  const norm = (l) => String(l || '').replace('_', '-').toLowerCase();
  const pedido = norm(idioma);
  let mejor = null;
  let mejorPuntaje = -1;
  for (const v of voces) {
    const l = norm(v.lang);
    if (!l.startsWith('es')) continue;
    let p = 1;
    if (l === pedido) p += 4;
    else if (l.slice(0, 5) === pedido.slice(0, 5)) p += 2;
    if (/natural|neural|online/i.test(v.name)) p += 3;
    if (/google|microsoft/i.test(v.name)) p += 1;
    if (p > mejorPuntaje) {
      mejor = v;
      mejorPuntaje = p;
    }
  }
  return mejor;
}

// Espera a que el navegador cargue las voces (en Chrome llegan con un evento asincrono).
export function esperarVoces(tiempoMax = 1500) {
  return new Promise((resolver) => {
    const actuales = speechSynthesis.getVoices();
    if (actuales.length) return resolver(actuales);
    const fin = () => resolver(speechSynthesis.getVoices());
    speechSynthesis.addEventListener('voiceschanged', fin, { once: true });
    setTimeout(fin, tiempoMax);
  });
}

// Lectura en voz alta de un texto que llega por trozos (stream).
// alFrase(inicio) se llama al empezar cada frase; alPalabra en cada limite de palabra;
// alTerminar cuando no queda nada por leer.
export function crearHabla({ idioma, alFrase, alPalabra, alTerminar }) {
  if (eleven) return crearHablaEleven({ alFrase, alPalabra, alTerminar });
  let voz = null;
  let pendiente = '';
  let colaActiva = 0;
  let cancelado = false;
  let finalizado = false;
  esperarVoces().then((voces) => {
    voz = elegirVoz(voces, idioma);
  });

  function decirFrase(frase) {
    const u = new SpeechSynthesisUtterance(frase);
    u.lang = voz?.lang || idioma;
    if (voz) u.voice = voz;
    u.rate = 1;
    colaActiva++;
    u.onstart = () => alFrase();
    u.onboundary = (ev) => {
      if (ev.name === 'word') alPalabra();
    };
    u.onend = () => {
      colaActiva--;
      if (colaActiva === 0 && finalizado && !cancelado) alTerminar();
    };
    u.onerror = () => {
      colaActiva--;
      if (colaActiva === 0 && finalizado && !cancelado) alTerminar();
    };
    speechSynthesis.speak(u);
  }

  function separarCompletas(texto) {
    const m = texto.match(/^[\s\S]*[.!?;:\n]/);
    if (!m) return ['', texto];
    return [m[0], texto.slice(m[0].length)];
  }

  return {
    agregar(trozo) {
      if (cancelado) return;
      pendiente += trozo;
      const [listas, resto] = separarCompletas(pendiente);
      pendiente = resto;
      for (const frase of frasesDe(listas)) decirFrase(frase);
    },
    terminar() {
      if (cancelado) return;
      finalizado = true;
      for (const frase of frasesDe(pendiente)) decirFrase(frase);
      pendiente = '';
      if (colaActiva === 0) alTerminar();
    },
    cancelar() {
      cancelado = true;
      pendiente = '';
      speechSynthesis.cancel();
    },
  };
}
