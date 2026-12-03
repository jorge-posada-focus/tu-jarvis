// Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancarPanel, arrancarMock, pedir, parsearSse, puertoLibre } from './ayudas.mjs';
import { CLAVE_PRUEBA, RUN_PRUEBA, TEXTO_ESPERADO, TEXTO_FALLO_INGLES } from './mock-hermes.mjs';
import { MENSAJE_SIN_MODELO } from '../server.mjs';

// Todo va en vivo y en el orden en que Hermes lo manda.
const ORDEN_ESPERADO = [
  'estado', 'texto', 'texto', 'progreso', 'progreso', 'texto', 'aprobacion', 'texto', 'texto', 'texto', 'texto', 'fin',
];

let mock;
let P;

before(async () => {
  mock = await arrancarMock(CLAVE_PRUEBA);
  P = await arrancarPanel({
    API_SERVER_PORT: String(mock.puerto),
    API_SERVER_KEY: CLAVE_PRUEBA,
    FASE: '2',
    PANEL_COLOR: '#ff8800',
    JARVIS_NOMBRE: 'Vega',
  });
});
after(async () => {
  P?.detener();
  await mock?.detener();
});

const cab = () => ({ 'x-panel-token': P.token });

test('estado: Hermes en línea, color y fase desde la configuración', async () => {
  const r = await pedir({ puerto: P.puerto, ruta: '/api/estado', cabeceras: cab() });
  const e = JSON.parse(r.texto);
  assert.equal(e.hermes.en_linea, true);
  assert.equal(e.hermes.clave_configurada, true);
  assert.equal(e.fase, '2');
  assert.equal(e.color, '#ff8800');
  assert.equal(e.nombre, 'Vega');
  assert.equal(e.zonas.llamar, false);
});

test('chat: progreso y permiso llegan en orden; el texto llega completo al final', async () => {
  const r = await pedir({ puerto: P.puerto, ruta: '/api/chat', metodo: 'POST', cabeceras: cab(), cuerpo: { mensaje: 'hola' } });
  assert.equal(r.status, 200);
  assert.match(r.headers['content-type'], /text\/event-stream/);
  const eventos = parsearSse(r.texto);
  assert.deepEqual(eventos.map((e) => e.evento), ORDEN_ESPERADO);
  const texto = eventos.filter((e) => e.evento === 'texto').map((e) => e.datos.texto).join('');
  assert.equal(texto, TEXTO_ESPERADO);
  const progreso = eventos.find((e) => e.evento === 'progreso');
  assert.equal(progreso.datos.label, 'ls tareas');
  const apro = eventos.find((e) => e.evento === 'aprobacion');
  assert.equal(apro.datos.run_id, RUN_PRUEBA);
  assert.equal(apro.datos.execution_generation, 1);
});

test('chat: la clave de Hermes nunca llega al navegador', async () => {
  const r = await pedir({ puerto: P.puerto, ruta: '/api/chat', metodo: 'POST', cabeceras: cab(), cuerpo: { mensaje: 'hola' } });
  assert.ok(!r.texto.includes(CLAVE_PRUEBA));
  const e = await pedir({ puerto: P.puerto, ruta: '/api/estado', cabeceras: cab() });
  assert.ok(!e.texto.includes(CLAVE_PRUEBA));
  const h = await pedir({ puerto: P.puerto, ruta: '/' });
  assert.ok(!h.texto.includes(CLAVE_PRUEBA));
});

test('chat: Hermes recibe la clave como Bearer y la sesión fija', async () => {
  await pedir({ puerto: P.puerto, ruta: '/api/chat', metodo: 'POST', cabeceras: cab(), cuerpo: { mensaje: 'otra' } });
  const ult = JSON.parse((await pedir({ puerto: mock.puerto, ruta: '/__ultimo' })).texto);
  assert.equal(ult.cabeceras.authorization, `Bearer ${CLAVE_PRUEBA}`);
  assert.equal(ult.cabeceras['x-hermes-session-id'], 'jarvis-panel-persona');
  const cuerpo = JSON.parse(ult.cuerpo);
  assert.equal(cuerpo.stream, true);
  assert.equal(cuerpo.model, 'hermes-agent');
});

test('aprobación: se reenvía como choice once o deny, y el rechazo también llega', async () => {
  const si = await pedir({
    puerto: P.puerto, ruta: '/api/aprobacion', metodo: 'POST', cabeceras: cab(),
    cuerpo: { run_id: RUN_PRUEBA, aprobado: true, request_id: 'req-1', execution_generation: 1 },
  });
  assert.equal(si.status, 200);
  assert.equal(JSON.parse(si.texto).decision, 'once');
  let ult = JSON.parse((await pedir({ puerto: mock.puerto, ruta: '/__ultimo' })).texto);
  assert.equal(ult.ruta, `/v1/runs/${RUN_PRUEBA}/approval`);
  assert.deepEqual(JSON.parse(ult.cuerpo), { choice: 'once', request_id: 'req-1', execution_generation: 1 });

  await pedir({ puerto: P.puerto, ruta: '/api/aprobacion', metodo: 'POST', cabeceras: cab(), cuerpo: { run_id: RUN_PRUEBA, aprobado: false, request_id: 'req-1', execution_generation: 1 } });
  ult = JSON.parse((await pedir({ puerto: mock.puerto, ruta: '/__ultimo' })).texto);
  assert.deepEqual(JSON.parse(ult.cuerpo), { choice: 'deny', request_id: 'req-1', execution_generation: 1 });
});

