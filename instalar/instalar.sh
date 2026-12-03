#!/usr/bin/env bash
# Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
# Instalador de tu Jarvis para Linux y Mac.
# Cómo se corre, desde la carpeta del repo:
#   bash instalar/instalar.sh
#
# Es seguro correrlo otra vez: lo que ya está hecho no se repite ni se rompe.
# Pensado para no pedir permisos de administrador (pendiente de prueba con el instalador oficial de Hermes).

echo "Tu Jarvis, creado por Jorge Posada (Focus), con ayuda de Claude."
DIR="$(cd "$(dirname "$0")" && pwd)"
REPO="$(dirname "$DIR")"
. "$DIR/lib.sh"

ENV_REPO="$REPO/.env"
ENV_EJEMPLO="$REPO/.env.example"
DATOS="$REPO/.jarvis"
HERMES_HOME_DIR="$DATOS/hermes"
NOTAS="$DATOS/notas"
PLANTILLA="$REPO/hermes/SOUL.plantilla.md"
TAREA_SEIS="$REPO/hermes/tareas/00-seis-de-la-manana.md"
URL_INSTALADOR_HERMES="https://hermes-agent.nousresearch.com/install.sh"

# Hermes lee HERMES_HOME para saber dónde guardar su estado. Así no se toca otra instalación.
export HERMES_HOME="$HERMES_HOME_DIR"

paso() {
  echo ""
  echo "== $1 =="
}

# --- 1. Leer y revisar la configuración ---------------------------------------------------

paso "1 de 6: revisar tu .env"

[ -f "$ENV_REPO" ] || fail "No encuentro el archivo .env en $REPO. Copia .env.example a .env, llénalo y vuelve a correr el instalador."

REVISION="$(revisar_env "$ENV_REPO")"
AVISOS="$(printf '%s\n' "$REVISION" | grep '^AVISO:' || true)"
ERRORES="$(printf '%s\n' "$REVISION" | grep '^ERROR:' || true)"
if [ -n "$AVISOS" ]; then printf '%s\n' "$AVISOS"; fi
if [ -n "$ERRORES" ]; then
  printf '%s\n' "$ERRORES"
  fail "Corrige esos datos en .env y vuelve a correr el instalador."
fi

API_KEY="$(leer_env "$ENV_REPO" API_SERVER_KEY)"
if [ -z "$API_KEY" ]; then
  API_KEY="$(nueva_clave)"
  poner_env "$ENV_REPO" API_SERVER_KEY "$API_KEY"
  echo "Generé API_SERVER_KEY y la guardé en .env. Es una contraseña: no la compartas."
fi

NOMBRE_JARVIS="$(leer_env "$ENV_REPO" JARVIS_NOMBRE)"
[ -n "$NOMBRE_JARVIS" ] || NOMBRE_JARVIS="Jarvis"
TU_NOMBRE="$(leer_env "$ENV_REPO" TU_NOMBRE)"
ZONA="$(leer_env "$ENV_REPO" JARVIS_ZONA_HORARIA)"
FASE="$(leer_env "$ENV_REPO" FASE)"
PUERTO_HERMES="$(leer_env "$ENV_REPO" API_SERVER_PORT)"
[ -n "$PUERTO_HERMES" ] || PUERTO_HERMES=8642
PUERTO_PANEL="$(leer_env "$ENV_REPO" PANEL_PUERTO)"
[ -n "$PUERTO_PANEL" ] || PUERTO_PANEL=8765
TELEGRAM_TOKEN="$(leer_env "$ENV_REPO" TELEGRAM_BOT_TOKEN)"
TELEGRAM_USUARIO="$(leer_env "$ENV_REPO" TELEGRAM_ALLOWED_USERS)"
MODELO_PROVEEDOR="$(leer_env "$ENV_REPO" MODELO_PROVEEDOR)"
MODELO_ID="$(leer_env "$ENV_REPO" MODELO_ID)"
MODELO_CLAVE="$(leer_env "$ENV_REPO" MODELO_CLAVE)"
TELEGRAM_ON=0
if telegram_activo "$ENV_REPO"; then TELEGRAM_ON=1; fi
echo "Tu asistente: $NOMBRE_JARVIS. Tu nombre: $TU_NOMBRE. Zona: $ZONA. Fase: $FASE."

