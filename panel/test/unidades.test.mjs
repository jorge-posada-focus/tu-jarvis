// Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { crearParser, leerEnv, cargarConfig, fallaHermes, esSinModelo, MENSAJE_SIN_MODELO } from '../server.mjs';
import { frasesDe, elegirVoz } from '../public/voz.js';

test('frasesDe: parte por signos y no deja frases vacías', () => {
  assert.deepEqual(frasesDe('Hola. ¿Cómo estás?  Bien!'), ['Hola.', '¿Cómo estás?', 'Bien!']);
  assert.deepEqual(frasesDe('Sin punto al final'), ['Sin punto al final']);
  assert.deepEqual(frasesDe('   '), []);
});

test('frasesDe: una frase muy larga se corta en trozos de 200 caracteres o menos', () => {
  const larga = 'palabra '.repeat(80).trim();
  const trozos = frasesDe(larga);
  assert.ok(trozos.length > 1);
  for (const t of trozos) assert.ok(t.length <= 200);
  assert.equal(trozos.join(' '), larga);
});

test('fallaHermes: detecta finish_reason error, hermes.failed y error; un chunk normal no', () => {
  assert.equal(fallaHermes({ choices: [{ index: 0, delta: {}, finish_reason: 'error' }] }), true);
  assert.equal(fallaHermes({ choices: [{ index: 0, delta: {}, finish_reason: null }], hermes: { failed: true } }), true);
  assert.equal(fallaHermes({ error: { message: 'x' } }), true);
  assert.equal(fallaHermes({ choices: [{ index: 0, delta: { content: 'Hola' }, finish_reason: null }] }), false);
  assert.equal(fallaHermes({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] }), false);
});

test('esSinModelo: sin código o agent_error; otros códigos son fallo general', () => {
  assert.equal(esSinModelo(undefined), true);
  assert.equal(esSinModelo('agent_error'), true);
  assert.equal(esSinModelo('rate_limit'), false);
});

test('MENSAJE_SIN_MODELO está en español, sin texto en inglés ni claves', () => {
  assert.match(MENSAJE_SIN_MODELO, /modelo de IA/);
  assert.doesNotMatch(MENSAJE_SIN_MODELO, /provider|LLM|configured|\bkey\b/i);
});

test('elegirVoz: prefiere el idioma pedido y una voz natural', () => {
  const voces = [
    { name: 'Voz en inglés', lang: 'en-US' },
    { name: 'Helena', lang: 'es-ES' },
    { name: 'Dalia Natural', lang: 'es-MX' },
    { name: 'Raul', lang: 'es-MX' },
  ];
  assert.equal(elegirVoz(voces, 'es-MX').name, 'Dalia Natural');
  assert.equal(elegirVoz([{ name: 'x', lang: 'en-US' }], 'es-MX'), null);
});

function recoger(trozos) {
  const eventos = [];
  const p = crearParser((evento, dato) => eventos.push([evento, dato]));
  for (const t of trozos) p.push(t);
  p.fin();
  return eventos;
}

test('parser: un evento partido entre escrituras se reconstruye', () => {
  assert.deepEqual(
    recoger(['event: progreso\r\nda', 'ta: {"a":1}\r\n\r\n']),
    [['progreso', '{"a":1}']],
  );
});

test('parser: CR al final de un trozo con LF al inicio del siguiente cuenta como un solo fin de línea', () => {
  assert.deepEqual(recoger(['data: 1\r', '\n\r\n']), [['message', '1']]);
});

test('parser: ignora comentarios y une varias líneas data', () => {
  assert.deepEqual(
    recoger([': keepalive\n\ndata: uno\ndata: dos\n\n']),
    [['message', 'uno\ndos']],
  );
});

test('parser: fin() entrega un evento que no terminó con línea vacía', () => {
  assert.deepEqual(recoger(['data: final']), [['message', 'final']]);
});

function envTemporal(texto) {
  const ruta = path.join(os.tmpdir(), `panel-test-${process.pid}-${Math.random().toString(36).slice(2)}.env`);
  fs.writeFileSync(ruta, texto, 'utf8');
  return ruta;
}

test('leerEnv: comillas, comentarios y líneas vacías', () => {
  const ruta = envTemporal([
    '# comentario',
    'JARVIS_NOMBRE="Vega"',
    "TU_NOMBRE='Jorge'",
    'FASE=2 # comentario al final',
    '',
    'API_SERVER_KEY=abc#sin_espacio',
  ].join('\n'));
  try {
    const e = leerEnv(ruta);
    assert.equal(e.JARVIS_NOMBRE, 'Vega');
    assert.equal(e.TU_NOMBRE, 'Jorge');
    assert.equal(e.FASE, '2');
    assert.equal(e.API_SERVER_KEY, 'abc#sin_espacio');
  } finally {
    fs.rmSync(ruta, { force: true });
  }
});

test('leerEnv: archivo inexistente devuelve un objeto vacío', () => {
  assert.deepEqual(leerEnv(path.join(os.tmpdir(), 'no-existe-panel-xyz.env')), {});
});

test('cargarConfig: el proceso gana sobre el .env y los valores no válidos caen al defecto', () => {
  const ruta = envTemporal('PANEL_PUERTO=9001\nFASE=9\nPANEL_COLOR=#A1b2C3\nJARVIS_NOMBRE=Desdefile\n');
  try {
    const c = cargarConfig({ PANEL_ENV_RUTA: ruta, JARVIS_NOMBRE: 'Desdeproceso' });
    assert.equal(c.puerto, 9001);
    assert.equal(c.fase, '1');
    assert.equal(c.color, '#A1b2C3');
    assert.equal(c.nombre, 'Desdeproceso');
    const malo = cargarConfig({ PANEL_ENV_RUTA: ruta, PANEL_PUERTO: 'abc', PANEL_COLOR: '#fff' });
    assert.equal(malo.puerto, 8765);
    assert.equal(malo.color, '');
  } finally {
    fs.rmSync(ruta, { force: true });
  }
});