test('aprobación: identificadores raros o campos faltantes dan 400', async () => {
  const malo = await pedir({ puerto: P.puerto, ruta: '/api/aprobacion', metodo: 'POST', cabeceras: cab(), cuerpo: { run_id: '../x', aprobado: true } });
  assert.equal(malo.status, 400);
  const sin = await pedir({ puerto: P.puerto, ruta: '/api/aprobacion', metodo: 'POST', cabeceras: cab(), cuerpo: { run_id: RUN_PRUEBA } });
  assert.equal(sin.status, 400);
});

test('clave de Hermes incorrecta: error claro sin la clave', async () => {
  const otro = await arrancarMock('otra-clave-de-prueba-999');
  const p = await arrancarPanel({ API_SERVER_PORT: String(otro.puerto), API_SERVER_KEY: CLAVE_PRUEBA });
  try {
    const r = await pedir({ puerto: p.puerto, ruta: '/api/chat', metodo: 'POST', cabeceras: { 'x-panel-token': p.token }, cuerpo: { mensaje: 'hola' } });
    assert.equal(r.status, 502);
    assert.match(JSON.parse(r.texto).error, /API_SERVER_KEY/);
    assert.ok(!r.texto.includes(CLAVE_PRUEBA));
  } finally {
    p.detener();
    await otro.detener();
  }
});

test('Hermes apagado: el panel lo dice y dice qué hacer', async () => {
  const cerrado = await puertoLibre();
  const p = await arrancarPanel({ API_SERVER_PORT: String(cerrado), API_SERVER_KEY: CLAVE_PRUEBA });
  try {
    const e = JSON.parse((await pedir({ puerto: p.puerto, ruta: '/api/estado', cabeceras: { 'x-panel-token': p.token } })).texto);
    assert.equal(e.hermes.en_linea, false);
    const r = await pedir({ puerto: p.puerto, ruta: '/api/chat', metodo: 'POST', cabeceras: { 'x-panel-token': p.token }, cuerpo: { mensaje: 'hola' } });
    assert.equal(r.status, 503);
    const cuerpo = JSON.parse(r.texto);
    assert.match(cuerpo.error, /no responde/);
    assert.match(cuerpo.que_hacer, /script iniciar/);
    assert.match(cuerpo.que_hacer, /parar/);
    assert.doesNotMatch(JSON.stringify(cuerpo), /ventana/);
    assert.ok(!r.texto.includes(CLAVE_PRUEBA));
  } finally {
    p.detener();
  }
});

test('sin API_SERVER_KEY, chat y aprobación dan error claro', async () => {
  const p = await arrancarPanel({});
  try {
    const h = { 'x-panel-token': p.token };
    const r = await pedir({ puerto: p.puerto, ruta: '/api/chat', metodo: 'POST', cabeceras: h, cuerpo: { mensaje: 'hola' } });
    assert.equal(r.status, 503);
    assert.match(JSON.parse(r.texto).error, /Falta API_SERVER_KEY/);
    const a = await pedir({ puerto: p.puerto, ruta: '/api/aprobacion', metodo: 'POST', cabeceras: h, cuerpo: { run_id: RUN_PRUEBA, aprobado: true } });
    assert.equal(a.status, 503);
  } finally {
    p.detener();
  }
});

test('clave de Hermes demasiado corta se dice como tal', async () => {
  const p = await arrancarPanel({ API_SERVER_KEY: 'corta' });
  try {
    const r = await pedir({ puerto: p.puerto, ruta: '/api/chat', metodo: 'POST', cabeceras: { 'x-panel-token': p.token }, cuerpo: { mensaje: 'hola' } });
    assert.equal(r.status, 503);
    assert.match(JSON.parse(r.texto).error, /menos de 16/);
  } finally {
    p.detener();
  }
});

