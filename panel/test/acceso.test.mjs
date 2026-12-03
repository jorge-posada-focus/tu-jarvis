// Tu Jarvis · creado por Jorge Posada (Focus) · https://recursos.focusagents.cloud/tu-propio-jarvis/
// Acceso por internet con contraseña: lo que debe pasar y lo que no.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import { cargarConfig, crearServidor } from '../server.mjs';
import { pedir } from './ayudas.mjs';

const CLAVE = 'una-clave-larga-de-prueba';
const DOMINIO = 'jarvis.ejemplo.com';
let servidor;
let puerto;

before(async () => {
  const config = cargarConfig({
    PANEL_ENV_RUTA: path.join(os.tmpdir(), `sin-env-${process.pid}.env`),
    PANEL_CLAVE: CLAVE,
    PANEL_DOMINIO: `https://${DOMINIO}/`,
    API_SERVER_PORT: '1',
  });
  servidor = crearServidor(config);
  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  puerto = servidor.address().port;
  // el panel compara el Host con su propio puerto: se prueba como llega desde el proxy
});
after(() => servidor?.close());

const entrar = (clave, extra = {}) => pedir({
  puerto, ruta: '/login', metodo: 'POST', host: DOMINIO,
  cabeceras: { 'content-type': 'application/x-www-form-urlencoded', origin: `https://${DOMINIO}`, 'x-forwarded-proto': 'https', ...extra },
  cuerpo: `clave=${encodeURIComponent(clave)}`,
});

test('sin sesión, la página principal manda al acceso y la API da 401', async () => {
  const a = await pedir({ puerto, ruta: '/', host: DOMINIO });
  assert.equal(a.status, 302);
  assert.equal(a.headers.location, '/login');
  const b = await pedir({ puerto, ruta: '/api/estado', host: DOMINIO });
  assert.equal(b.status, 401);
  const c = await pedir({ puerto, ruta: '/app.js', host: DOMINIO });
  assert.equal(c.status, 302);
});

test('la página de acceso se ve y no filtra nada del panel', async () => {
  const r = await pedir({ puerto, ruta: '/login', host: DOMINIO });
  assert.equal(r.status, 200);
  assert.match(r.texto, /type="password"/);
  assert.doesNotMatch(r.texto, /panel-token/);
  assert.match(r.headers['content-security-policy'], /form-action 'self'/);
});

test('un Host desconocido sigue bloqueado', async () => {
  const r = await pedir({ puerto, ruta: '/login', host: 'otro.sitio.com' });
  assert.equal(r.status, 403);
});

test('contraseña incorrecta: 401, sin cookie', async () => {
  const r = await entrar('mala-clave', { 'x-forwarded-for': '10.0.0.1' });
  assert.equal(r.status, 401);
  assert.equal(r.headers['set-cookie'], undefined);
});

test('contraseña correcta: cookie segura y acceso al panel', async () => {
  const r = await entrar(CLAVE, { 'x-forwarded-for': '10.0.0.2' });
  assert.equal(r.status, 303);
  const cookie = r.headers['set-cookie'][0];
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Strict/);
  assert.match(cookie, /Secure/);
  const sesion = cookie.split(';')[0];
  const panel = await pedir({ puerto, ruta: '/', host: DOMINIO, cabeceras: { cookie: sesion } });
  assert.equal(panel.status, 200);
  assert.match(panel.texto, /panel-token/);
  const falsa = await pedir({ puerto, ruta: '/', host: DOMINIO, cabeceras: { cookie: 'jarvis_sesion=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' } });
  assert.equal(falsa.status, 302);
});

test('tras 5 intentos fallidos desde la misma dirección, bloquea 15 minutos', async () => {
  const ip = { 'x-forwarded-for': '10.0.0.9' };
  for (let i = 0; i < 5; i++) assert.equal((await entrar('x' + i, ip)).status, 401);
  const bloqueado = await entrar(CLAVE, ip);
  assert.equal(bloqueado.status, 429);
  const otra = await entrar(CLAVE, { 'x-forwarded-for': '10.0.0.10' });
  assert.equal(otra.status, 303);
});

test('sin PANEL_CLAVE el panel sigue como antes (sin contraseña)', async () => {
  const config = cargarConfig({ PANEL_ENV_RUTA: path.join(os.tmpdir(), `sin-env2-${process.pid}.env`), API_SERVER_PORT: '1' });
  const s = crearServidor(config);
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  const p = s.address().port;
  const r = await pedir({ puerto: p, ruta: '/', host: '127.0.0.1:8765' });
  s.close();
  assert.equal(r.status, 200);
});