# Los puertos tienen que estar libres antes de descargar nada. Si el que responde es nuestro
# (una instalación anterior que sigue corriendo), se permite: el paso 3 lo para.
if [ -z "$(pid_vivo "$DATOS/run/gateway.pid")" ] && puerto_ocupado "$PUERTO_HERMES"; then
  fail "El puerto $PUERTO_HERMES (API de Hermes) ya lo usa otro programa. Cambia API_SERVER_PORT en .env (por ejemplo 8643) y vuelve a correr el instalador."
fi
if [ -z "$(pid_vivo "$DATOS/run/panel.pid")" ] && puerto_ocupado "$PUERTO_PANEL"; then
  fail "El puerto $PUERTO_PANEL (el panel) ya lo usa otro programa. En algunos PCs ya hay otro servidor local ahí. Cambia PANEL_PUERTO en .env (por ejemplo 8766) y vuelve a correr el instalador."
fi

# --- 2. Node.js (lo usa el panel) ---------------------------------------------------------

paso "2 de 6: revisar Node.js"

command -v node >/dev/null 2>&1 || fail "No encuentro Node.js. Instala la versión 18 o más y vuelve a correr el instalador."
VERSION_NODE="$(node -p "process.versions.node.split('.')[0]")"
if [ "$VERSION_NODE" -lt 18 ]; then
  fail "Tienes Node.js $VERSION_NODE. Hace falta la versión 18 o más."
fi
command -v curl >/dev/null 2>&1 || fail "No encuentro curl. Instálalo con el gestor de paquetes de tu sistema y vuelve a intentar."
echo "Node.js $VERSION_NODE encontrado."

# --- 3. Hermes Agent ----------------------------------------------------------------------

paso "3 de 6: Hermes Agent"

if command -v hermes >/dev/null 2>&1; then
  echo "Hermes ya está instalado en $(command -v hermes). No se descarga nada."
else
  echo ""
  echo "Hermes Agent no está instalado. Este paso DESCARGA software:"
  echo "  - Desde: $URL_INSTALADOR_HERMES (instalador oficial de Nous Research)."
  echo "  - El instalador oficial baja lo que le falte (Git, Python, Node.js, FFmpeg y otros)."
  echo "  - Es una instalación pesada."
  echo "  - Tus datos de Jarvis quedan en $HERMES_HOME_DIR, dentro de esta carpeta."
  echo ""
  printf 'Escribe S y Enter para descargar e instalar, o cualquier otra cosa para cancelar: '
  read -r RESPUESTA
  case "$RESPUESTA" in
    S|s) ;;
    *) fail "Cancelado. No se descargó nada." ;;
  esac

  curl -fsSL "$URL_INSTALADOR_HERMES" | bash -s -- --non-interactive \
    || fail "El instalador oficial de Hermes terminó con error. Lee los mensajes de arriba y vuelve a correr este instalador."
  hash -r 2>/dev/null
  command -v hermes >/dev/null 2>&1 \
    || fail "El instalador de Hermes terminó, pero no encuentro el comando hermes. Abre una terminal nueva y vuelve a correr este instalador."
  echo "Hermes instalado en $(command -v hermes)."
fi

# Si había un Jarvis corriendo, se detiene para que tome la configuración nueva.
"$DIR/parar.sh"

# --- 4. Configurar Hermes -----------------------------------------------------------------

paso "4 de 6: configurar Hermes para tu Jarvis"

