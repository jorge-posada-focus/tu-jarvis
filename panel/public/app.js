// Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
import { crearNucleo } from './nucleo.js';
import { crearParser } from './sse.mjs';
import { hayDictado, haySintesis, crearDictado, seguirNivel, crearHabla, activarEleven, usaEleven } from './voz.js';
import { correrDemo } from './demo.js';

const $ = (id) => document.getElementById(id);
const meta = (nombre) => document.querySelector(`meta[name="${nombre}"]`)?.content || '';
const TOKEN = meta('panel-token');
const DEMO = new URLSearchParams(location.search).get('demo') === '1';
const FONDO = '#02070d';
const ALERTA = '#ff7a66';
// Cian por defecto. Para verde fosforo: PANEL_COLOR=#6bff9a en el .env.
const ACENTO_DEFECTO = '#3fd9ff';
const INTERVALO_ESTADO = 15000;

const almacen = {
  get(clave) {
    try {
      return localStorage.getItem(clave);
    } catch {
      return null;
    }
  },
  set(clave, valor) {
    try {
      localStorage.setItem(clave, valor);
    } catch {
      /* sin almacenamiento: el panel funciona igual */
    }
  },
};

const ui = {
  nombre: $('nombre'),
  hermes: $('hermes-estado'),
  fase: $('fase'),
  hora: $('hora'),
  estadoTexto: $('estado-texto'),
  demoEtiqueta: $('demo-etiqueta'),
  registro: $('registro'),
  formulario: $('formulario'),
  entrada: $('entrada'),
  enviar: $('enviar'),
  microfono: $('microfono'),
  idioma: $('idioma'),
  modoMicro: $('modo-micro'),
  respVoz: $('responder-voz'),
  vozInfo: $('voz-info'),
  avisoVoz: $('aviso-voz'),
  confirmarVoz: $('confirmar-voz'),
  cancelarVoz: $('cancelar-voz'),
  animacion: $('animacion'),
  tabs: [$('tab-escribir'), $('tab-hablar'), $('tab-llamar')],
  zonas: { escribir: $('zona-escribir'), hablar: $('zona-hablar'), llamar: $('zona-llamar') },
  bitacora: $('bitacora'),
  segundos: $('segundos'),
  fecha: $('fecha'),
  tarea: $('tarea'),
  sesion: $('sesion'),
  vozIndicador: $('voz-indicador'),
  vozIndicadorTexto: $('voz-indicador').querySelector('span'),
  vozEstado: $('voz-estado'),
  acciones: $('acciones-lista'),
  accionesCuenta: $('acciones-cuenta'),
  herramientas: $('herramientas-lista'),
  holoNombre: $('holo-nombre'),
  estadoCodigo: $('estado-codigo'),
  verActividad: $('ver-actividad'),
  verSistema: $('ver-sistema'),
};

const nucleo = crearNucleo($('nucleo'), {
  nucleo: $('lienzo'),
  holo: $('holo-area'),
  onda: $('onda'),
  paneles: ['p-sistema', 'p-herramientas', 'p-holo', 'p-voz', 'p-actividad', 'conversacion'].map($),
});
let nombreAsistente = 'Jarvis';
let enCurso = false;
let escuchando = false;
let dictado = null;
let quitarNivel = null;
let ultimoErrorVoz = '';
let vistaActual = 'escribir';
let aprobacionesPendientes = 0;

// Con un permiso sin responder, el nucleo sigue en espera aunque la respuesta haya terminado.
function estadoDeReposo() {
  return aprobacionesPendientes > 0 ? 'espera' : 'reposo';
}

// ---------- Paneles de datos: solo datos reales de esta sesion ----------

const sesion = {
  inicio: Date.now(),
  panelOk: null, // si /api/estado respondio la ultima vez
  hermes: null, // hermes.en_linea de /api/estado o del chat
  modelo: 'desconocido', // ok cuando llega texto real de Hermes o /api/estado lo dice
  mensajes: 0, // mensajes tuyos y de Hermes en esta pestaña
  herramientas: 0, // eventos de progreso con status distinto de completed
  porPrefijo: new Map(), // prefijo del nombre real de la herramienta (GMAIL, GOOGLEDOCS...) -> veces
  respuestaMs: null, // del envio a la primera palabra, medido aqui
  tEnvio: 0,
  estado: 'reposo',
};
// Escalas declaradas de las barras (se muestran rotuladas en el panel).
const ESCALA = { mensajes: 50, herramientas: 20, respuestaMs: 10000 };

