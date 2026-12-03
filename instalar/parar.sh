#!/usr/bin/env bash
# Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
# Para tu Jarvis: el panel y el gateway de Hermes. No borra nada.
# Cómo se corre, desde la carpeta del repo:
#   bash instalar/parar.sh
# Si ya estaba parado, no pasa nada.

DIR="$(cd "$(dirname "$0")" && pwd)"
REPO="$(dirname "$DIR")"
. "$DIR/lib.sh"

DATOS="$REPO/.jarvis"
HERMES_HOME_DIR="$DATOS/hermes"
RUN="$DATOS/run"
export HERMES_HOME="$HERMES_HOME_DIR"

# Primero, la forma oficial de parar el gateway (solo para este HERMES_HOME).
if command -v hermes >/dev/null 2>&1 && [ -d "$HERMES_HOME_DIR" ]; then
  hermes gateway stop --yes >/dev/null 2>&1 || true
fi

# Después, lo que quedó con su PID.
PID_GATEWAY="$RUN/gateway.pid"
VIVO="$(pid_vivo "$PID_GATEWAY")"
if [ -n "$VIVO" ]; then
  parar_arbol "$VIVO"
  echo "Gateway de Hermes parado."
fi
rm -f "$PID_GATEWAY"

PID_PANEL="$RUN/panel.pid"
VIVO="$(pid_vivo "$PID_PANEL")"
if [ -n "$VIVO" ]; then
  parar_arbol "$VIVO"
  echo "Panel parado."
fi
rm -f "$PID_PANEL"

echo "Listo. Tu Jarvis está parado. Para volver a arrancarlo: bash instalar/iniciar.sh"
exit 0