mkdir -p "$HERMES_HOME_DIR" "$NOTAS"
ENV_HERMES="$HERMES_HOME_DIR/.env"
# La API arranca sola con API_SERVER_KEY (confirmado con Hermes 0.23.6).
poner_env "$ENV_HERMES" API_SERVER_HOST 127.0.0.1
poner_env "$ENV_HERMES" API_SERVER_PORT "$PUERTO_HERMES"
poner_env "$ENV_HERMES" API_SERVER_KEY "$API_KEY"
poner_env "$ENV_HERMES" HERMES_TIMEZONE "$ZONA"
if [ "$TELEGRAM_ON" = "1" ]; then
  poner_env "$ENV_HERMES" TELEGRAM_BOT_TOKEN "$TELEGRAM_TOKEN"
  poner_env "$ENV_HERMES" TELEGRAM_ALLOWED_USERS "$TELEGRAM_USUARIO"
  echo "Telegram activado para tu usuario."
else
  quitar_env "$ENV_HERMES" TELEGRAM_BOT_TOKEN
  quitar_env "$ENV_HERMES" TELEGRAM_ALLOWED_USERS
  echo "Telegram no se activa en esta instalación (ver el aviso del paso 1)."
fi
echo "Configuración de la API y la zona horaria escrita en la carpeta de Hermes."

# El modelo y su clave se escriben con el comando de Hermes, sin preguntas.
# MODELO_ID es obligatorio: sin él, Hermes usa un modelo por defecto que este chat no puede usar.
# La clave va como argumento del comando un instante; su salida se descarta para que no se imprima.
hermes config set model.default "$MODELO_ID" >/dev/null || fail "Hermes no pudo fijar el modelo. Para ver qué falta: HERMES_HOME=\"$HERMES_HOME_DIR\" hermes doctor"
hermes config set model.provider "$MODELO_PROVEEDOR" >/dev/null || fail "Hermes no pudo fijar el proveedor. Para ver qué falta: HERMES_HOME=\"$HERMES_HOME_DIR\" hermes doctor"
hermes config set model.api_key "$MODELO_CLAVE" >/dev/null || fail "Hermes no pudo guardar la clave del modelo. Para ver qué falta: HERMES_HOME=\"$HERMES_HOME_DIR\" hermes doctor"
if [ "$MODELO_PROVEEDOR" = "openrouter" ]; then
  hermes config set OPENROUTER_API_KEY "$MODELO_CLAVE" >/dev/null || fail "Hermes no pudo guardar la clave de OpenRouter. Para ver qué falta: HERMES_HOME=\"$HERMES_HOME_DIR\" hermes doctor"
fi
echo "Modelo fijado: $MODELO_ID (proveedor $MODELO_PROVEEDOR)."

# Personalidad. Si ya había un SOUL.md distinto, se guarda una copia antes de reemplazarlo.
SOUL_DESTINO="$HERMES_HOME_DIR/SOUL.md"
SOUL_NUEVO="$HERMES_HOME_DIR/SOUL.md.nuevo"
expandir_plantilla "$PLANTILLA" "$SOUL_NUEVO" \
  "JARVIS_NOMBRE=$NOMBRE_JARVIS" "TU_NOMBRE=$TU_NOMBRE" \
  "RUTA_PENDIENTES=$NOTAS/pendientes.md" "RUTA_DIARIO=$NOTAS/diario.md" \
  || fail "No pude preparar SOUL.md a partir de la plantilla."
if [ -f "$SOUL_DESTINO" ] && cmp -s "$SOUL_NUEVO" "$SOUL_DESTINO"; then
  rm -f "$SOUL_NUEVO"
  echo "SOUL.md ya estaba al día."
else
  if [ -f "$SOUL_DESTINO" ]; then
    COPIA="$SOUL_DESTINO.anterior-$(date +%Y%m%d-%H%M%S)"
    cp "$SOUL_DESTINO" "$COPIA"
    echo "Tu SOUL.md anterior quedó guardado en: $COPIA"
  fi
  mv "$SOUL_NUEVO" "$SOUL_DESTINO"
  echo "SOUL.md escrito con tu nombre."
fi

