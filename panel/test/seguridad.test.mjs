// Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import os from 'node:os';
import { arrancarPanel, pedir } from './ayudas.mjs';

let P;
before(async () => {
  P = await arrancarPanel({ API_SERVER_PORT: '1', API_SERVER_KEY: '' });
});
after(() => P?.detener());

const bien = () => ({ 'x-panel-token': P.token });

test('escucha en 127.0.0.1 y no responde por las direcciones de la red', async (t) => {
  assert.match(P.salida(), new RegExp(`http://localhost:${P.puerto}`));
  assert.match(P.salida(), /script parar/);
  assert.doesNotMatch(P.salida(), /Ctrl\+C|ventana/);
  const ips = Object.values(os.networkInterfaces()).flat()
    .filter((i) => i.family === 'IPv4' && !i.internal)
    .map((i) => i.address);
  if (ips.length === 0) {
    t.skip('Este equipo no tiene una dirección de red externa; la comprobación no se pudo hacer');
    return;
  }
  for (const ip of ips) {
    const resultado = await new Promise((resolver) => {
      const s = net.connect({ host: ip, port: P.puerto });
      s.setTimeout(2000);
      s.on('connect', () => { s.destroy(); resolver('conectó'); });
      s.on('error', (e) => resolver(e.code));
      s.on('timeout', () => { s.destroy(); resolver('timeout'); });
    });
    assert.notEqual(resultado, 'conectó', `El panel respondió en ${ip}`);
  }
});

test('sin token, /api da 403', async () => {
  const r = await pedir({ puerto: P.puerto, ruta: '/api/estado' });
  assert.equal(r.status, 403);
});

test('token malo da 403', async () => {
  const r = await pedir({ puerto: P.puerto, ruta: '/api/estado', cabeceras: { 'x-panel-token': 'malo' } });
  assert.equal(r.status, 403);
});

test('token bueno da 200', async () => {
  const r = await pedir({ puerto: P.puerto, ruta: '/api/estado', cabeceras: bien() });
  assert.equal(r.status, 200);
  assert.equal(JSON.parse(r.texto).nombre, 'Jarvis');
});

test('Host falso da 403, aunque el token sea bueno', async () => {
  for (const host of [`evil.test:${P.puerto}`, 'localhost:1', `127.0.0.1:${P.puerto + 1}`, 'localhost']) {
    const r = await pedir({ puerto: P.puerto, ruta: '/api/estado', cabeceras: bien(), host });
    assert.equal(r.status, 403, `Host ${host} debía dar 403`);
  }
});

test('Host localhost y 127.0.0.1 con el puerto propio se aceptan', async () => {
  for (const host of [`localhost:${P.puerto}`, `127.0.0.1:${P.puerto}`]) {
    const r = await pedir({ puerto: P.puerto, ruta: '/api/estado', cabeceras: bien(), host });
    assert.equal(r.status, 200, `Host ${host} debía pasar`);
  }
});

test('Origin ajeno o null da 403', async () => {
  for (const origin of ['http://evil.test', 'https://localhost:' + P.puerto, 'null']) {
    const r = await pedir({ puerto: P.puerto, ruta: '/api/estado', cabeceras: { ...bien(), origin } });
    assert.equal(r.status, 403, `Origin ${origin} debía dar 403`);
  }
});

test('Origin propio se acepta', async () => {
  const r = await pedir({ puerto: P.puerto, ruta: '/api/estado', cabeceras: { ...bien(), origin: `http://localhost:${P.puerto}` } });
  assert.equal(r.status, 200);
});

test('no hay CORS: ni preflight ni cabecera Access-Control', async () => {
  const pre = await pedir({ puerto: P.puerto, ruta: '/api/chat', metodo: 'OPTIONS', cabeceras: { origin: `http://localhost:${P.puerto}` } });
  assert.equal(pre.status, 405);
  const r = await pedir({ puerto: P.puerto, ruta: '/api/estado', cabeceras: bien() });
  assert.equal(r.headers['access-control-allow-origin'], undefined);
  assert.equal(pre.headers['access-control-allow-origin'], undefined);
});

test('la página lleva el token y se niega a ser embebida', async () => {
  const r = await pedir({ puerto: P.puerto, ruta: '/' });
  assert.equal(r.status, 200);
  assert.ok(r.texto.includes(`content="${P.token}"`), 'el token no está en el HTML');
  assert.equal(r.headers['x-frame-options'], 'DENY');
  assert.match(r.headers['content-security-policy'], /frame-ancestors 'none'/);
  assert.match(r.headers['content-security-policy'], /connect-src 'self'/);
});

test('rutas fuera de public/ y rutas /api desconocidas no se sirven', async () => {
  const a = await pedir({ puerto: P.puerto, ruta: '/..%2Fserver.mjs' });
  assert.equal(a.status, 404);
  assert.ok(!a.texto.includes('crearServidor'));
  const b = await pedir({ puerto: P.puerto, ruta: '/%2e%2e/package.json' });
  assert.equal(b.status, 404);
  const c = await pedir({ puerto: P.puerto, ruta: '/api/no-existe', cabeceras: bien() });
  assert.equal(c.status, 404);
});

test('POST de chat con texto plano da 415', async () => {
  const r = await pedir({
    puerto: P.puerto,
    ruta: '/api/chat',
    metodo: 'POST',
    cabeceras: { ...bien(), 'content-type': 'text/plain' },
    cuerpo: 'hola',
  });
  assert.equal(r.status, 415);
});
