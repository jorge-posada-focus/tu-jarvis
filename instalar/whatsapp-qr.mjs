// Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
// Vincula WhatsApp: corre el puente de Hermes en modo emparejamiento, dibuja el QR en una
// página que se abre en el navegador y espera a que lo escanees.
// Uso: node whatsapp-qr.mjs <carpeta-del-puente> <carpeta-de-sesion> <archivo-html> [--sin-abrir]
// Al conectar imprime una línea "CONECTADO <número>" (solo dígitos) y termina con código 0.
import { spawn, exec } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const [puente, sesion, html] = process.argv.slice(2);
const sinAbrir = process.argv.includes('--sin-abrir');
if (!puente || !sesion || !html) { console.error('Faltan argumentos.'); process.exit(2); }

// El codificador de QR viene con qrcode-terminal, que el puente ya instala.
const req = createRequire(path.join(puente, 'bridge.js'));
const QRCode = req('qrcode-terminal/vendor/QRCode');
const Nivel = req('qrcode-terminal/vendor/QRCode/QRErrorCorrectLevel');

function svg(texto) {
  const q = new QRCode(-1, Nivel.L);
  q.addData(texto);
  q.make();
  const n = q.getModuleCount();
  let celdas = '';
  for (let f = 0; f < n; f++) for (let c = 0; c < n; c++) if (q.isDark(f, c)) celdas += `M${c + 4},${f + 4}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${celdas}" fill="#000"/></svg>`;
}

function pagina(cuerpo, recargar) {
  return `<!doctype html><html lang="es"><meta charset="utf-8"><title>Vincular WhatsApp</title>
<style>body{font-family:system-ui,sans-serif;background:#111;color:#eee;text-align:center;padding:32px}
svg{width:min(80vw,360px);height:auto;border-radius:8px}ol{display:inline-block;text-align:left;line-height:1.7}</style>
${recargar ? '<meta http-equiv="refresh" content="3">' : ''}
${cuerpo}</html>`;
}

const PASOS = '<ol><li>Abre WhatsApp en tu celular.</li><li>Entra a Ajustes, Dispositivos vinculados.</li><li>Toca Vincular un dispositivo y apunta al código.</li></ol>';
const escribir = (c, r) => fs.writeFileSync(html, pagina(c, r));
let abierto = false;
function abrir() {
  if (abierto || sinAbrir) return;
  abierto = true;
  exec(`start "" "${html}"`);
}

fs.mkdirSync(sesion, { recursive: true });
escribir('<h2>Preparando el código…</h2>', true);
abrir();

const hijo = spawn(process.execPath, ['bridge.js', '--pair-only', '--pair-json', '--session', sesion], { cwd: puente });
// shortcut: un QR vence en unos 20 s y el puente emite uno nuevo; la página se recarga sola cada 3 s.
let fin = false;
const limite = setTimeout(() => { if (!fin) { console.error('TIEMPO_AGOTADO'); hijo.kill(); process.exit(3); } }, 5 * 60_000);

let resto = '';
hijo.stdout.on('data', (d) => {
  resto += d;
  const lineas = resto.split('\n');
  resto = lineas.pop();
  for (const l of lineas) {
    let e; try { e = JSON.parse(l); } catch { continue; }
    if (e.event === 'qr') escribir(`<h2>Escanea con WhatsApp</h2>${svg(e.qr)}<br>${PASOS}`, true);
    if (e.event === 'connected') {
      fin = true; clearTimeout(limite);
      escribir('<h2>Listo, WhatsApp quedó vinculado.</h2><p>Ya puedes cerrar esta pestaña.</p>', false);
      console.log('CONECTADO ' + String(e.user?.id || '').split(':')[0].split('@')[0].replace(/\D/g, ''));
    }
    if (e.event === 'error') { console.error('ERROR ' + (e.error || '')); }
  }
});
hijo.stderr.on('data', () => {});
hijo.on('exit', (codigo) => process.exit(fin ? 0 : (codigo || 1)));
