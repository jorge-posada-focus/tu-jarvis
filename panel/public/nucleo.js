// Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
// Escena del panel en un solo canvas 2D a pantalla completa, sin librerías:
// fondo (luces desenfocadas, niebla, rejilla en perspectiva), marco del visor, conectores
// entre paneles y núcleo, el núcleo, la onda de voz y el holograma decorativo.
//
// Qué reacciona a datos reales: la onda de voz y el anillo de ondas siguen el nivel real del
// micrófono al escuchar y los pulsos que manda app.js (cada trozo de texto de Hermes, cada
// palabra leída en voz alta). El color, la velocidad y el barrido dependen del estado de la
// conversación. Todo lo demás (giros, luces, partículas, holograma, destellos) es decoración
// y no representa ningún dato.

const TAU = Math.PI * 2;
const MONO = 'ui-monospace, "Cascadia Mono", Consolas, "Liberation Mono", monospace';
const DURACION_ARRANQUE = 2.6; // segundos
const PARTICULAS = 90;
const BARRAS = 120;
const LUCES = 38;

const PERFILES = {
  reposo: { vel: 1, brillo: 0.78, barrido: 0 },
  escuchando: { vel: 1.3, brillo: 1, barrido: 0 },
  pensando: { vel: 3.4, brillo: 1, barrido: 1 },
  hablando: { vel: 1.8, brillo: 1, barrido: 0 },
  espera: { vel: 0.35, brillo: 0.95, barrido: 0 },
};

const hexARgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const limitar = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const suave = (x) => 1 - Math.pow(1 - limitar(x), 3);
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${limitar(a).toFixed(3)})`;
const mezcla = (a, b, f) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * f);

function crearParticulas() {
  return Array.from({ length: PARTICULAS }, () => ({
    r: 0.46 + Math.random() * 0.62,
    a: Math.random() * TAU,
    v: (0.08 + Math.random() * 0.32) * (Math.random() < 0.25 ? -1 : 1),
    t: 0.6 + Math.random() * 1.6,
    al: 0.25 + Math.random() * 0.65,
    ach: 0.82 + Math.random() * 0.18,
  }));
}

function crearLuces() {
  return Array.from({ length: LUCES }, () => ({
    x: Math.random(),
    y: 0.18 + Math.random() * 0.62,
    r: 8 + Math.pow(Math.random(), 2) * 70,
    al: 0.05 + Math.random() * 0.14,
    v: (Math.random() - 0.5) * 0.006,
    f: Math.random() * TAU,
    calida: Math.random() < 0.22,
  }));
}

// Disco de luz desenfocado, prerenderizado una vez por color.
function crearDisco(color) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, rgba(color, 0.9));
  grad.addColorStop(0.55, rgba(color, 0.55));
  grad.addColorStop(0.82, rgba(color, 0.18));
  grad.addColorStop(1, rgba(color, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
}

export function crearNucleo(canvas, anclas = {}) {
  const ctx = canvas.getContext('2d');
  const fondo = document.createElement('canvas');
  const particulas = crearParticulas();
  const luces = crearLuces();
  const ondas = [];
  let estado = 'reposo';
  let nombre = 'JARVIS';
  let nivelMeta = 0;
  let nivel = 0;
  let pulso = 0;
  let animar = false;
  let rafId = 0;
  let ultimo = 0;
  let arranque = 0;
  let fase = 0;
  let w = 300;
  let h = 300;
  let dpr = 1;
  let colVivo = hexARgb('#3fd9ff');
  let colAlerta = hexARgb('#ff7a66');
  let col = colVivo.slice();
  let vel = 1;
  let brillo = 0.78;
  let barrido = 0;
  let alerta = 0;
  let discoAcento = crearDisco(colVivo);
  const discoCalido = crearDisco([255, 214, 170]);
  let marco = { puntos: [], largos: [], total: 1 };
  const zonas = { nucleo: null, holo: null, onda: null, paneles: [] };

  // ---------- Medidas ----------

  function rectDe(el) {
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return b.width > 2 && b.height > 2 ? b : null;
  }

  function leerZonas() {
    zonas.nucleo = rectDe(anclas.nucleo);
    zonas.holo = rectDe(anclas.holo);
    zonas.onda = rectDe(anclas.onda);
    zonas.paneles = (anclas.paneles || []).map(rectDe).filter(Boolean);
  }

  // Contorno del visor: esquinas cortadas, con la parte central de arriba y abajo más alta.
  function calcularMarco() {
    const m = 6;
    const c = 24;
    const e = w > 760 ? 12 : 6;
    const n = Math.min(260, w * 0.22);
    const p = [
      [m, m + e + c], [m + c, m + e], [w / 2 - n - 22, m + e], [w / 2 - n, m], [w / 2 + n, m],
      [w / 2 + n + 22, m + e], [w - m - c, m + e], [w - m, m + e + c], [w - m, h - m - e - c],
      [w - m - c, h - m - e], [w / 2 + n + 22, h - m - e], [w / 2 + n, h - m], [w / 2 - n, h - m],
      [w / 2 - n - 22, h - m - e], [m + c, h - m - e], [m, h - m - e - c],
    ];
    p.push(p[0]);
    const largos = [0];
    for (let i = 1; i < p.length; i++) largos.push(largos[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    marco = { puntos: p, largos, total: largos[largos.length - 1] };
  }

  function puntoMarco(d) {
    const { puntos, largos, total } = marco;
    const x = ((d % total) + total) % total;
    let i = 1;
    while (i < largos.length - 1 && largos[i] < x) i++;
    const f = (x - largos[i - 1]) / (largos[i] - largos[i - 1] || 1);
    return [puntos[i - 1][0] + (puntos[i][0] - puntos[i - 1][0]) * f, puntos[i - 1][1] + (puntos[i][1] - puntos[i - 1][1]) * f];
  }

  // Capa fija: niebla, viñeta y biseles oscuros fuera del marco. Se rehace al cambiar tamaño o color.
  function pintarFondo() {
    fondo.width = canvas.width;
    fondo.height = canvas.height;
    const g = fondo.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#02070d';
    g.fillRect(0, 0, w, h);
    const niebla = g.createRadialGradient(w / 2, h * 0.95, 10, w / 2, h * 0.95, Math.max(w, h) * 0.75);
    niebla.addColorStop(0, rgba(colVivo, 0.16));
    niebla.addColorStop(0.5, rgba(colVivo, 0.05));
    niebla.addColorStop(1, rgba(colVivo, 0));
    g.fillStyle = niebla;
    g.fillRect(0, 0, w, h);
    const alto = g.createLinearGradient(0, 0, 0, h * 0.45);
    alto.addColorStop(0, 'rgba(4,19,31,0.9)');
    alto.addColorStop(1, 'rgba(4,19,31,0)');
    g.fillStyle = alto;
    g.fillRect(0, 0, w, h * 0.45);
    const vineta = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
    vineta.addColorStop(0, 'rgba(0,0,0,0)');
    vineta.addColorStop(1, 'rgba(0,0,0,0.6)');
    g.fillStyle = vineta;
    g.fillRect(0, 0, w, h);
    // Bisel: lo que queda fuera del marco, más oscuro.
    g.beginPath();
    g.rect(0, 0, w, h);
    marco.puntos.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fillStyle = 'rgba(1,4,8,0.88)';
    g.fill('evenodd');
  }

  function medir() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = Math.max(200, window.innerWidth);
    h = Math.max(200, window.innerHeight);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    calcularMarco();
    pintarFondo();
    leerZonas();
  }

  // ---------- Piezas ----------

  function anillo(cx, cy, r, inicio, p, ancho, color, guiones = null) {
    if (p <= 0 || r <= 0) return;
    ctx.beginPath();
    ctx.arc(cx, cy, r, inicio, inicio + TAU * p);
    ctx.lineWidth = ancho;
    ctx.strokeStyle = color;
    if (guiones) ctx.setLineDash(guiones);
    ctx.stroke();
    if (guiones) ctx.setLineDash([]);
  }

  function pintarLuces(dt, I) {
    for (const l of luces) {
      l.x += l.v * dt * vel;
      if (l.x < -0.1) l.x = 1.1;
      if (l.x > 1.1) l.x = -0.1;
      l.f += dt * 0.6;
      const a = l.al * (0.75 + 0.25 * Math.sin(l.f)) * (0.6 + 0.4 * I);
      ctx.globalAlpha = a;
      const r = l.r;
      ctx.drawImage(l.calida ? discoCalido : discoAcento, l.x * w - r, l.y * h - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
  }

  function pintarSuelo(I, p) {
    if (p <= 0) return;
    const horizonte = h * 0.64;
    const fx = w / 2;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const desplazamiento = (fase * 0.12) % 1;
    for (let i = 0; i < 14; i++) {
      const z = (i + desplazamiento) / 14;
      const y = horizonte + (h - horizonte) * z * z;
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    for (let i = -12; i <= 12; i++) {
      ctx.moveTo(fx + i * 18, horizonte);
      ctx.lineTo(fx + i * w * 0.16, h);
    }
    ctx.strokeStyle = rgba(col, 0.07 * I * p);
    ctx.stroke();
  }

  function pintarMarco(t, I, p) {
    if (p <= 0) return;
    const { puntos, total } = marco;
    const hasta = total * p;
    const trazar = () => {
      ctx.beginPath();
      ctx.moveTo(puntos[0][0], puntos[0][1]);
      for (let d = 0, i = 1; i < puntos.length; i++) {
        d = marco.largos[i];
        if (d <= hasta) ctx.lineTo(puntos[i][0], puntos[i][1]);
        else {
          const [x, y] = puntoMarco(hasta);
          ctx.lineTo(x, y);
          break;
        }
      }
    };
    trazar();
    ctx.lineWidth = 7;
    ctx.strokeStyle = rgba(col, 0.06 * I);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = rgba(col, 0.14 * I);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = rgba(col, 0.75 * I);
    ctx.stroke();

    if (p < 1) return;
    // Remates brillantes en las esquinas cortadas y en los escalones del centro.
    const claro = mezcla(col, [255, 255, 255], 0.5);
    ctx.lineWidth = 3;
    ctx.strokeStyle = rgba(claro, 0.9 * I);
    ctx.beginPath();
    for (const i of [0, 6, 8, 14]) {
      const a = puntos[i];
      const b = puntos[i + 1];
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
    }
    for (const i of [2, 4, 10, 12]) {
      const a = puntos[i];
      const b = puntos[i + 1];
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
    }
    ctx.stroke();
    // Marcas finas a lo largo del borde superior.
    ctx.lineWidth = 1;
    ctx.strokeStyle = rgba(col, 0.45 * I);
    ctx.beginPath();
    const y0 = puntos[1][1];
    for (let x = puntos[1][0] + 16; x < puntos[2][0] - 10; x += 8) {
      const largo = Math.round(x / 8) % 6 === 0 ? 6 : 3;
      ctx.moveTo(x, y0 + 3);
      ctx.lineTo(x, y0 + 3 + largo);
      ctx.moveTo(w - x, y0 + 3);
      ctx.lineTo(w - x, y0 + 3 + largo);
    }
    ctx.stroke();
    // Dos destellos que recorren el marco.
    for (const base of [0, total / 2]) {
      const cabeza = base + fase * 70;
      for (let i = 0; i < 14; i++) {
        const [x1, y1] = puntoMarco(cabeza - i * 9);
        const [x2, y2] = puntoMarco(cabeza - (i + 1) * 9);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineWidth = 2;
        ctx.strokeStyle = rgba(claro, (1 - i / 14) * 0.9 * I);
        ctx.stroke();
      }
    }
  }

  // Líneas que unen cada panel con el núcleo; los puntos que corren son decoración.
  function pintarConectores(cx, cy, S, I, p) {
    if (p <= 0) return;
    const claro = mezcla(col, [255, 255, 255], 0.5);
    zonas.paneles.forEach((r, k) => {
      const derecha = r.left > cx;
      const ex = derecha ? r.left : r.right;
      const ey = r.top + Math.min(26, r.height / 2);
      const codo = ex + (derecha ? -26 : 26);
      const ang = Math.atan2(ey - cy, codo - cx);
      const rx = cx + Math.cos(ang) * S * 0.99;
      const ry = cy + Math.sin(ang) * S * 0.99;
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(codo, ey);
      ctx.lineTo(rx, ry);
      ctx.lineWidth = 1;
      ctx.strokeStyle = rgba(col, 0.22 * I * p);
      ctx.stroke();
      ctx.fillStyle = rgba(claro, 0.9 * p);
      ctx.fillRect(ex - 2, ey - 2, 4, 4);
      ctx.fillRect(rx - 1.5, ry - 1.5, 3, 3);
      // Pulso de datos que viaja del panel al núcleo.
      const l1 = Math.abs(codo - ex);
      const l2 = Math.hypot(rx - codo, ry - ey);
      const total = l1 + l2;
      for (let j = 0; j < 2; j++) {
        const d = (((fase * 0.35 + k * 0.23 + j * 0.5) % 1) + 1) % 1 * total;
        let x;
        let y;
        if (d < l1) {
          x = ex + (codo - ex) * (d / l1);
          y = ey;
        } else {
          const f = (d - l1) / (l2 || 1);
          x = codo + (rx - codo) * f;
          y = ey + (ry - ey) * f;
        }
        ctx.fillStyle = rgba(claro, 0.85 * I * p);
        ctx.beginPath();
        ctx.arc(x, y, 1.8, 0, TAU);
        ctx.fill();
      }
    });
  }

  function pintarNucleo(cx, cy, S, t, dt, etapa) {
    const respiro = (Math.sin((t * TAU) / 4.2) + 1) / 2;
    const claro = mezcla(col, [255, 255, 255], 0.55);
    const oscuro = mezcla(col, [2, 7, 13], 0.82);
    const tenue = mezcla(col, [2, 7, 13], 0.55);
    const I = brillo;

    const halo = ctx.createRadialGradient(cx, cy, S * 0.2, cx, cy, S * 1.2);
    const fuerza = (0.2 + 0.08 * respiro + pulso * 0.14 + nivel * 0.14) * I * etapa(0);
    halo.addColorStop(0, rgba(col, fuerza));
    halo.addColorStop(0.45, rgba(col, fuerza * 0.32));
    halo.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, S * 1.2, 0, TAU);
    ctx.fill();

    // Retícula: cruz con marcas.
    const pRet = etapa(1);
    if (pRet > 0) {
      ctx.lineWidth = 1;
      ctx.strokeStyle = rgba(col, 0.3 * I * pRet);
      ctx.beginPath();
      const L = S * 1.12 * pRet;
      ctx.moveTo(cx - L, cy);
      ctx.lineTo(cx - S * 0.62, cy);
      ctx.moveTo(cx + S * 0.62, cy);
      ctx.lineTo(cx + L, cy);
      ctx.moveTo(cx, cy - L);
      ctx.lineTo(cx, cy - S * 0.62);
      ctx.moveTo(cx, cy + S * 0.62);
      ctx.lineTo(cx, cy + L);
      for (let d = S * 0.66; d < L; d += S * 0.05) {
        const m = S * 0.012;
        ctx.moveTo(cx - d, cy - m);
        ctx.lineTo(cx - d, cy + m);
        ctx.moveTo(cx + d, cy - m);
        ctx.lineTo(cx + d, cy + m);
        ctx.moveTo(cx - m, cy - d);
        ctx.lineTo(cx + m, cy - d);
        ctx.moveTo(cx - m, cy + d);
        ctx.lineTo(cx + m, cy + d);
      }
      ctx.stroke();
    }

    anillo(cx, cy, S * 0.985, fase * 0.06, etapa(2), 1, rgba(col, 0.4 * I), [1.5, 5]);

    // Escala de grados, decorativa.
    const pEsc = etapa(3);
    if (pEsc > 0) {
      const giro = -fase * 0.03;
      const n = 144;
      ctx.beginPath();
      for (let i = 0; i < n * pEsc; i++) {
        const a = (i / n) * TAU + giro;
        const largo = i % 12 === 0 ? S * 0.055 : i % 3 === 0 ? S * 0.03 : S * 0.016;
        const r0 = S * 0.915;
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * (r0 - largo), cy + Math.sin(a) * (r0 - largo));
      }
      ctx.lineWidth = 1;
      ctx.strokeStyle = rgba(col, 0.6 * I);
      ctx.stroke();
      ctx.fillStyle = rgba(col, 0.7 * I * pEsc);
      ctx.font = `${Math.max(9, Math.round(S * 0.036))}px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU - Math.PI / 2 + giro;
        ctx.fillText(String(i * 30).padStart(3, '0'), cx + Math.cos(a) * S * 0.815, cy + Math.sin(a) * S * 0.815);
      }
    }

    if (alerta > 0.02) {
      const parpadeo = 0.45 + 0.55 * Math.abs(Math.sin(t * 3.2));
      anillo(cx, cy, S * 1.04, -fase * 0.2, 1, 2, rgba(colAlerta, alerta * parpadeo * 0.95), [S * 0.09, S * 0.05]);
    }

    // Arcos gruesos con huecos.
    const pArc = etapa(4);
    if (pArc > 0) {
      const giro = -fase * 0.16;
      const tramos = [[0, 0.95], [1.1, 1.62], [1.78, 3.05], [3.25, 3.42], [3.6, 5.5], [5.66, 5.86]];
      for (const [a, b] of tramos) {
        const fin = a + (b - a) * pArc;
        ctx.beginPath();
        ctx.arc(cx, cy, S * 0.74, a + giro, fin + giro);
        ctx.lineWidth = Math.max(6, S * 0.05);
        ctx.strokeStyle = rgba(col, 0.08 * I);
        ctx.stroke();
        ctx.lineWidth = Math.max(2, S * 0.014);
        ctx.strokeStyle = rgba(col, 0.92 * I);
        ctx.stroke();
      }
    }

    anillo(cx, cy, S * 0.665, fase * 0.035, etapa(5), Math.max(5, S * 0.035), rgba(col, 0.3 * I), [1.4, 6]);

    // Órbitas con satélites.
    const pOrb = etapa(6);
    if (pOrb > 0) {
      const orbitas = [
        { rx: 1.08, ry: 0.32, inc: -0.36, sat: [0, Math.PI * 0.92], v: 0.32, a: 0.4 },
        { rx: 0.94, ry: 0.22, inc: 0.62, sat: [Math.PI * 0.4], v: -0.22, a: 0.24 },
      ];
      for (const o of orbitas) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(o.inc);
        ctx.beginPath();
        ctx.ellipse(0, 0, S * o.rx, S * o.ry, 0, 0, TAU * pOrb);
        ctx.lineWidth = 1;
        ctx.strokeStyle = rgba(col, o.a * I);
        ctx.stroke();
        for (const s0 of o.sat) {
          const a = s0 + fase * o.v;
          const x = Math.cos(a) * S * o.rx;
          const y = Math.sin(a) * S * o.ry;
          ctx.fillStyle = rgba(col, 0.2 * pOrb);
          ctx.beginPath();
          ctx.arc(x, y, S * 0.032, 0, TAU);
          ctx.fill();
          ctx.fillStyle = rgba(claro, pOrb);
          ctx.beginPath();
          ctx.arc(x, y, Math.max(2.5, S * 0.012), 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    const pPart = etapa(7);
    if (pPart > 0) {
      for (const p of particulas) {
        p.a += dt * p.v * vel * 0.6;
        const r = S * p.r;
        ctx.fillStyle = rgba(p.al > 0.75 ? claro : col, p.al * pPart * (0.5 + 0.5 * I));
        ctx.fillRect(cx + Math.cos(p.a) * r, cy + Math.sin(p.a) * r * p.ach, p.t, p.t);
      }
    }

    // Barrido de radar mientras piensa.
    if (barrido > 0.02 && typeof ctx.createConicGradient === 'function') {
      const cono = ctx.createConicGradient(fase * 0.9, cx, cy);
      cono.addColorStop(0, rgba(col, 0.34 * barrido));
      cono.addColorStop(0.13, rgba(col, 0));
      cono.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = cono;
      ctx.beginPath();
      ctx.arc(cx, cy, S * 0.9, 0, TAU);
      ctx.fill();
    }

    // Anillo de ondas: nivel real del micrófono al escuchar, pulsos reales al pensar o hablar.
    const pOnda = etapa(8);
    if (pOnda > 0) {
      let amp = 0.012 + 0.012 * respiro;
      if (estado === 'escuchando') amp = 0.015 + nivel * 0.14;
      else if (estado === 'pensando') amp = 0.02 + pulso * 0.06;
      else if (estado === 'hablando') amp = 0.02 + pulso * 0.13;
      else if (estado === 'espera') amp = 0.012 + 0.01 * Math.abs(Math.sin(t * 3.2));
      const r0 = S * 0.53;
      ctx.beginPath();
      for (let i = 0; i < BARRAS * pOnda; i++) {
        const a = (i / BARRAS) * TAU - Math.PI / 2;
        const forma = 0.55 + 0.45 * Math.sin(a * 5 + fase * 1.7) * Math.sin(a * 3 - fase * 1.1) + 0.25 * Math.sin(a * 11 - fase * 2.3);
        const largo = S * (0.012 + amp * limitar(forma, 0.15, 1.4));
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * (r0 + largo), cy + Math.sin(a) * (r0 + largo));
      }
      ctx.lineWidth = Math.max(1.5, S * 0.009);
      ctx.strokeStyle = rgba(col, 0.88 * I);
      ctx.stroke();
    }

    for (let i = ondas.length - 1; i >= 0; i--) {
      const o = ondas[i];
      o.v += dt / 1.3;
      if (o.v >= 1) {
        ondas.splice(i, 1);
        continue;
      }
      anillo(cx, cy, S * (0.4 + 0.65 * suave(o.v)), 0, 1, 1.5, rgba(col, (1 - o.v) * 0.5 * o.f));
    }

    const pBar = etapa(9);
    if (pBar > 0) {
      const a0 = fase * 0.85;
      for (let i = 0; i < 10; i++) {
        ctx.beginPath();
        ctx.arc(cx, cy, S * 0.455, a0 - i * 0.12, a0 - i * 0.12 + 0.13);
        ctx.lineWidth = Math.max(2, S * 0.012);
        ctx.strokeStyle = rgba(claro, (1 - i / 10) * 0.95 * pBar);
        ctx.stroke();
      }
      anillo(cx, cy, S * 0.455, 0, pBar, 1, rgba(col, 0.32 * I));
      for (let i = 0; i < 4; i++) {
        const a = -fase * 0.4 + (i * TAU) / 4;
        ctx.beginPath();
        ctx.arc(cx, cy, S * 0.405, a, a + 0.32);
        ctx.lineWidth = 2;
        ctx.strokeStyle = rgba(col, 0.65 * I * pBar);
        ctx.stroke();
      }
    }

    // Orbe con meridianos.
    const pOrbe = etapa(10);
    if (pOrbe > 0) {
      const r = S * 0.32 * (0.6 + 0.4 * pOrbe) * (1 + 0.025 * respiro + pulso * 0.04 + nivel * 0.05);
      const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.05, cx, cy, r * 1.05);
      g.addColorStop(0, rgba(claro, 0.95 * pOrbe));
      g.addColorStop(0.3, rgba(col, 0.85 * pOrbe * (0.6 + 0.4 * I)));
      g.addColorStop(0.72, rgba(tenue, 0.9 * pOrbe));
      g.addColorStop(1, rgba(oscuro, pOrbe));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.clip();
      ctx.lineWidth = 1;
      ctx.strokeStyle = rgba(claro, 0.3 * pOrbe);
      const giro = fase * 0.25;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const phi = (i / 6) * Math.PI + giro;
        ctx.moveTo(cx + Math.abs(Math.cos(phi)) * r, cy);
        ctx.ellipse(cx, cy, Math.abs(Math.cos(phi)) * r, r, 0, 0, TAU);
      }
      for (const lat of [-0.62, -0.31, 0, 0.31, 0.62]) {
        const rx = Math.cos(lat) * r;
        ctx.moveTo(cx + rx, cy + Math.sin(lat) * r);
        ctx.ellipse(cx, cy + Math.sin(lat) * r, rx, rx * 0.16, 0, 0, TAU);
      }
      ctx.stroke();
      ctx.restore();
      anillo(cx, cy, r, 0, 1, 1.5, rgba(claro, 0.8 * pOrbe));
      anillo(cx, cy, r + S * 0.02, 0, 1, Math.max(4, S * 0.025), rgba(col, 0.14 * pOrbe));

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = rgba([240, 252, 255], 0.96 * pOrbe);
      const tam = Math.max(12, Math.round(S * 0.068));
      ctx.font = `600 ${tam}px ${MONO}`;
      if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(tam * 0.32)}px`;
      ctx.fillText(nombre, cx + tam * 0.16, cy - tam * 0.1);
      const tam2 = Math.max(9, Math.round(S * 0.032));
      ctx.font = `${tam2}px ${MONO}`;
      if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(tam2 * 0.4)}px`;
      ctx.fillStyle = rgba(claro, 0.85 * pOrbe);
      ctx.fillText('NÚCLEO', cx + tam2 * 0.2, cy + tam * 0.85);
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    }
  }

  // Onda del asistente de voz: barras espejadas. Nivel real del micrófono al escuchar.
  function pintarOnda(r, t, I, p) {
    if (!r || p <= 0) return;
    const n = Math.max(12, Math.floor(r.width / 7));
    const paso = r.width / n;
    const medio = r.top + r.height / 2;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const env = Math.sin(u * Math.PI);
      const ruido = 0.5 + 0.5 * Math.sin(i * 1.7 + fase * 4.3) * Math.sin(i * 0.63 - fase * 2.9);
      let a = 0.06 + 0.07 * (0.5 + 0.5 * Math.sin(u * 6 - t * 1.6)); // respiración en reposo
      if (estado === 'escuchando') a = 0.06 + nivel * (0.4 + 0.6 * ruido);
      else if (estado === 'hablando') a = 0.08 + pulso * (0.3 + 0.7 * ruido);
      else if (estado === 'pensando') a = 0.06 + 0.25 * Math.pow(0.5 + 0.5 * Math.sin(u * 14 - fase * 3), 4);
      else if (estado === 'espera') a = 0.05 + 0.05 * Math.abs(Math.sin(t * 3.2));
      const alto = Math.max(1, (r.height / 2) * limitar(a * 1.5 * (0.35 + 0.65 * env)) * p);
      const x = r.left + i * paso + paso / 2;
      ctx.moveTo(x, medio - alto);
      ctx.lineTo(x, medio + alto);
    }
    ctx.lineWidth = Math.max(2, paso * 0.45);
    ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(col, 0.9 * I);
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.fillStyle = rgba(col, 0.25 * I);
    ctx.fillRect(r.left, medio, r.width * p, 1);
  }

  // Holograma de alambre: cabeza que gira. Pieza decorativa, no muestra datos.
  function radioCabeza(y) {
    // y de -1 (coronilla) a 1 (barbilla)
    if (y < -0.55) return Math.sqrt(Math.max(0, 1 - Math.pow((y + 0.55) / 0.45, 2))) * 0.62;
    if (y < 0.25) return 0.62 - (y + 0.55) * 0.04;
    if (y < 0.55) return 0.59 - (y - 0.25) * 0.55;
    if (y < 0.85) return 0.43 - (y - 0.55) * 0.75;
    return Math.max(0.05, 0.2 - (y - 0.85) * 1.2);
  }

  function pintarHolo(r, t, I, p) {
    if (!r || p <= 0 || r.height < 40) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.left, r.top, r.width, r.height);
    ctx.clip();
    dibujarHolo(r, t, I, p);
    ctx.restore();
  }

  function dibujarHolo(r, t, I, p) {
    const cx = r.left + r.width / 2;
    const alto = r.height * 0.8;
    const cy = r.top + r.height * 0.47;
    const esc = alto / 2;
    const giro = fase * 0.45;
    const claro = mezcla(col, [255, 255, 255], 0.45);
    const capas = [[], []]; // detrás, delante
    const cortes = 20;
    const lados = 28;
    for (let k = 0; k <= cortes; k++) {
      const y = -1 + (2 * k) / cortes;
      const R = radioCabeza(y);
      let prev = null;
      for (let j = 0; j <= lados; j++) {
        const th = (j / lados) * TAU;
        const frente = Math.cos(th);
        let rr = R;
        if (y > -0.05 && y < 0.42 && frente > 0.85) rr += (frente - 0.85) * 0.9 * (1 - Math.abs(y - 0.2) / 0.25); // nariz
        if (y > -0.3 && y < -0.12 && frente > 0.4 && frente < 0.9) rr -= 0.04; // ojos
        const x3 = Math.sin(th + giro) * rr;
        const z3 = Math.cos(th + giro) * rr;
        const pt = [cx + x3 * esc, cy + y * esc, z3];
        if (prev) capas[(prev[2] + pt[2]) / 2 > 0 ? 1 : 0].push(prev, pt);
        prev = pt;
      }
    }
    for (let j = 0; j < 12; j++) {
      const th = (j / 12) * TAU;
      let prev = null;
      for (let k = 0; k <= cortes; k++) {
        const y = -1 + (2 * k) / cortes;
        const R = radioCabeza(y);
        const pt = [cx + Math.sin(th + giro) * R * esc, cy + y * esc, Math.cos(th + giro) * R];
        if (prev) capas[(prev[2] + pt[2]) / 2 > 0 ? 1 : 0].push(prev, pt);
        prev = pt;
      }
    }
    capas.forEach((seg, delante) => {
      ctx.beginPath();
      for (let i = 0; i < seg.length; i += 2) {
        ctx.moveTo(seg[i][0], seg[i][1]);
        ctx.lineTo(seg[i + 1][0], seg[i + 1][1]);
      }
      ctx.lineWidth = 1;
      ctx.strokeStyle = rgba(delante ? claro : col, (delante ? 0.7 : 0.18) * I * p);
      ctx.stroke();
    });
    // Base del proyector y línea de escaneo.
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(cx, r.top + r.height * 0.93, esc * (0.5 + i * 0.22), esc * (0.08 + i * 0.03), 0, 0, TAU);
      ctx.strokeStyle = rgba(col, (0.5 - i * 0.14) * I * p);
      ctx.stroke();
    }
    const sy = r.top + ((t * 0.35) % 1) * r.height;
    const barra = ctx.createLinearGradient(0, sy - 18, 0, sy);
    barra.addColorStop(0, rgba(col, 0));
    barra.addColorStop(1, rgba(col, 0.28 * p));
    ctx.fillStyle = barra;
    ctx.fillRect(r.left + 4, sy - 18, r.width - 8, 18);
    ctx.fillStyle = rgba(claro, 0.7 * p);
    ctx.fillRect(r.left + 4, sy, r.width - 8, 1);
  }

  // ---------- Cuadro ----------

  function dibujar(t, dt) {
    const perfil = PERFILES[estado] || PERFILES.reposo;
    const k = dt > 0 ? limitar(dt * 5) : 1;
    col = mezcla(col, estado === 'espera' ? colAlerta : colVivo, k);
    vel += (perfil.vel - vel) * k;
    brillo += (perfil.brillo - brillo) * k;
    barrido += (perfil.barrido - barrido) * k;
    alerta += ((estado === 'espera' ? 1 : 0) - alerta) * k;
    fase += dt * vel;
    const B = arranque;
    const etapa = (i) => suave((B - 0.25 - i * 0.05) / 0.4);
    const I = brillo;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(fondo, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    pintarLuces(dt, I * suave(B / 0.5));
    pintarSuelo(I, suave(B / 0.6));

    const n = zonas.nucleo;
    let cx = w / 2;
    let cy = h / 2;
    let S = Math.min(w, h) * 0.3;
    if (n) {
      cx = n.left + n.width / 2;
      cy = n.top + n.height / 2;
      S = Math.min(n.width, n.height) / 2 / 1.1;
    }
    pintarConectores(cx, cy, S, I, suave((B - 0.55) / 0.4));
    pintarNucleo(cx, cy, S, t, dt, etapa);
    pintarOnda(zonas.onda, t, I, suave((B - 0.5) / 0.4));
    pintarHolo(zonas.holo, t, I, suave((B - 0.6) / 0.4));
    pintarMarco(t, I, suave(B / 0.35));
  }

  function paso(ahora) {
    const t = ahora / 1000;
    const dt = ultimo ? Math.min(0.05, t - ultimo) : 0;
    ultimo = t;
    arranque = Math.min(1, arranque + dt / DURACION_ARRANQUE);
    nivel += (nivelMeta - nivel) * 0.25;
    pulso *= Math.pow(0.04, dt);
    dibujar(t, dt);
    if (animar) rafId = requestAnimationFrame(paso);
  }

  // Sin animación se dibuja el cuadro terminado, nunca el de arranque.
  function refrescar() {
    if (animar) return;
    arranque = 1;
    nivel = nivelMeta;
    dibujar(performance.now() / 1000, 0);
  }

  function arrancarBucle() {
    cancelAnimationFrame(rafId);
    ultimo = 0;
    if (animar && !document.hidden) rafId = requestAnimationFrame(paso);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimationFrame(rafId);
    else arrancarBucle();
  });

  window.addEventListener('resize', () => {
    medir();
    refrescar();
  });
  const observador = new ResizeObserver(() => {
    leerZonas();
    refrescar();
  });
  [anclas.nucleo, anclas.holo, anclas.onda, ...(anclas.paneles || [])].filter(Boolean).forEach((el) => observador.observe(el));
  // Los paneles pueden moverse sin cambiar de tamaño (cajones en el teléfono): se releen cada medio segundo.
  setInterval(() => {
    if (!document.hidden) leerZonas();
  }, 500);
  medir();

  return {
    setEstado(nuevo) {
      estado = nuevo;
      if (!animar) {
        col = (nuevo === 'espera' ? colAlerta : colVivo).slice();
        const p = PERFILES[nuevo] || PERFILES.reposo;
        brillo = p.brillo;
        barrido = p.barrido;
        alerta = nuevo === 'espera' ? 1 : 0;
        refrescar();
      }
    },
    setNivel(valor) {
      nivelMeta = limitar(valor);
      if (!animar) refrescar();
    },
    pulsar(fuerza = 0.6) {
      pulso = Math.min(1, pulso + fuerza);
      if (animar && ondas.length < 6) ondas.push({ v: 0, f: Math.min(1, fuerza * 1.6) });
      if (!animar) refrescar();
    },
    setColores({ vivo, alerta: rojo }) {
      colVivo = hexARgb(vivo);
      colAlerta = hexARgb(rojo);
      discoAcento = crearDisco(colVivo);
      pintarFondo();
      if (!animar) col = (estado === 'espera' ? colAlerta : colVivo).slice();
      refrescar();
    },
    setNombre(texto) {
      nombre = String(texto || 'Jarvis').toUpperCase().slice(0, 14);
      refrescar();
    },
    releer() {
      leerZonas();
      refrescar();
    },
    setAnimar(valor) {
      animar = valor;
      if (animar) arrancarBucle();
      else {
        cancelAnimationFrame(rafId);
        refrescar();
      }
    },
  };
}
