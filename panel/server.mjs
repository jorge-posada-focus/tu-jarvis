// Tu Jarvis · creado por Jorge Posada (Focus) · https://recursos.focusagents.cloud/tu-propio-jarvis/
// Panel local de Jarvis. Un solo archivo, sin dependencias.
// Escucha solo en 127.0.0.1. Las claves (API_SERVER_KEY, ELEVENLABS_*) nunca salen de aqui.
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { crearParser } from './public/sse.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(DIR, '..');
const PUBLICO = path.join(DIR, 'public');
const LIMITE_JSON = 64 * 1024;
const LIMITE_AUDIO = 15 * 1024 * 1024;
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

// Cabeceras de seguridad en todas las respuestas. Sin CORS a proposito.
const SEGURIDAD = {
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; " +
    "media-src 'self' blob:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cache-Control': 'no-store',
};

// Lector propio de .env: KEY=VALUE, comentarios con #, comillas simples o dobles.
export function leerEnv(ruta) {
  const salida = {};
  let texto;
  try {
    texto = fs.readFileSync(ruta, 'utf8');
  } catch {
    return salida;
  }
  for (const linea of texto.split(/\r?\n/)) {
    const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(linea);
    if (!m) continue;
    let valor = m[2].trim();
    if ((valor.startsWith('"') && valor.endsWith('"') && valor.length >= 2) ||
        (valor.startsWith("'") && valor.endsWith("'") && valor.length >= 2)) {
      valor = valor.slice(1, -1);
    } else {
      const corte = valor.search(/\s#/);
      if (corte >= 0) valor = valor.slice(0, corte).trim();
    }
    salida[m[1]] = valor;
  }
  return salida;
}

function entero(valor, defecto) {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 && n < 65536 ? n : defecto;
}

// Variables del proceso ganan sobre el .env. PANEL_ENV_RUTA existe solo para pruebas.
export function cargarConfig(entorno = process.env) {
  const archivo = entorno.PANEL_ENV_RUTA || path.join(RAIZ, '.env');
  const env = leerEnv(archivo);
  const v = (clave, defecto = '') =>
    entorno[clave] !== undefined && entorno[clave] !== '' ? entorno[clave] : (env[clave] ?? defecto);
  const fase = v('FASE', '1');
  const color = v('PANEL_COLOR', '');
  const clave = v('API_SERVER_KEY', '');
  return {
    puerto: entero(v('PANEL_PUERTO', '8765'), 8765),
    nombre: v('JARVIS_NOMBRE', 'Jarvis').slice(0, 40) || 'Jarvis',
    fase: ['1', '2', '3'].includes(fase) ? fase : '1',
    color: /^#[0-9a-fA-F]{6}$/.test(color) ? color : '',
    hermesPuerto: entero(v('API_SERVER_PORT', '8642'), 8642),
    hermesClave: clave.length >= 16 ? clave : '',
    hermesClaveCorta: clave.length > 0 && clave.length < 16,
    // Acceso por internet con contraseña (solo en un servidor, detrás de HTTPS). Sin PANEL_CLAVE, el panel no pide nada.
    clave: v('PANEL_CLAVE', ''),
    dominio: v('PANEL_DOMINIO', '').toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''),
    elevenClave: v('ELEVENLABS_API_KEY', ''),
    elevenVoz: v('ELEVENLABS_VOICE_ID', ''),
    elevenAgente: v('ELEVENLABS_AGENT_ID', ''),
  };
}

export { crearParser };

