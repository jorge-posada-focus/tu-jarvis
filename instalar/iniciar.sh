#!/usr/bin/env bash
# Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
# Arranca tu Jarvis: el gateway de Hermes y el panel. Abre el panel en el navegador.
# Cómo se corre, desde la carpeta del repo:
#   bash instalar/iniciar.sh
# Si ya está corriendo, solo lo avisa.

DIR="$(cd "$(dirname "$0")" && pwd)"
REPO="$(dirname "$DIR")"
. "$DIR/lib.sh"

ENV_REPO="$REPO/.env"
DATOS="$REPO/.jarvis"
HERMES_HOME_DIR="$DATOS/hermes"
RUN="$DATOS/run"
LOGS="$DATOS/logs"
export HERMES_HOME="$HERMES_HOME_DIR"

mkdir -p "$RUN" "$LOGS"

[ -f "$ENV_REPO" ] || fail "No encuentro .env en $REPO. Corre primero instalar.sh."
command -v hermes >/dev/null 2>&1 || fail "No encuentro el comando hermes. Corre primero instalar.sh."
[ -f "$HERMES_HOME_DIR/.env" ] || fail "No hay configuración de Hermes en $HERMES_HOME_DIR. Corre primero instalar.sh."

PUERTO_HERMES="$(leer_env "$ENV_REPO" API_SERVER_PORT)"
[ -n "$PUERTO_HERMES" ] || PUERTO_HERMES=8642
PUERTO_PANEL="$(leer_env "$ENV_REPO" PANEL_PUERTO)"
[ -n "$PUERTO_PANEL" ] || PUERTO_PANEL=8765

# --- Gateway de Hermes (la API que usa el panel) -----------------------------------------

PID_GATEWAY="$RUN/gateway.pid"
URL_HERMES="http://127.0.0.1:$PUERTO_HERMES/health"
VIVO_GATEWAY="$(pid_vivo "$PID_GATEWAY")"

if [ -n "$VIVO_GATEWAY" ] && probar_url "$URL_HERMES"; then
  echo "Hermes ya está en marcha."
elif [ -z "$VIVO_GATEWAY" ] && puerto_ocupado "$PUERTO_HERMES"; then
  fail "El puerto $PUERTO_HERMES ya lo usa otro programa (quizá otra instalación de Hermes). Cambia API_SERVER_PORT en .env y corre instalar.sh otra vez."
else
  [ -n "$VIVO_GATEWAY" ] && parar_arbol "$VIVO_GATEWAY"
  (
    cd "$REPO" && nohup hermes gateway run > "$LOGS/gateway.log" 2> "$LOGS/gateway.error.log" < /dev/null &
    echo $! > "$PID_GATEWAY"
  )
  echo "Gateway de Hermes arrancando en segundo plano."
  echo "La primera vez tarda entre 45 y 60 segundos en abrir el puerto. Es normal. Esperando hasta 2 minutos..."
  if ! esperar_url "$URL_HERMES" 120; then
    echo "Hermes no respondió en 2 minutos en $URL_HERMES." >&2
    echo "Mira los últimos mensajes en: $LOGS/gateway.error.log y $LOGS/gateway.log" >&2
    fail "Después corre 'hermes doctor' con HERMES_HOME=$HERMES_HOME_DIR (ver docs/08-errores-comunes.md)."
  fi
  echo "Hermes respondió."
fi

# --- Panel --------------------------------------------------------------------------------

[ -f "$REPO/panel/server.mjs" ] || fail "No encuentro panel/server.mjs dentro de $REPO. Revisa que copiaste el repo completo."
command -v node >/dev/null 2>&1 || fail "No encuentro Node.js. Instala la versión 18 o más y vuelve a intentar."

PID_PANEL="$RUN/panel.pid"
URL_PANEL="http://127.0.0.1:$PUERTO_PANEL/"
VIVO_PANEL="$(pid_vivo "$PID_PANEL")"

if [ -n "$VIVO_PANEL" ] && probar_url "$URL_PANEL"; then
  echo "El panel ya está en marcha."
elif [ -z "$VIVO_PANEL" ] && puerto_ocupado "$PUERTO_PANEL"; then
  fail "El puerto $PUERTO_PANEL ya lo usa otro programa. Cambia PANEL_PUERTO en .env y vuelve a intentar."
else
  [ -n "$VIVO_PANEL" ] && parar_arbol "$VIVO_PANEL"
  (
    cd "$REPO" && nohup node panel/server.mjs > "$LOGS/panel.log" 2> "$LOGS/panel.error.log" < /dev/null &
    echo $! > "$PID_PANEL"
  )
  if ! esperar_url "$URL_PANEL" 30; then
    fail "El panel no respondió en 30 segundos. Mira: $LOGS/panel.error.log"
  fi
  echo "Panel listo."
fi

if command -v xdg-open >/dev/null 2>&1; then
  xdg-open "http://localhost:$PUERTO_PANEL/" >/dev/null 2>&1 &
elif command -v open >/dev/null 2>&1; then
  open "http://localhost:$PUERTO_PANEL/" >/dev/null 2>&1
fi

echo ""
echo "Tu panel: http://localhost:$PUERTO_PANEL (ábrelo en el navegador si no se abrió sola)."
echo "Hermes y el panel corren ocultos, en segundo plano. No hay ventanas que cerrar."
echo "Para cerrarlos, usa: bash instalar/parar.sh. No hace falta pulsar Ctrl+C."
exit 0
