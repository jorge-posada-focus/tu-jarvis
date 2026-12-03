// Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
// Ayudantes compartidos por las pruebas. No es un archivo de pruebas.
import { spawn } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { crearParser } from '../server.mjs';

export const DIR_PANEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function puertoLibre() {
  return new Promise((resolver, rechazar) => {
    const s = net.createServer();
    s.on('error', rechazar);
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => resolver(p));
    });
  });
}

// Entorno limpio: nada del entorno del usuario ni un .env real pueden colarse en la prueba.
export function entornoAislado(extra = {}) {
  const base = {
    PATH: process.env.PATH,
    SystemRoot: process.env.SystemRoot,
    PANEL_ENV_RUTA: path.join(os.tmpdir(), `no-existe-panel-${process.pid}-${Date.now()}.env`),
  };
  return { ...base, ...extra };
}

export function pedir({ puerto, ruta = '/', metodo = 'GET', cabeceras = {}, cuerpo, host } = {}) {
  return new Promise((resolver, rechazar) => {
    const headers = { ...cabeceras };
    if (host !== undefined) headers.host = host;
    let data;
    if (cuerpo !== undefined) {
      data = typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo);
      if (!headers['content-type']) headers['content-type'] = 'application/json';
      headers['content-length'] = Buffer.byteLength(data);
    }
    const req = http.request({ host: '127.0.0.1', port: puerto, path: ruta, method: metodo, headers }, (r) => {
      let texto = '';
      r.setEncoding('utf8');
      r.on('data', (c) => { texto += c; });
      r.on('end', () => resolver({ status: r.statusCode, headers: r.headers, texto }));
      r.on('error', rechazar);
    });
    req.on('error', rechazar);
    if (data !== undefined) req.write(data);
    req.end();
  });
}

export function parsearSse(texto) {
  const eventos = [];
  const parser = crearParser((evento, dato) => {
    let datos;
    try {
      datos = JSON.parse(dato);
    } catch {
      datos = dato;
    }
    eventos.push({ evento, datos });
  });
  parser.push(texto);
  parser.fin();
  return eventos;
}

export async function obtenerToken(puerto) {
  const r = await pedir({ puerto, ruta: '/' });
  const m = /name="panel-token" content="([^"]+)"/.exec(r.texto);
  if (!m) throw new Error('La página no trae el token del panel');
  return m[1];
}

export async function arrancarPanel(extra = {}) {
  const puerto = await puertoLibre();
  const proc = spawn(process.execPath, [path.join(DIR_PANEL, 'server.mjs')], {
    env: entornoAislado({ PANEL_PUERTO: String(puerto), ...extra }),
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  let salida = '';
  await new Promise((resolver, rechazar) => {
    const limite = setTimeout(() => rechazar(new Error(`El panel no arrancó a tiempo: ${salida}`)), 8000);
    proc.stdout.on('data', (d) => {
      salida += d;
      if (salida.includes('listo en')) {
        clearTimeout(limite);
        resolver();
      }
    });
    proc.stderr.on('data', (d) => { salida += d; });
    proc.on('exit', (codigo) => {
      clearTimeout(limite);
      rechazar(new Error(`El panel se cerró con código ${codigo}: ${salida}`));
    });
  });
  let token;
  try {
    token = await obtenerToken(puerto);
  } catch (err) {
    proc.kill();
    throw err;
  }
  return {
    puerto,
    token,
    salida: () => salida,
    detener: () => {
      proc.kill();
    },
  };
}

export async function arrancarMock(clave) {
  const { crearMock } = await import('./mock-hermes.mjs');
  const puerto = await puertoLibre();
  const servidor = crearMock({ clave });
  await new Promise((r) => servidor.listen(puerto, '127.0.0.1', r));
  return {
    puerto,
    detener: () => {
      servidor.closeAllConnections?.();
      return new Promise((r) => servidor.close(r));
    },
  };
}