function escapar(texto) {
  return String(texto).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function seguroIgual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function leerCuerpo(req, limite) {
  return new Promise((resolver, rechazar) => {
    const trozos = [];
    let total = 0;
    req.on('data', (c) => {
      total += c.length;
      if (total > limite) {
        rechazar(Object.assign(new Error('Cuerpo demasiado grande'), { codigo: 413 }));
        req.destroy();
        return;
      }
      trozos.push(c);
    });
    req.on('end', () => resolver(Buffer.concat(trozos)));
    req.on('error', rechazar);
  });
}

async function leerJson(req) {
  const tipo = req.headers['content-type'] || '';
  if (!tipo.startsWith('application/json')) {
    throw Object.assign(new Error('Se esperaba JSON'), { codigo: 415 });
  }
  const buf = await leerCuerpo(req, LIMITE_JSON);
  try {
    return JSON.parse(buf.toString('utf8') || '{}');
  } catch {
    throw Object.assign(new Error('JSON no válido'), { codigo: 400 });
  }
}

// Hermes responde 200 aunque no haya modelo de IA: el fallo llega dentro del stream
// (finish_reason "error" o hermes.failed). Ver PRUEBAS-HECHAS.md.
export const MENSAJE_SIN_MODELO =
  'Hermes no tiene un modelo de IA conectado: revisa MODELO_PROVEEDOR, MODELO_ID y MODELO_CLAVE en tu .env y vuelve a correr el instalador.';

export function fallaHermes(obj) {
  return obj?.hermes?.failed === true || obj?.choices?.[0]?.finish_reason === 'error' || !!obj?.error;
}

// Sin codigo o con agent_error es el caso de "sin modelo". Cualquier otro codigo es un fallo general.
export function esSinModelo(codigo) {
  return !codigo || codigo === 'agent_error';
}

const MIN_CLAVE = 12;
const SEGURIDAD_LOGIN = {
  ...SEGURIDAD,
  'Content-Security-Policy':
    "default-src 'none'; style-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
};

export function crearServidor(config) {
  const TOKEN = crypto.randomBytes(24).toString('base64url');
  const P = config.puerto;
  const HOSTS = new Set([`localhost:${P}`, `127.0.0.1:${P}`]);
  const ORIGENES = new Set([`http://localhost:${P}`, `http://127.0.0.1:${P}`]);
  // Acceso por internet: el panel sigue escuchando solo en 127.0.0.1; un proxy con HTTPS (Caddy) le pasa el tráfico.
  const PIDE_CLAVE = config.clave.length > 0;
  if (config.dominio) {
    HOSTS.add(config.dominio);
    ORIGENES.add(`https://${config.dominio}`);
  }
  const HUELLA_CLAVE = crypto.createHash('sha256').update(config.clave).digest('hex');
  const DURACION_SESION = 7 * 24 * 3600 * 1000;
  const MAX_FALLOS = 5;
  const BLOQUEO = 15 * 60 * 1000;
  const sesiones = new Map(); // token -> vence
  const fallos = new Map(); // ip -> { n, hasta }
  const HERMES = `http://127.0.0.1:${config.hermesPuerto}`;
  const SESION = 'jarvis-panel-persona';
  const COLOR_DEFECTO = '#6bff9a';
  // Estado del modelo segun la ultima respuesta de chat: desconocido, ok o sin_modelo.
  let modelo = 'desconocido';

  function json(res, codigo, cuerpo) {
    res.writeHead(codigo, { ...SEGURIDAD, 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(cuerpo));
  }

  function hermesCaido(res) {
    json(res, 503, {
      error: `Hermes no responde en 127.0.0.1:${config.hermesPuerto}.`,
      que_hacer:
        'Ejecuta el script iniciar del repo (iniciar.ps1 en Windows o iniciar.sh en Linux y Mac) y espera un minuto. ' +
        'Si sigue sin responder, revisa que API_SERVER_PORT en el .env sea el mismo puerto de Hermes. ' +
        'Para cerrar Hermes y el panel usa el script parar (parar.ps1 o parar.sh).',
    });
  }

  function claveFaltante(res) {
    json(res, 503, {
      error: config.hermesClaveCorta
        ? 'API_SERVER_KEY en el .env tiene menos de 16 caracteres.'
        : 'Falta API_SERVER_KEY en el .env.',
      que_hacer: 'Pon una clave de 16 o más caracteres en el .env y vuelve a arrancar el panel. El instalador la puede generar.',
    });
  }

  function sinClaveEleven(res, que) {
    json(res, 503, {
      error: `Falta ${que} en el .env. La voz del navegador sigue funcionando sin esto.`,
      que_hacer: 'Agrega la clave de ElevenLabs al .env y reinicia el panel. Si no la usas, esta función queda apagada.',
    });
  }

  async function hermesVivo() {
    try {
      const r = await fetch(`${HERMES}/health`, { signal: AbortSignal.timeout(2500) });
      return r.ok;
    } catch {
      return false;
    }
  }

  function servirEstatico(res, ruta) {
    let relativa;
    try {
      relativa = ruta === '/' ? 'index.html' : decodeURIComponent(ruta.slice(1));
    } catch {
      return json(res, 400, { error: 'Ruta no válida' });
    }
    const archivo = path.resolve(PUBLICO, relativa);
    if (!archivo.startsWith(PUBLICO + path.sep)) return json(res, 404, { error: 'No existe' });
    const tipo = TIPOS[path.extname(archivo)];
    if (!tipo) return json(res, 404, { error: 'No existe' });
    let contenido;
    try {
      contenido = fs.readFileSync(archivo);
    } catch {
      return json(res, 404, { error: 'No existe' });
    }
    if (path.basename(archivo) === 'index.html') {
      contenido = Buffer.from(
        contenido.toString('utf8')
          .split('__TOKEN__').join(escapar(TOKEN))
          .split('__NOMBRE__').join(escapar(config.nombre))
          .split('__COLOR__').join(escapar(config.color || COLOR_DEFECTO))
          .split('__FASE__').join(escapar(config.fase)),
        'utf8',
      );
    }
    res.writeHead(200, { ...SEGURIDAD, 'Content-Type': tipo });
    res.end(contenido);
  }

  async function chat(req, res) {
    const cuerpo = await leerJson(req);
    const mensaje = typeof cuerpo.mensaje === 'string' ? cuerpo.mensaje.trim() : '';
    if (!mensaje || mensaje.length > 8000) {
      return json(res, 400, { error: 'El mensaje debe tener entre 1 y 8000 caracteres.' });
    }
    if (!config.hermesClave) return claveFaltante(res);

    const control = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) control.abort();
    });
    let respuesta;
    try {
      respuesta = await fetch(`${HERMES}/v1/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.hermesClave}`,
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
          'X-Hermes-Session-Id': SESION,
        },
        body: JSON.stringify({
          model: 'hermes-agent',
          stream: true,
          messages: [{ role: 'user', content: mensaje }],
        }),
        signal: control.signal,
      });
    } catch {
      if (control.signal.aborted) return;
      return hermesCaido(res);
    }
    if (respuesta.status === 401 || respuesta.status === 403) {
      return json(res, 502, {
        error: 'Hermes no aceptó la clave API_SERVER_KEY del .env.',
        que_hacer: 'Revisa que la clave del .env del panel sea la misma que la de Hermes. Después ejecuta el script iniciar del repo (iniciar.ps1 o iniciar.sh).',
      });
    }
    if (!respuesta.ok || !respuesta.body) {
      return json(res, 502, {
        error: `Hermes respondió con un error (${respuesta.status}).`,
        que_hacer: 'Revisa el registro de Hermes para ver el detalle y vuelve a intentarlo.',
      });
    }

    res.writeHead(200, {
      ...SEGURIDAD,
      'Content-Type': 'text/event-stream; charset=utf-8',
      'X-Accel-Buffering': 'no',
    });
    const emitir = (nombre, datos) => {
      if (!res.writableEnded) res.write(`event: ${nombre}\ndata: ${JSON.stringify(datos)}\n\n`);
    };
    // El texto sale en vivo. Probado con Hermes real: ante un fallo, primero llega un
    // hermes.status que empieza por ❌ y después el texto en ingles; con eso se corta el texto.
    // shortcut: un fallo sin ese aviso previo deja el texto en ingles en pantalla; se corrige con el error final.
    let terminado = false;
    let fallo = false;
    const avisarFallo = (codigo) => {
      if (fallo) return;
      fallo = true;
      const sinModelo = esSinModelo(codigo);
      if (sinModelo) modelo = 'sin_modelo';
      emitir('error', {
        mensaje: sinModelo ? MENSAJE_SIN_MODELO : 'Hermes no pudo terminar la respuesta. Revisa el registro de Hermes y vuelve a intentarlo.',
        sin_modelo: sinModelo,
      });
    };
    const parser = crearParser((nombre, dato) => {
      if (dato === '[DONE]') {
        terminado = true;
        if (!fallo) modelo = 'ok';
        emitir('fin', {});
        return;
      }
      let obj;
      try {
        obj = JSON.parse(dato);
      } catch {
        obj = { texto: dato };
      }
      if (nombre === 'message') {
        if (fallaHermes(obj)) return avisarFallo(obj?.hermes?.error_code || obj?.error?.code);
        const delta = obj?.choices?.[0]?.delta?.content;
        if (typeof delta === 'string' && delta && !fallo) emitir('texto', { texto: delta });
      } else if (nombre === 'hermes.tool.progress') emitir('progreso', obj);
      else if (nombre === 'hermes.status') {
        if (typeof obj?.text === 'string' && obj.text.startsWith('❌')) avisarFallo('agent_error');
        else emitir('estado', obj);
      }
      else if (nombre === 'approval.request') emitir('aprobacion', obj);
    });
    const decoder = new TextDecoder();
    const lector = respuesta.body.getReader();
    let inactivo;
    const reiniciar = () => {
      clearTimeout(inactivo);
      inactivo = setTimeout(() => control.abort(), 120000);
    };
    let motivo = null;
    try {
      reiniciar();
      for (;;) {
        const { done, value } = await lector.read();
        if (done) break;
        reiniciar();
        parser.push(decoder.decode(value, { stream: true }));
      }
      parser.push(decoder.decode());
      parser.fin();
    } catch {
      if (!control.signal.aborted) motivo = 'Se perdió la conexión con Hermes a mitad de la respuesta. Intenta de nuevo.';
    } finally {
      clearTimeout(inactivo);
    }
    if (!terminado && !fallo && !control.signal.aborted) {
      emitir('error', { mensaje: motivo || 'Hermes cortó la respuesta antes de terminar. Intenta de nuevo.' });
    }
    if (!res.writableEnded) res.end();
  }

  async function aprobacion(req, res) {
    const cuerpo = await leerJson(req);
    const runId = typeof cuerpo.run_id === 'string' ? cuerpo.run_id : '';
    if (!/^[A-Za-z0-9_.-]{1,120}$/.test(runId)) {
      return json(res, 400, { error: 'Identificador de ejecución no válido.' });
    }
    if (typeof cuerpo.aprobado !== 'boolean') {
      return json(res, 400, { error: 'Falta el campo aprobado (true o false).' });
    }
    if (!config.hermesClave) return claveFaltante(res);
    // Hermes exige exactamente estos tres campos (probado en vivo); con otros devuelve 400.
    if (typeof cuerpo.request_id !== 'string' || !/^[A-Za-z0-9_.-]{1,256}$/.test(cuerpo.request_id)
      || !Number.isInteger(cuerpo.execution_generation)) {
      return json(res, 400, { error: 'Faltan request_id o execution_generation de la acción.' });
    }
    const enviar = {
      choice: cuerpo.aprobado ? 'once' : 'deny',
      request_id: cuerpo.request_id,
      execution_generation: cuerpo.execution_generation,
    };
    let r;
    try {
      r = await fetch(`${HERMES}/v1/runs/${encodeURIComponent(runId)}/approval`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${config.hermesClave}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(enviar),
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      return hermesCaido(res);
    }
    if (!r.ok) {
      return json(res, 502, {
        error: `Hermes no pudo registrar la respuesta (${r.status}).`,
        que_hacer: 'Es posible que la acción ya no esté pendiente. Revisa la conversación.',
      });
    }
    json(res, 200, { ok: true, decision: enviar.choice });
  }

  async function voz(req, res, ruta) {
    if (ruta === '/api/voz/hablar') {
      if (!config.elevenClave) return sinClaveEleven(res, 'ELEVENLABS_API_KEY');
      if (!config.elevenVoz) return sinClaveEleven(res, 'ELEVENLABS_VOICE_ID');
      const cuerpo = await leerJson(req);
      const texto = typeof cuerpo.texto === 'string' ? cuerpo.texto.trim() : '';
      if (!texto || texto.length > 2000) return json(res, 400, { error: 'El texto debe tener entre 1 y 2000 caracteres.' });
      // Probado en vivo el 2026-12-03: devuelve un mp3 valido.
      let r;
      try {
        r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(config.elevenVoz)}`, {
          method: 'POST',
          headers: { 'xi-api-key': config.elevenClave, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
          body: JSON.stringify({ text: texto, model_id: 'eleven_multilingual_v2' }),
          signal: AbortSignal.timeout(30000),
        });
      } catch {
        return json(res, 502, { error: 'No se pudo conectar con ElevenLabs.', que_hacer: 'Revisa la conexión a internet.' });
      }
      if (!r.ok) return json(res, 502, { error: `ElevenLabs respondió con error (${r.status}).`, que_hacer: 'Revisa la clave y el saldo en ElevenLabs.' });
      res.writeHead(200, { ...SEGURIDAD, 'Content-Type': 'audio/mpeg' });
      return res.end(Buffer.from(await r.arrayBuffer()));
    }
    // /api/voz/transcribir: audio crudo en el cuerpo.
    if (!config.elevenClave) return sinClaveEleven(res, 'ELEVENLABS_API_KEY');
    const tipo = req.headers['content-type'] || '';
    if (!tipo.startsWith('audio/') && !tipo.startsWith('video/webm')) {
      return json(res, 415, { error: 'Se esperaba un audio.' });
    }
    const audio = await leerCuerpo(req, LIMITE_AUDIO);
    const form = new FormData();
    form.append('model_id', 'scribe_v1');
    form.append('file', new Blob([audio], { type: tipo }), 'voz.webm');
    let r;
    try {
      // Probado en vivo el 2026-12-03 con scribe_v1 (ida y vuelta con el mp3 de hablar).
      r = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
        method: 'POST',
        headers: { 'xi-api-key': config.elevenClave },
        body: form,
        signal: AbortSignal.timeout(60000),
      });
    } catch {
      return json(res, 502, { error: 'No se pudo conectar con ElevenLabs.', que_hacer: 'Revisa la conexión a internet.' });
    }
    if (!r.ok) return json(res, 502, { error: `ElevenLabs respondió con error (${r.status}).` });
    const dato = await r.json().catch(() => ({}));
    json(res, 200, { texto: typeof dato.text === 'string' ? dato.text : '' });
  }

  async function llamada(req, res, ruta) {
    if (ruta === '/api/llamada/herramienta') {
      return json(res, 503, {
        error: 'Llamada en vivo: fase 3, para empresas. Todavía no está activa.',
        que_hacer: 'Esta función se configura aparte, con una conversación previa.',
      });
    }
    if (!config.elevenClave || !config.elevenAgente) {
      return json(res, 503, {
        error: 'Llamada en vivo: fase 3, para empresas. Faltan ELEVENLABS_API_KEY o ELEVENLABS_AGENT_ID en el .env.',
        que_hacer: 'Esta función se configura aparte, con una conversación previa.',
      });
    }
    // Sin probar contra ElevenLabs real: nombre de la ruta por confirmar en su documentacion.
    let r;
    try {
      r = await fetch(`https://api.elevenlabs.io/v1/convai/conversation/get_signed_url?agent_id=${encodeURIComponent(config.elevenAgente)}`, {
        headers: { 'xi-api-key': config.elevenClave },
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      return json(res, 502, { error: 'No se pudo conectar con ElevenLabs.' });
    }
    if (!r.ok) return json(res, 502, { error: `ElevenLabs respondió con error (${r.status}).` });
    const dato = await r.json().catch(() => ({}));
    json(res, 200, { url: typeof dato.signed_url === 'string' ? dato.signed_url : '' });
  }

  // Solo se confía en X-Forwarded-* si la conexión viene del propio servidor (el proxy).
  function viaProxy(req) {
    const a = req.socket.remoteAddress || '';
    return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
  }
  function ipCliente(req) {
    const xff = req.headers['x-forwarded-for'];
    if (viaProxy(req) && typeof xff === 'string' && xff) return xff.split(',').pop().trim();
    return req.socket.remoteAddress || '';
  }
  function esHttps(req) {
    return viaProxy(req) && req.headers['x-forwarded-proto'] === 'https';
  }
  function sesionValida(req) {
    const m = /(?:^|;\s*)jarvis_sesion=([A-Za-z0-9_-]{20,64})/.exec(req.headers.cookie || '');
    if (!m) return false;
    const vence = sesiones.get(m[1]);
    if (!vence) return false;
    if (vence < Date.now()) {
      sesiones.delete(m[1]);
      return false;
    }
    return true;
  }
  function paginaAcceso(res, req, codigo, mensaje) {
    const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><meta name="color-scheme" content="dark">
<title>${escapar(config.nombre)}</title><link rel="stylesheet" href="login.css"></head>
<body><main><h1>${escapar(config.nombre)}</h1><p>Escribe tu contraseña para entrar.</p>
<form method="post" action="/login"><label for="c">Contraseña</label>
<input id="c" name="clave" type="password" autocomplete="current-password" autofocus required>
<button type="submit">Entrar</button></form>
${mensaje ? `<p class="error" role="alert">${escapar(mensaje)}</p>` : ''}
</main><footer>Tu Jarvis · hecho por Jorge Posada</footer></body></html>`;
    const cab = { ...SEGURIDAD_LOGIN, 'Content-Type': 'text/html; charset=utf-8' };
    if (esHttps(req)) cab['Strict-Transport-Security'] = 'max-age=31536000';
    res.writeHead(codigo, cab);
    res.end(html);
  }
  async function iniciarSesion(req, res) {
    const ip = ipCliente(req);
    const estado = fallos.get(ip);
    if (estado && estado.hasta > Date.now()) {
      return paginaAcceso(res, req, 429, 'Demasiados intentos. Espera 15 minutos e inténtalo otra vez.');
    }
    const cuerpo = (await leerCuerpo(req, 2048)).toString('utf8');
    const intento = new URLSearchParams(cuerpo).get('clave') || '';
    const huella = crypto.createHash('sha256').update(intento).digest('hex');
    if (!seguroIgual(huella, HUELLA_CLAVE)) {
      const vencido = estado && estado.hasta > 0 && estado.hasta <= Date.now();
      const n = (vencido ? 0 : estado?.n || 0) + 1;
      fallos.set(ip, { n, hasta: n >= MAX_FALLOS ? Date.now() + BLOQUEO : 0 });
      await new Promise((r) => setTimeout(r, 600));
      return paginaAcceso(res, req, 401, 'Contraseña incorrecta.');
    }
    fallos.delete(ip);
    if (sesiones.size > 100) sesiones.clear();
    const token = crypto.randomBytes(32).toString('base64url');
    sesiones.set(token, Date.now() + DURACION_SESION);
    const cookie = `jarvis_sesion=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${DURACION_SESION / 1000}${esHttps(req) ? '; Secure' : ''}`;
    res.writeHead(303, { ...SEGURIDAD, Location: '/', 'Set-Cookie': cookie });
    res.end();
  }

  async function ruteador(req, res) {
    const host = req.headers.host || '';
    if (!HOSTS.has(host)) return json(res, 403, { error: 'Host no permitido. Abre el panel desde http://localhost:' + P + '.' });
    const origen = req.headers.origin;
    if (origen !== undefined && !ORIGENES.has(origen)) return json(res, 403, { error: 'Origen no permitido.' });
    if (req.method !== 'GET' && req.method !== 'POST') return json(res, 405, { error: 'Método no permitido.' });

    const ruta = new URL(req.url, 'http://localhost').pathname;
    if (PIDE_CLAVE) {
      if (req.method === 'GET' && ruta === '/login.css') return servirEstatico(res, ruta);
      if (ruta === '/login') {
        if (req.method === 'POST') return await iniciarSesion(req, res);
        return paginaAcceso(res, req, 200, '');
      }
      if (!sesionValida(req)) {
        if (ruta.startsWith('/api/')) return json(res, 401, { error: 'Inicia sesión para usar el panel.', login: true });
        res.writeHead(302, { ...SEGURIDAD, Location: '/login' });
        return res.end();
      }
    }
    if (!ruta.startsWith('/api/')) {
      if (req.method !== 'GET') return json(res, 405, { error: 'Método no permitido.' });
      return servirEstatico(res, ruta);
    }
    const token = req.headers['x-panel-token'];
    if (typeof token !== 'string' || !seguroIgual(token, TOKEN)) {
      return json(res, 403, { error: 'Falta o no es válido el token del panel. Recarga la página desde http://localhost:' + P + '.' });
    }
    try {
      if (req.method === 'GET' && ruta === '/api/estado') {
        const vivo = await hermesVivo();
        return json(res, 200, {
          nombre: config.nombre,
          fase: config.fase,
          color: config.color,
          hermes: { en_linea: vivo, puerto: config.hermesPuerto, clave_configurada: !!config.hermesClave, modelo },
          zonas: { escribir: true, hablar: true, llamar: false },
          voz: { elevenlabs: !!config.elevenClave },
        });
      }
      if (req.method === 'POST' && ruta === '/api/chat') return await chat(req, res);
      if (req.method === 'POST' && ruta === '/api/aprobacion') return await aprobacion(req, res);
      if (req.method === 'POST' && (ruta === '/api/voz/hablar' || ruta === '/api/voz/transcribir')) return await voz(req, res, ruta);
      if (req.method === 'GET' && ruta === '/api/llamada/firma') return await llamada(req, res, ruta);
      if (req.method === 'POST' && ruta === '/api/llamada/herramienta') return await llamada(req, res, ruta);
      return json(res, 404, { error: 'Ruta no existe.' });
    } catch (err) {
      if (res.headersSent) return res.end();
      return json(res, err.codigo || 500, { error: err.codigo ? err.message : 'Error interno del panel.' });
    }
  }

  return http.createServer((req, res) => {
    ruteador(req, res).catch(() => {
      if (!res.headersSent) json(res, 500, { error: 'Error interno del panel.' });
      else res.end();
    });
  });
}

const esPrincipal = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (esPrincipal) {
  const config = cargarConfig();
  if (config.clave && config.clave.length < MIN_CLAVE) {
    console.error(`PANEL_CLAVE es muy corta: usa al menos ${MIN_CLAVE} caracteres. El panel no arrancó.`);
    process.exit(1);
  }
  const servidor = crearServidor(config);
  servidor.listen(config.puerto, '127.0.0.1', () => {
    console.log(`Panel de ${config.nombre} listo en http://localhost:${config.puerto}`);
    console.log('Tu Jarvis, creado por Jorge Posada (Focus).');
    if (config.clave) console.log(config.dominio ? `Acceso con contraseña por https://${config.dominio} (detrás de tu proxy HTTPS).` : 'Pide contraseña al entrar.');
    console.log('Solo responde a esta computadora. Para cerrarlo, ejecuta el script parar del repo (parar.ps1 o parar.sh).');
  });
}
