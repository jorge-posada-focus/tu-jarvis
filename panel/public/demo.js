// Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
// Modo demostración (?demo=1). Recorre un guion fijo por los estados del panel.
// No llama a Hermes, no usa el micrófono ni la voz. Sirve para capturas y video.
// Los nombres de herramientas imitan la forma de los eventos reales de Hermes (tool, label, status).

const PAUSA_ENTRE_CICLOS = 8000;

export const GUION_DEMO = {
  pregunta: 'Pon la urgente primero y borra la lista vieja.',
  herramientas: [
    { tool: 'GOOGLECALENDAR_LIST_EVENTS', label: 'Revisando tu calendario de hoy' },
    { tool: 'GOOGLEDOCS_UPDATE_DOCUMENT', label: 'Ordenando las tareas de hoy' },
  ],
  respuesta: 'Listo, la urgente ya quedó primera. Para borrar la lista vieja necesito tu permiso.',
  aprobacion: { description: 'Borrar el documento "Tareas viejas" de tu Drive', command: 'GOOGLEDRIVE_DELETE_FILE' },
};

export async function correrDemo(ui) {
  const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
  for (;;) {
    ui.estado('escuchando');
    for (let t = 0; t < 2400; t += 60) {
      ui.nivel(0.35 + 0.3 * Math.sin(t / 260) * Math.sin(t / 97));
      await esperar(60);
    }
    ui.nivel(0);
    ui.usuario(GUION_DEMO.pregunta);

    ui.estado('pensando');
    await esperar(600);
    for (const h of GUION_DEMO.herramientas) {
      ui.progreso({ ...h, status: 'running' });
      for (let i = 0; i < 3; i++) {
        ui.pulsar(0.5);
        await esperar(280);
      }
      ui.progreso({ tool: h.tool, status: 'completed' });
      await esperar(200);
    }

    ui.estado('hablando');
    ui.asistenteInicio();
    for (const palabra of GUION_DEMO.respuesta.split(' ')) {
      ui.asistenteTrozo(palabra + ' ');
      ui.pulsar(0.55);
      await esperar(150);
    }
    ui.asistenteFin();
    await esperar(500);

    ui.estado('espera');
    ui.aprobacion(GUION_DEMO.aprobacion);
    await esperar(PAUSA_ENTRE_CICLOS);
    ui.limpiar();
    ui.estado('reposo');
    await esperar(PAUSA_ENTRE_CICLOS / 2);
  }
}