# Confirmar acciones: Hermes pide tu permiso antes de que Composio envíe, borre o publique.
# Es un plugin, no una instrucción del SOUL: el modelo no puede saltárselo. Obligatorio.
mkdir -p "$HERMES_HOME_DIR/plugins/confirmar-acciones"
cp "$REPO/hermes/plugins/confirmar-acciones/plugin.yaml" "$REPO/hermes/plugins/confirmar-acciones/__init__.py" "$HERMES_HOME_DIR/plugins/confirmar-acciones/" || fail "No pude copiar el plugin de confirmación."
hermes plugins enable confirmar-acciones >/dev/null || fail "Hermes no pudo activar la confirmación de acciones. Para ver qué falta: HERMES_HOME=\"$HERMES_HOME_DIR\" hermes doctor"
echo "Confirmación de acciones activada: Jarvis te pide permiso antes de enviar, borrar o publicar."

# Pendientes y diario: solo se crean si no existen, para no borrar lo que Jarvis ya anotó.
if [ ! -f "$NOTAS/pendientes.md" ]; then
  printf '# Pendientes\n\nAquí anota Jarvis lo que queda por hacer. Cada línea: - [ ] tarea (fecha).\n' > "$NOTAS/pendientes.md"
fi
if [ ! -f "$NOTAS/diario.md" ]; then
  printf '# Diario\n\n' > "$NOTAS/diario.md"
fi
echo "Notas listas en: $NOTAS"

# --- 5. Tarea de las 6:00 a. m. -----------------------------------------------------------

paso "5 de 6: tarea de las 6:00 a. m."

ENTREGA=local
if [ "$TELEGRAM_ON" = "1" ]; then ENTREGA=telegram; fi
if hermes cron list 2>/dev/null | grep -q 'buenos-dias'; then
  echo "La tarea buenos-dias ya existe. No se crea otra."
else
  TMP_SEIS="$DATOS/.tarea-seis.tmp"
  expandir_plantilla "$TAREA_SEIS" "$TMP_SEIS" "RUTA_PENDIENTES=$NOTAS/pendientes.md" "RUTA_DIARIO=$NOTAS/diario.md" "TU_NOMBRE=$TU_NOMBRE" "JARVIS_NOMBRE=$NOMBRE_JARVIS" \
    || fail "No pude preparar la tarea de las 6:00 a partir de $TAREA_SEIS."
  MENSAJE_SEIS="$(leer_mensaje "$TMP_SEIS")"
  rm -f "$TMP_SEIS"
  [ -n "$MENSAJE_SEIS" ] || fail "No pude leer el mensaje de la tarea de las 6:00 en $TAREA_SEIS."
  hermes cron create "0 6 * * *" "$MENSAJE_SEIS" --deliver "$ENTREGA" --name buenos-dias >/dev/null \
    || fail "Hermes no pudo crear la tarea de las 6:00. Para revisar: HERMES_HOME=\"$HERMES_HOME_DIR\" hermes cron list"
  echo "Tarea de las 6:00 a. m. creada, con entrega $ENTREGA."
fi
if [ "$ENTREGA" = "local" ]; then
  echo "Aviso: sin Telegram, la tarea corre con entrega local. Todavía no sabemos dónde queda lo que dice, así que no te llega a ningún lado visible (ver PENDIENTES.md)."
fi
echo "Recuerda: la tarea de las 6:00 solo corre si el computador está encendido y sin suspensión a esa hora."

# --- 6. Arrancar -------------------------------------------------------------------------

paso "6 de 6: arrancar tu Jarvis"

"$DIR/iniciar.sh" || exit 1

echo ""
echo "Instalación terminada."
echo "Panel: http://localhost:$PUERTO_PANEL"
if [ "$TELEGRAM_ON" = "1" ]; then
  echo "Telegram: escribe /sethome en el chat con tu bot para que ahí lleguen las tareas (pendiente de prueba en Hermes 0.23.6)."
fi
echo "Para parar todo: bash instalar/parar.sh. Para volver a arrancar: bash instalar/iniciar.sh."
exit 0