const dosDigitos = (n) => String(n).padStart(2, '0');
function duracion(ms) {
  const s = Math.floor(ms / 1000);
  return `${dosDigitos(Math.floor(s / 3600))}:${dosDigitos(Math.floor((s % 3600) / 60))}:${dosDigitos(s % 60)}`;
}
const segundos = (ms) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`;

function barra(id, valor, fraccion, estado) {
  const li = $(id);
  li.dataset.estado = estado;
  li.querySelector('.val').textContent = valor;
  const resto = 100 - Math.max(0, Math.min(1, fraccion)) * 100;
  li.querySelector('.pista i').style.clipPath = `inset(0 ${resto.toFixed(1)}% 0 0)`;
}

function pintarModulos() {
  const s = sesion;
  // Hermes: en línea segun /api/estado o el ultimo chat. En demo se dice simulado.
  if (DEMO) barra('b-hermes', 'Simulado', 1, 'ok');
  else if (s.hermes === null) barra('b-hermes', 'Revisando', 0, 'vacio');
  else barra('b-hermes', s.hermes ? 'En línea' : 'No responde', s.hermes ? 1 : 0, s.hermes ? 'ok' : 'alerta');
  // Modelo: ok solo con texto real de Hermes o si /api/estado lo confirma.
  if (DEMO) barra('b-modelo', 'Simulado', 1, 'ok');
  else if (s.modelo === 'sin_modelo') barra('b-modelo', 'Sin modelo', 0, 'alerta');
  else if (s.modelo === 'ok') barra('b-modelo', 'Conectado', 1, 'ok');
  else barra('b-modelo', 'Sin comprobar', 0, 'vacio');
  barra('b-mensajes', String(s.mensajes), s.mensajes / ESCALA.mensajes, s.mensajes ? 'ok' : 'vacio');
  barra('b-herramientas', String(s.herramientas), s.herramientas / ESCALA.herramientas, s.herramientas ? 'ok' : 'vacio');
  if (s.respuestaMs === null) barra('b-respuesta', 'Sin datos', 0, 'vacio');
  else barra('b-respuesta', segundos(s.respuestaMs), s.respuestaMs / ESCALA.respuestaMs, 'ok');

  const conexion = DEMO ? 'Demostración local' : s.panelOk === null ? 'Conectando' : s.panelOk ? 'Panel en línea' : 'Panel sin conexión';
  ui.sesion.textContent = `${conexion} · sesión ${duracion(Date.now() - s.inicio)}`;

  // Voz: lo que el navegador permite y si está escuchando o hablando ahora.
  const dic = hayDictado();
  const sin = haySintesis();
  let indicador = dic ? 'Comando de voz disponible' : 'Voz no disponible en este navegador';
  let estadoVoz = dic || sin ? 'ok' : 'apagado';
  let detalle = dic ? 'Micrófono en espera. Elige Hablar abajo.' : sin ? 'Este navegador solo lee en voz alta.' : 'Escribe en Comunicaciones.';
  if (s.estado === 'escuchando') {
    indicador = 'Escuchando';
    estadoVoz = 'activo';
    detalle = 'Nivel real del micrófono';
  } else if (s.estado === 'hablando') {
    indicador = 'Hablando';
    estadoVoz = 'activo';
    detalle = 'Leyendo la respuesta en voz alta';
  }
  ui.vozIndicador.dataset.estado = estadoVoz;
  ui.vozIndicadorTexto.textContent = indicador;
  ui.vozEstado.textContent = detalle;
}

function fijarNivel(n) {
  nucleo.setNivel(n);
}

const MAX_BITACORA = 3;
function registrar(texto, tipo = '') {
  const li = document.createElement('li');
  if (tipo) li.className = tipo;
  const t = document.createElement('time');
  t.textContent = new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const p = document.createElement('span');
  p.textContent = texto;
  li.append(t, p);
  ui.bitacora.append(li);
  while (ui.bitacora.children.length > MAX_BITACORA) ui.bitacora.firstElementChild.remove();
}

// ---------- Registro de acciones y herramientas ----------

const TEXTO_ACCION = {
  ejecutando: 'Ejecutando',
  completada: 'Completada',
  'sin-confirmar': 'Sin confirmar',
  esperando: 'Esperando tu decisión',
  aceptado: 'Aceptado',
  rechazado: 'Rechazado',
  demo: 'Demostración',
  'sin-id': 'Sin identificador',
};
const MAX_ACCIONES = 12;
let accionEnCurso = null;

function pintarCuentaAcciones() {
  ui.accionesCuenta.textContent = String(ui.acciones.querySelectorAll('li.accion').length);
}

function vaciarAcciones() {
  const li = document.createElement('li');
  li.className = 'vacio';
  li.textContent = 'Sin acciones en esta sesión. Aquí aparecen las herramientas que use y los permisos que pida.';
  ui.acciones.replaceChildren(li);
  accionEnCurso = null;
  pintarCuentaAcciones();
}

// Crea una fila del registro. tipo: herramienta o permiso. Devuelve una funcion para cambiar su estado.
function nuevaAccion(tipo, texto, nombreTecnico, estado) {
  ui.acciones.querySelector('.vacio')?.remove();
  const li = document.createElement('li');
  li.className = `accion ${tipo}`;
  const ico = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  ico.setAttribute('aria-hidden', 'true');
  ico.setAttribute('class', 'accion-ico');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', tipo === 'permiso' ? '#i-alerta' : '#i-herramienta');
  ico.append(use);
  const cuerpo = document.createElement('div');
  cuerpo.className = 'accion-texto';
  const t = document.createElement('span');
  t.className = 'accion-label';
  t.textContent = texto;
  const meta = document.createElement('div');
  meta.className = 'accion-meta';
  const chip = document.createElement('span');
  chip.className = 'accion-estado';
  const hora = document.createElement('time');
  hora.textContent = new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  meta.append(chip, hora);
  cuerpo.append(t);
  if (nombreTecnico) {
    const n = document.createElement('code');
    n.textContent = nombreTecnico;
    cuerpo.append(n);
  }
  cuerpo.append(meta);
  li.append(ico, cuerpo);
  ui.acciones.prepend(li);
  while (ui.acciones.children.length > MAX_ACCIONES) ui.acciones.lastElementChild.remove();
  const fijar = (nuevo) => {
    li.dataset.estado = nuevo;
    chip.textContent = TEXTO_ACCION[nuevo] || nuevo;
  };
  fijar(estado);
  pintarCuentaAcciones();
  return fijar;
}

function pintarHerramientas() {
  if (!sesion.porPrefijo.size) {
    const li = document.createElement('li');
    li.className = 'vacio';
    li.textContent = 'Ninguna todavía';
    ui.herramientas.replaceChildren(li);
    return;
  }
  const filas = [...sesion.porPrefijo.entries()].sort((a, b) => b[1] - a[1]).map(([prefijo, veces]) => {
    const li = document.createElement('li');
    const n = document.createElement('span');
    n.textContent = prefijo;
    const v = document.createElement('b');
    v.textContent = `${veces}`;
    li.append(n, v);
    return li;
  });
  ui.herramientas.replaceChildren(...filas);
}

// Prefijo del nombre real (GMAIL_SEND_EMAIL -> GMAIL). Sin nombre tecnico se agrupa aparte.
function prefijoDe(tool) {
  const limpio = String(tool || '').trim();
  if (!limpio) return 'Sin nombre técnico';
  return limpio.split(/[_.:\s-]/)[0].toUpperCase().slice(0, 24) || 'Sin nombre técnico';
}

function contarHerramienta(label, tool = '') {
  sesion.herramientas++;
  const p = prefijoDe(tool);
  sesion.porPrefijo.set(p, (sesion.porPrefijo.get(p) || 0) + 1);
  if (accionEnCurso) accionEnCurso('sin-confirmar');
  accionEnCurso = nuevaAccion('herramienta', label, tool, 'ejecutando');
  registrar(`Herramienta: ${label}`);
  pintarHerramientas();
  pintarModulos();
}

// Hermes manda "completed" al terminar la herramienta: la ultima en curso queda completada.
function completarHerramienta() {
  if (accionEnCurso) accionEnCurso('completada');
  accionEnCurso = null;
}

function medirRespuesta() {
  if (!sesion.tEnvio) return;
  sesion.respuestaMs = performance.now() - sesion.tEnvio;
  sesion.tEnvio = 0;
  registrar(`Primera palabra en ${segundos(sesion.respuestaMs)}`);
  pintarModulos();
}

// ---------- Cajones de paneles (Actividad y Sistema) ----------

const TELEFONO = matchMedia('(max-width: 760px)');
function fijarCajon(boton, clave, visible) {
  boton.setAttribute('aria-pressed', String(visible));
  document.documentElement.dataset[clave] = visible ? 'si' : 'no';
  setTimeout(() => nucleo.releer(), 50);
}
function iniciarCajones() {
  // En el telefono los paneles empiezan cerrados para dejar sitio a la conversacion.
  fijarCajon(ui.verActividad, 'verActividad', !TELEFONO.matches);
  fijarCajon(ui.verSistema, 'verSistema', !TELEFONO.matches);
}
ui.verActividad.addEventListener('click', () => {
  const abrir = ui.verActividad.getAttribute('aria-pressed') !== 'true';
  if (abrir && TELEFONO.matches) fijarCajon(ui.verSistema, 'verSistema', false);
  fijarCajon(ui.verActividad, 'verActividad', abrir);
});
ui.verSistema.addEventListener('click', () => {
  const abrir = ui.verSistema.getAttribute('aria-pressed') !== 'true';
  if (abrir && TELEFONO.matches) fijarCajon(ui.verActividad, 'verActividad', false);
  fijarCajon(ui.verSistema, 'verSistema', abrir);
});
TELEFONO.addEventListener('change', iniciarCajones);

// ---------- Apariencia y animacion ----------

function mezclar(hex, fondo, factor) {
  const a = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const b = [1, 3, 5].map((i) => parseInt(fondo.slice(i, i + 2), 16));
  return '#' + a.map((x, i) => Math.round(b[i] + (x - b[i]) * factor).toString(16).padStart(2, '0')).join('');
}

function aplicarColor(color) {
  const acento = color || ACENTO_DEFECTO;
  const raiz = document.documentElement.style;
  raiz.setProperty('--acento', acento);
  raiz.setProperty('--acento-suave', mezclar(acento, FONDO, 0.5));
  nucleo.setColores({ vivo: acento, apagado: mezclar(acento, FONDO, 0.45), alerta: ALERTA });
}

function animacionEfectiva(pref) {
  if (pref === 'si') return true;
  if (pref === 'no') return false;
  return !matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function aplicarAnimacion() {
  const pref = almacen.get('panel-animacion') || 'auto';
  ui.animacion.value = pref;
  const activa = animacionEfectiva(pref);
  document.documentElement.dataset.animacion = activa ? 'si' : 'no';
  nucleo.setAnimar(activa);
  ui.animacion.setAttribute('aria-label', `Animación: ${activa ? 'activada' : 'apagada'}`);
}

matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => {
  if ((almacen.get('panel-animacion') || 'auto') === 'auto') aplicarAnimacion();
});

// ---------- Estado de la conversacion ----------

const TEXTOS_ESTADO = {
  reposo: 'En reposo',
  escuchando: 'Escuchando',
  pensando: 'Pensando',
  hablando: 'Hablando',
  espera: 'Esperando tu respuesta a una acción',
};

function setEstado(estado) {
  nucleo.setEstado(estado);
  ui.estadoTexto.textContent = TEXTOS_ESTADO[estado] || 'En reposo';
  ui.estadoTexto.dataset.estado = estado;
  document.documentElement.dataset.estado = estado;
  ui.estadoCodigo.textContent = { reposo: 'Reposo', escuchando: 'Escucha', pensando: 'Proceso', hablando: 'Voz', espera: 'Permiso' }[estado] || 'Reposo';
  if (estado !== sesion.estado) {
    sesion.estado = estado;
    registrar(`Estado: ${TEXTOS_ESTADO[estado] || 'En reposo'}`, estado === 'espera' ? 'alerta' : '');
  }
  pintarModulos();
}

function scrollAlFinal() {
  ui.registro.scrollTop = ui.registro.scrollHeight;
}

function anadir(li) {
  ui.registro.querySelector('.vacio')?.remove();
  ui.registro.append(li);
  scrollAlFinal();
}

function pintarVacio() {
  const li = document.createElement('li');
  li.className = 'vacio';
  li.textContent = 'Todavía no hay conversación. Escribe abajo o pulsa Hablar.';
  ui.registro.replaceChildren(li);
}

function cabecera(quien) {
  const q = document.createElement('span');
  q.className = 'quien';
  q.textContent = quien;
  const h = document.createElement('time');
  h.className = 'hora-msg';
  h.textContent = new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
  q.append(h);
  return q;
}

function agregar(clase, quien, texto) {
  const li = document.createElement('li');
  li.className = `msg ${clase}`;
  const cuerpo = document.createElement('p');
  cuerpo.className = 'cuerpo';
  cuerpo.textContent = texto;
  li.append(cabecera(quien), cuerpo);
  anadir(li);
  if (clase === 'usuario' || clase === 'asistente') {
    sesion.mensajes++;
    pintarModulos();
  }
  return cuerpo;
}

function avisar(texto) {
  agregar('error', 'Aviso', texto);
  registrar(`Aviso: ${texto}`, 'alerta');
}

function mostrarAprobacion(dato, { demo = false } = {}) {
  const li = document.createElement('li');
  li.className = 'msg aprobacion';
  const q = cabecera('Permiso requerido');
  registrar('Permiso pedido: esperando tu respuesta', 'alerta');
  const titulo = document.createElement('p');
  titulo.className = 'decision';
  titulo.textContent = 'Decide tú antes de que lo haga';
  const cuerpo = document.createElement('p');
  cuerpo.className = 'cuerpo';
  // Hermes manda description corta ("recursive delete") y el comando exacto: se muestran los dos.
  const resumen = [dato.description || dato.descripcion, dato.command].filter(Boolean).join(': ') || 'Hermes quiere hacer una acción.';
  cuerpo.textContent = resumen;
  const fila = nuevaAccion('permiso', `Permiso: ${dato.description || dato.descripcion || 'acción'}`, dato.command || '', 'esperando');
  const nota = document.createElement('p');
  nota.className = 'nota';
  const acciones = document.createElement('div');
  acciones.className = 'acciones';
  const si = document.createElement('button');
  si.type = 'button';
  si.textContent = 'Aceptar';
  const no = document.createElement('button');
  no.type = 'button';
  no.className = 'rechazar';
  no.textContent = 'Rechazar';
  acciones.append(si, no);
  li.append(q, titulo, cuerpo, acciones, nota);
  anadir(li);
  // La tarjeta se ve desde su título, no desde sus botones: es una decisión que hay que leer.
  ui.registro.scrollTop += li.getBoundingClientRect().top - ui.registro.getBoundingClientRect().top;

  const runId = demo ? 'demo' : dato.run_id || dato.run || '';
  if (!runId) {
    si.disabled = true;
    no.disabled = true;
    fila('sin-id');
    nota.textContent = 'Hermes no envió el identificador de esta acción, así que el panel no puede responder. Hay que revisar a Hermes.';
    return;
  }
  aprobacionesPendientes++;
  const decidir = async (aprobado) => {
    si.disabled = true;
    no.disabled = true;
    if (demo) {
      nota.textContent = 'Demostración: aquí no se envía nada a Hermes.';
      fila('demo');
      return;
    }
    nota.textContent = 'Enviando tu respuesta...';
    try {
      const r = await api('/api/aprobacion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ run_id: runId, aprobado, request_id: dato.request_id, execution_generation: dato.execution_generation }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        nota.textContent = `${d.error || 'No se pudo enviar tu respuesta.'} ${d.que_hacer || ''}`.trim();
        si.disabled = false;
        no.disabled = false;
        return;
      }
      nota.textContent = aprobado ? 'Aceptaste la acción.' : 'Rechazaste la acción.';
      registrar(aprobado ? 'Permiso aceptado' : 'Permiso rechazado');
      fila(aprobado ? 'aceptado' : 'rechazado');
      aprobacionesPendientes = Math.max(0, aprobacionesPendientes - 1);
      setEstado(enCurso ? 'pensando' : estadoDeReposo());
    } catch {
      nota.textContent = 'No se pudo enviar tu respuesta. Revisa que el panel siga abierto.';
      si.disabled = false;
      no.disabled = false;
    }
  };
  si.addEventListener('click', () => decidir(true));
  no.addEventListener('click', () => decidir(false));
}

// ---------- Servidor del panel ----------

function api(ruta, opciones = {}) {
  return fetch(ruta, {
    ...opciones,
    headers: { 'X-Panel-Token': TOKEN, ...(opciones.headers || {}) },
  });
}

function pintarHermes(en_linea, modelo = 'desconocido') {
  if (sesion.hermes !== !!en_linea) registrar(en_linea ? 'Hermes en línea' : 'Hermes no responde', en_linea ? '' : 'alerta');
  sesion.hermes = !!en_linea;
  if (modelo !== 'desconocido') sesion.modelo = modelo;
  pintarModulos();
  if (en_linea && modelo === 'sin_modelo') {
    ui.hermes.textContent = 'Hermes: en línea, sin modelo de IA';
    ui.hermes.dataset.estado = 'sin-modelo';
    return;
  }
  ui.hermes.textContent = en_linea ? 'Hermes: en línea' : 'Hermes: no responde';
  ui.hermes.dataset.estado = en_linea ? 'en-linea' : 'caido';
}

async function cargarEstado() {
  if (DEMO) return;
  try {
    const r = await api('/api/estado');
    if (!r.ok) throw new Error('estado');
    const e = await r.json();
    ponerNombre(e.nombre || 'Jarvis');
    document.title = `${nombreAsistente}: panel`;
    ui.fase.textContent = `Fase ${e.fase}`;
    aplicarColor(e.color);
    if (e.voz?.elevenlabs) activarEleven(api);
    if (sesion.panelOk !== true) registrar('Panel en línea');
    sesion.panelOk = true;
    pintarHermes(e.hermes?.en_linea, e.hermes?.modelo);
  } catch {
    ui.hermes.textContent = 'Panel sin conexión';
    ui.hermes.dataset.estado = 'caido';
    if (sesion.panelOk !== false) registrar('Panel sin conexión', 'alerta');
    sesion.panelOk = false;
    pintarModulos();
  }
}

// ---------- Chat ----------

async function enviar(texto, { desdeVoz = false } = {}) {
  const mensaje = texto.trim();
  if (!mensaje || enCurso) return;
  if (DEMO) {
    avisar('Estás en el modo demostración: aquí no se envía nada a Hermes.');
    return;
  }
  enCurso = true;
  ui.enviar.disabled = true;
  agregar('usuario', 'Tú', mensaje);
  sesion.tEnvio = performance.now();
  setEstado('pensando');

  let burbuja = null;
  let terminoStream = false;
  let hablador = null;
  const hablar = desdeVoz && ui.respVoz.checked && haySintesis();
  const terminar = () => {
    sesion.tEnvio = 0;
    // Si el stream terminó sin "completed", no se afirma que la herramienta terminó bien.
    if (accionEnCurso) accionEnCurso('sin-confirmar');
    accionEnCurso = null;
    pintarModulos();
    enCurso = false;
    ui.enviar.disabled = false;
  };
  if (hablar) {
    hablador = crearHabla({
      idioma: ui.idioma.value,
      alFrase: () => {
        setEstado('hablando');
        nucleo.pulsar(0.5);
      },
      alPalabra: () => nucleo.pulsar(0.35),
      alTerminar: () => {
        if (terminoStream) setEstado(estadoDeReposo());
      },
    });
  }

  const manejar = (evento, d) => {
    if (evento === 'texto') {
      // Tras una herramienta, Hermes abre la respuesta con saltos de línea: se quitan al empezar la burbuja.
      let t = d.texto || '';
      if (!burbuja) {
        t = t.replace(/^\s+/, '');
        if (!t) return;
        burbuja = agregar('asistente', nombreAsistente, '');
        medirRespuesta();
        if (sesion.modelo !== 'ok') {
          sesion.modelo = 'ok';
          pintarModulos();
        }
      }
      burbuja.textContent += t;
      scrollAlFinal();
      nucleo.pulsar(0.6);
      hablador?.agregar(d.texto || '');
    } else if (evento === 'progreso') {
      // Real: llega "running" con label y luego "completed" sin label; solo se muestra el primero.
      if (d.status !== 'completed') {
        const label = d.label || d.mensaje || d.tool || 'Usando una herramienta';
        agregar('progreso', 'Herramienta', label);
        contarHerramienta(label, typeof d.tool === 'string' ? d.tool : '');
      } else completarHerramienta();
    } else if (evento === 'aprobacion') {
      mostrarAprobacion(d);
      setEstado('espera');
    } else if (evento === 'error') {
      avisar(d.mensaje || 'Hubo un problema con la respuesta.');
      if (d.sin_modelo) pintarHermes(true, 'sin_modelo');
    } else if (evento === 'fin') {
      terminoStream = true;
      if (hablador) hablador.terminar();
      else setEstado(estadoDeReposo());
    }
  };

  let r;
  try {
    r = await api('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mensaje }),
    });
  } catch {
    avisar('El panel no pudo hablar con su servidor. Ejecuta el script iniciar del repo (iniciar.ps1 o iniciar.sh).');
    setEstado(estadoDeReposo());
    hablador?.cancelar();
    return terminar();
  }
  if (!r.ok) {
    const d = await r.json().catch(() => ({}));
    if (r.status === 503 && /no responde/.test(d.error || '')) pintarHermes(false);
    avisar(`${d.error || 'Hermes no respondió.'} ${d.que_hacer || ''}`.trim());
    setEstado(estadoDeReposo());
    hablador?.cancelar();
    return terminar();
  }

  pintarHermes(true);
  const parser = crearParser((evento, dato) => {
    let d = {};
    try {
      d = JSON.parse(dato);
    } catch {
      d = {};
    }
    manejar(evento, d);
  });
  const lector = r.body.getReader();
  const decoder = new TextDecoder();
  try {
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      parser.push(decoder.decode(value, { stream: true }));
    }
    parser.push(decoder.decode());
    parser.fin();
  } catch {
    avisar('Se cortó la conexión con el panel a mitad de la respuesta.');
  }
  if (!terminoStream) {
    setEstado(estadoDeReposo());
    hablador?.cancelar();
  }
  terminar();
}

ui.formulario.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const texto = ui.entrada.value;
  ui.entrada.value = '';
  enviar(texto);
});

ui.entrada.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) {
    ev.preventDefault();
    ui.formulario.requestSubmit();
  }
});

// ---------- Voz (HABLAR) ----------

function decirVoz(texto) {
  ui.vozInfo.textContent = texto;
}

async function arrancarEscucha() {
  ui.avisoVoz.hidden = true;
  ultimoErrorVoz = '';
  dictado = crearDictado({
    idioma: ui.idioma.value,
    alParcial: (t) => decirVoz(`Te escucho: ${t}`),
    alFinal: () => {},
    alError: (msg) => {
      ultimoErrorVoz = msg;
    },
    alTerminar: (texto) => terminarEscucha(texto),
  });
  escuchando = true;
  ui.microfono.setAttribute('aria-pressed', 'true');
  ui.microfono.textContent = 'Parar';
  decirVoz('Te escucho. Cuando termines de hablar, el mensaje se envía solo.');
  setEstado('escuchando');
  dictado.iniciar();
  if (!dictado.activo) {
    terminarEscucha('');
    return;
  }
  quitarNivel = await seguirNivel(fijarNivel);
  if (!quitarNivel) decirVoz('No pude usar el micrófono para la animación. La voz sigue funcionando.');
}

function terminarEscucha(texto) {
  if (quitarNivel) quitarNivel();
  quitarNivel = null;
  fijarNivel(0);
  escuchando = false;
  ui.microfono.setAttribute('aria-pressed', 'false');
  ui.microfono.textContent = 'Hablar';
  if (texto) {
    decirVoz('');
    enviar(texto, { desdeVoz: true });
    return;
  }
  decirVoz(ultimoErrorVoz || 'No escuché nada. Intenta de nuevo.');
  if (!enCurso) setEstado(estadoDeReposo());
}

function pararEscucha() {
  if (dictado && dictado.activo) dictado.detener();
}

function pedirMicrofono() {
  if (DEMO) {
    avisar('Estás en el modo demostración: el micrófono no se usa aquí.');
    return;
  }
  if (!hayDictado()) {
    setVista('escribir');
    agregar('sistema', 'Panel', 'Este navegador no puede escucharte. Con Chrome o Edge puedes hablarle; mientras tanto, escribe aquí.');
    return;
  }
  if (almacen.get('panel-aviso-voz') !== '1') {
    if (usaEleven()) ui.avisoVoz.querySelector('p').textContent = 'Antes de hablar: tu voz se graba y se envía a ElevenLabs para transcribirla, y las respuestas se piden habladas a ElevenLabs. Revisa su política de privacidad. Si no quieres que el audio salga de tu equipo, escribe en el chat.';
    ui.avisoVoz.hidden = false;
    ui.confirmarVoz.focus();
    return;
  }
  arrancarEscucha();
}

ui.confirmarVoz.addEventListener('click', () => {
  almacen.set('panel-aviso-voz', '1');
  arrancarEscucha();
});
ui.cancelarVoz.addEventListener('click', () => {
  ui.avisoVoz.hidden = true;
  ui.microfono.focus();
});

ui.microfono.addEventListener('click', () => {
  if (almacen.get('panel-modo-micro') === 'mantener') return;
  if (escuchando) pararEscucha();
  else pedirMicrofono();
});

// Modo "mantener": se habla mientras la persona sostiene el boton o la tecla.
ui.microfono.addEventListener('pointerdown', (ev) => {
  if (almacen.get('panel-modo-micro') !== 'mantener' || ev.button !== 0) return;
  if (!escuchando) pedirMicrofono();
});
ui.microfono.addEventListener('pointerup', () => {
  if (almacen.get('panel-modo-micro') === 'mantener') pararEscucha();
});
ui.microfono.addEventListener('pointerleave', () => {
  if (almacen.get('panel-modo-micro') === 'mantener') pararEscucha();
});
ui.microfono.addEventListener('keydown', (ev) => {
  if (almacen.get('panel-modo-micro') !== 'mantener') return;
  if ((ev.key === ' ' || ev.key === 'Enter') && !ev.repeat && !escuchando) {
    ev.preventDefault();
    pedirMicrofono();
  }
});
ui.microfono.addEventListener('keyup', (ev) => {
  if (almacen.get('panel-modo-micro') === 'mantener' && (ev.key === ' ' || ev.key === 'Enter')) pararEscucha();
});

ui.idioma.addEventListener('change', () => almacen.set('panel-idioma', ui.idioma.value));
ui.modoMicro.addEventListener('change', () => almacen.set('panel-modo-micro', ui.modoMicro.value));

function iniciarVoz() {
  const idioma = almacen.get('panel-idioma') || 'es-MX';
  if ([...ui.idioma.options].some((o) => o.value === idioma)) ui.idioma.value = idioma;
  ui.modoMicro.value = almacen.get('panel-modo-micro') || 'alternar';
  if (!haySintesis()) {
    ui.respVoz.checked = false;
    ui.respVoz.disabled = true;
  }
  if (!hayDictado()) {
    decirVoz('Este navegador no puede escucharte. Usa Chrome o Edge para hablar; por ahora escribe en el chat.');
  }
}

// ---------- Zonas (pestañas) ----------

function setVista(zona) {
  vistaActual = zona;
  for (const tab of ui.tabs) {
    const activa = tab.id === `tab-${zona}`;
    tab.setAttribute('aria-selected', String(activa));
    tab.tabIndex = activa ? 0 : -1;
  }
  for (const [nombre, el] of Object.entries(ui.zonas)) el.hidden = nombre !== zona;
  document.documentElement.dataset.vista = zona;
  nucleo.releer();
}

ui.tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => setVista(tab.id.replace('tab-', '')));
  tab.addEventListener('keydown', (ev) => {
    let siguiente = null;
    if (ev.key === 'ArrowRight') siguiente = (i + 1) % ui.tabs.length;
    if (ev.key === 'ArrowLeft') siguiente = (i + ui.tabs.length - 1) % ui.tabs.length;
    if (siguiente === null) return;
    ev.preventDefault();
    ui.tabs[siguiente].focus();
    setVista(ui.tabs[siguiente].id.replace('tab-', ''));
  });
});

// ---------- Ajustes de animacion en la cabecera ----------

ui.animacion.addEventListener('change', () => {
  almacen.set('panel-animacion', ui.animacion.value);
  aplicarAnimacion();
});


// ---------- Reloj ----------

// Reloj y fecha reales; la cuenta de la tarea de las 6:00 se calcula en el navegador.
function pintarHora() {
  const ahora = new Date();
  ui.hora.textContent = ahora.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
  ui.segundos.textContent = dosDigitos(ahora.getSeconds());
  ui.fecha.textContent = ahora.toLocaleDateString('es', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
  const proxima = new Date(ahora);
  proxima.setHours(6, 0, 0, 0);
  if (proxima <= ahora) proxima.setDate(proxima.getDate() + 1);
  const min = Math.ceil((proxima - ahora) / 60000);
  ui.tarea.textContent = `Próxima tarea 06:00 · faltan ${Math.floor(min / 60)} h ${dosDigitos(min % 60)} min`;
  pintarModulos();
}

function ponerNombre(nombre) {
  nombreAsistente = nombre;
  ui.nombre.textContent = nombre;
  ui.holoNombre.textContent = nombre;
  nucleo.setNombre(nombre);
}

// ---------- Arranque ----------

// Nombre que el servidor ya puso en la pagina: evita un parpadeo antes de /api/estado.
// El color no se toma de aqui: la pagina trae el verde de defecto del servidor y el panel usa cian
// salvo que PANEL_COLOR diga otra cosa (llega por /api/estado).
const nombreInicial = meta('panel-nombre');
if (nombreInicial && !nombreInicial.startsWith('__')) ponerNombre(nombreInicial);

pintarHora();
setInterval(pintarHora, 1000);
aplicarAnimacion();
aplicarColor('');
iniciarVoz();
iniciarCajones();
setVista('escribir');
registrar('Panel cargado');
setEstado('reposo');
pintarVacio();
vaciarAcciones();
pintarHerramientas();

if (DEMO) {
  ui.demoEtiqueta.hidden = false;
  ponerNombre('Jarvis');
  ui.hermes.textContent = 'Hermes: demostración sin conexión';
  ui.hermes.dataset.estado = 'demo';
  ui.fase.textContent = 'Fase 1';
  registrar('Modo demostración: nada sale de este equipo');
  let burbuja = null;
  correrDemo({
    estado: setEstado,
    nivel: fijarNivel,
    pulsar: (f) => nucleo.pulsar(f),
    usuario: (t) => {
      agregar('usuario', 'Tú', t);
      sesion.tEnvio = performance.now();
    },
    progreso: (d) => {
      if (d.status === 'completed') return completarHerramienta();
      agregar('progreso', 'Herramienta', d.label);
      contarHerramienta(d.label, d.tool);
    },
    asistenteInicio: () => {
      burbuja = agregar('asistente', 'Jarvis', '');
      medirRespuesta();
    },
    asistenteTrozo: (t) => {
      if (burbuja) burbuja.textContent += t;
      scrollAlFinal();
    },
    asistenteFin: () => {
      burbuja = null;
    },
    aprobacion: (d) => mostrarAprobacion(d, { demo: true }),
    limpiar: () => {
      aprobacionesPendientes = 0;
      pintarVacio();
      vaciarAcciones();
    },
  });
} else {
  cargarEstado();
  setInterval(cargarEstado, INTERVALO_ESTADO);
}