test('voz y llamada sin claves de ElevenLabs: error claro', async () => {
  const p = await arrancarPanel({});
  try {
    const h = { 'x-panel-token': p.token };
    const hablar = await pedir({ puerto: p.puerto, ruta: '/api/voz/hablar', metodo: 'POST', cabeceras: h, cuerpo: { texto: 'hola' } });
    assert.equal(hablar.status, 503);
    assert.match(JSON.parse(hablar.texto).error, /ELEVENLABS_API_KEY/);
    const trans = await pedir({ puerto: p.puerto, ruta: '/api/voz/transcribir', metodo: 'POST', cabeceras: { ...h, 'content-type': 'audio/webm' }, cuerpo: 'abc' });
    assert.equal(trans.status, 503);
    const firma = await pedir({ puerto: p.puerto, ruta: '/api/llamada/firma', cabeceras: h });
    assert.equal(firma.status, 503);
    assert.match(JSON.parse(firma.texto).error, /fase 3/);
    const herr = await pedir({ puerto: p.puerto, ruta: '/api/llamada/herramienta', metodo: 'POST', cabeceras: h, cuerpo: {} });
    assert.equal(herr.status, 503);
  } finally {
    p.detener();
  }
});

// Hermes sin modelo de IA responde 200 con el fallo dentro del stream (ver PRUEBAS-HECHAS.md).
async function panelConFallo(modo) {
  const mock = await arrancarMock(CLAVE_PRUEBA);
  await pedir({ puerto: mock.puerto, ruta: '/__modo', metodo: 'POST', cuerpo: { modo } });
  const p = await arrancarPanel({ API_SERVER_PORT: String(mock.puerto), API_SERVER_KEY: CLAVE_PRUEBA });
  return {
    p,
    mock,
    cerrar: async () => {
      p.detener();
      await mock.detener();
    },
  };
}

for (const modo of ['finish', 'hermes']) {
  test(`fallo sin modelo (${modo}): el inglés no llega al navegador y el aviso sale en español`, async () => {
    const { p, cerrar } = await panelConFallo(modo);
    try {
      const r = await pedir({ puerto: p.puerto, ruta: '/api/chat', metodo: 'POST', cabeceras: { 'x-panel-token': p.token }, cuerpo: { mensaje: 'hola' } });
      assert.equal(r.status, 200);
      const eventos = parsearSse(r.texto);
      assert.equal(eventos.filter((e) => e.evento === 'texto').length, 0, 'no debe aparecer texto del asistente');
      const err = eventos.find((e) => e.evento === 'error');
      assert.ok(err, 'debe haber un evento de error');
      assert.equal(err.datos.mensaje, MENSAJE_SIN_MODELO);
      assert.equal(err.datos.sin_modelo, true);
      assert.match(err.datos.mensaje, /MODELO_PROVEEDOR, MODELO_ID y MODELO_CLAVE/);
      assert.ok(!r.texto.includes(TEXTO_FALLO_INGLES), 'se filtró el texto en inglés');
      for (const palabra of ['provider', 'LLM', 'hermes model']) {
        assert.ok(!r.texto.includes(palabra), `se filtró "${palabra}"`);
      }
      assert.ok(!r.texto.includes(CLAVE_PRUEBA));
    } finally {
      await cerrar();
    }
  });
}

test('estado: tras un fallo sin modelo, Hermes figura en línea pero sin modelo; con un chat bueno vuelve a ok', async () => {
  const { p, mock, cerrar } = await panelConFallo('finish');
  try {
    const h = { 'x-panel-token': p.token };
    await pedir({ puerto: p.puerto, ruta: '/api/chat', metodo: 'POST', cabeceras: h, cuerpo: { mensaje: 'hola' } });
    let e = JSON.parse((await pedir({ puerto: p.puerto, ruta: '/api/estado', cabeceras: h })).texto);
    assert.equal(e.hermes.en_linea, true);
    assert.equal(e.hermes.modelo, 'sin_modelo');
    await pedir({ puerto: mock.puerto, ruta: '/__modo', metodo: 'POST', cuerpo: { modo: null } });
    const bueno = await pedir({ puerto: p.puerto, ruta: '/api/chat', metodo: 'POST', cabeceras: h, cuerpo: { mensaje: 'hola' } });
    assert.ok(parsearSse(bueno.texto).some((x) => x.evento === 'texto'));
    e = JSON.parse((await pedir({ puerto: p.puerto, ruta: '/api/estado', cabeceras: h })).texto);
    assert.equal(e.hermes.modelo, 'ok');
  } finally {
    await cerrar();
  }
});

test('nombre con HTML se escapa en la página; color inválido se descarta', async () => {
  const cerrado = await puertoLibre();
  const p = await arrancarPanel({ JARVIS_NOMBRE: '<img src=x onerror=alert(1)>', PANEL_COLOR: 'rojo', API_SERVER_PORT: String(cerrado) });
  try {
    const r = await pedir({ puerto: p.puerto, ruta: '/' });
    assert.ok(!r.texto.includes('<img src=x'));
    assert.ok(r.texto.includes('&lt;img'));
    const e = JSON.parse((await pedir({ puerto: p.puerto, ruta: '/api/estado', cabeceras: { 'x-panel-token': p.token } })).texto);
    assert.equal(e.color, '');
    assert.equal(e.hermes.en_linea, false);
  } finally {
    p.detener();
  }
});
