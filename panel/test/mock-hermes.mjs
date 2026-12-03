// Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
// Simulador de la API local de Hermes para probar el panel sin Hermes real.
// Uso: node panel/test/mock-hermes.mjs   (puerto: MOCK_PUERTO, clave: API_SERVER_KEY, por defecto 8643)
import http from 'node:http';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

export const CLAVE_PRUEBA = 'clave-de-prueba-0123456789';
export const RUN_PRUEBA = 'run_prueba_1';

// Secuencia fija. Las pruebas la comparan con lo que recibe el navegador.
export const GUION = [
  { evento: 'hermes.status', datos: { estado: 'pensando' } },
  { delta: 'Hola' },
  { delta: ', ' },
  { evento: 'hermes.tool.progress', datos: { tool: 'terminal', label: 'ls tareas', toolCallId: 'call_1', status: 'running' } },
  { evento: 'hermes.tool.progress', datos: { tool: 'terminal', toolCallId: 'call_1', status: 'completed' } },
  { comentario: 'keepalive' },
  { delta: 'te' },
  { evento: 'approval.request', datos: { run_id: RUN_PRUEBA, request_id: 'req-1', execution_generation: 1, command: 'rm -rf tareas_viejas', description: 'recursive delete', choices: ['once', 'session', 'always', 'deny'] } },
  { delta: ' escucho' },
  { delta: '.' },
  { delta: ' ¿Qué' },
  { delta: ' hacemos?' },
  { fin: true },
];

export const TEXTO_ESPERADO = GUION.filter((g) => g.delta !== undefined).map((g) => g.delta).join('');

// Texto en ingles que Hermes manda cuando no hay modelo de IA configurado.
export const TEXTO_FALLO_INGLES = 'No LLM provider configured. Run `hermes model` to select one.';

// Bloques de un stream que falla. modo "finish": el cierre trae finish_reason "error".
// modo "hermes": el cierre trae solo hermes.failed. En los dos casos el texto en ingles va antes.
export function bloquesFallo(modo) {
  const hermes = { failed: true, error_code: 'agent_error' };
  const cierre = modo === 'finish'
    ? { choices: [{ index: 0, delta: {}, finish_reason: 'error' }], hermes }
    : { choices: [{ index: 0, delta: {}, finish_reason: null }], hermes };
  // Orden real de Hermes 0.23.6: primero el estado con ❌, luego el texto en ingles, luego el cierre.
  return [
    { evento: 'hermes.status', datos: { kind: 'lifecycle', text: '❌ OpenRouter rejected the request' } },
    { crudo: `data: ${JSON.stringify({ object: 'chat.completion.chunk', choices: [{ index: 0, delta: { content: TEXTO_FALLO_INGLES } }] })}\n\n` },
    { crudo: `data: ${JSON.stringify({ object: 'chat.completion.chunk', ...cierre })}\n\n` },
    { fin: true },
  ];
}

// modoFallo: null (normal), "finish" o "hermes". Se puede cambiar en vivo con POST /__modo.
export function crearMock({ clave = CLAVE_PRUEBA, pausaMs = 10, modoFallo = process.env.MOCK_FALLO || null } = {}) {
  let ultimo = null;
  let modo = modoFallo;

  function bloque(item) {
    if (item.crudo) return item.crudo;
    if (item.comentario) return `: ${item.comentario}\n\n`;
    if (item.fin === true) return 'data: [DONE]\n\n';
    if (item.evento) return `event: ${item.evento}\r\ndata: ${JSON.stringify(item.datos)}\r\n\r\n`;
    const chunk = { object: 'chat.completion.chunk', choices: [{ index: 0, delta: { content: item.delta } }] };
    return `data: ${JSON.stringify(chunk)}\n\n`;
  }

  const servidor = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    let cuerpo = '';
    for await (const c of req) cuerpo += c;
    if (req.method === 'GET' && url.pathname === '/__ultimo') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify(ultimo));
    }
    if (req.method === 'POST' && url.pathname === '/__modo') {
      modo = JSON.parse(cuerpo || '{}').modo || null;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ modo }));
    }
    ultimo = { metodo: req.method, ruta: url.pathname, cabeceras: req.headers, cuerpo };
    if (req.method === 'GET' && url.pathname === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ status: 'ok' }));
    }
    if (req.headers.authorization !== `Bearer ${clave}`) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: { message: 'Clave no válida' } }));
    }
    if (req.method === 'GET' && url.pathname === '/v1/models') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ object: 'list', data: [{ id: 'hermes-agent', object: 'model' }] }));
    }
    if (req.method === 'POST' && /^\/v1\/runs\/[^/]+\/approval$/.test(url.pathname)) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ object: 'hermes.run.approval_response', run_id: url.pathname.split('/')[3], resolved: 1 }));
    }
    if (req.method === 'POST' && url.pathname === '/v1/chat/completions') {
      const pedido = JSON.parse(cuerpo || '{}');
      if (modo && !pedido.stream) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ object: 'chat.completion', choices: [{ index: 0, message: { role: 'assistant', content: TEXTO_FALLO_INGLES }, finish_reason: 'error' }], hermes: { failed: true, error_code: 'agent_error' } }));
      }
      if (!pedido.stream) {
        const texto = GUION.filter((g) => g.delta !== undefined).map((g) => g.delta).join('');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ object: 'chat.completion', choices: [{ index: 0, message: { role: 'assistant', content: texto }, finish_reason: 'stop' }] }));
      }
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
      for (const item of modo ? bloquesFallo(modo) : GUION) {
        const texto = bloque(item);
        // Se parte cada bloque en dos escrituras para probar el parser con datos partidos.
        const mitad = Math.floor(texto.length / 2);
        res.write(texto.slice(0, mitad));
        await new Promise((r) => setTimeout(r, pausaMs));
        res.write(texto.slice(mitad));
        await new Promise((r) => setTimeout(r, pausaMs));
      }
      return res.end();
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'No existe' }));
  });
  return servidor;
}

const esPrincipal = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (esPrincipal) {
  const puerto = Number(process.env.MOCK_PUERTO || 8643);
  const clave = process.env.API_SERVER_KEY || CLAVE_PRUEBA;
  crearMock({ clave }).listen(puerto, '127.0.0.1', () => {
    console.log(`Simulador de Hermes en http://127.0.0.1:${puerto} (clave de prueba)`);
  });
}
