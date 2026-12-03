// Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
// Parser de Server-Sent Events. Lo usan el servidor (lee a Hermes) y el navegador (lee al panel).
// Acepta datos partidos entre trozos y finales de linea CRLF, CR o LF.
export function crearParser(alEvento) {
  let buffer = '';
  let evento = null;
  let datos = [];
  function linea(texto) {
    if (texto === '') {
      if (datos.length) alEvento(evento || 'message', datos.join('\n'));
      evento = null;
      datos = [];
      return;
    }
    if (texto.startsWith(':')) return;
    const i = texto.indexOf(':');
    const campo = i === -1 ? texto : texto.slice(0, i);
    let valor = i === -1 ? '' : texto.slice(i + 1);
    if (valor.startsWith(' ')) valor = valor.slice(1);
    if (campo === 'event') evento = valor;
    else if (campo === 'data') datos.push(valor);
  }
  return {
    push(trozo) {
      buffer += trozo;
      for (;;) {
        const m = /\r\n|\n|\r/.exec(buffer);
        if (!m) break;
        // Un \r al final podria ser el inicio de un \r\n que llega en el siguiente trozo.
        if (m[0] === '\r' && m.index === buffer.length - 1) break;
        linea(buffer.slice(0, m.index));
        buffer = buffer.slice(m.index + m[0].length);
      }
    },
    fin() {
      if (buffer) linea(buffer.replace(/\r$/, ''));
      buffer = '';
      linea('');
    },
  };
}
