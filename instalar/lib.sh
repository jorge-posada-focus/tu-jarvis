#!/usr/bin/env bash
# Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
# Funciones compartidas de los scripts de Linux y Mac.
# Compatible con bash 3.2 (el que trae macOS): sin arreglos asociativos, mapfile ni ${v,,}.
# Se carga con:  . "$DIR/lib.sh"
# Al cargarse solo define funciones.

fail() {
  echo "" >&2
  echo "$1" >&2
  echo "No se perdió nada: corrige eso y vuelve a correr el script." >&2
  exit 1
}

# Lee el último valor de una clave del .env. Quita el \r de archivos editados en Windows.
# Uso: leer_env ARCHIVO CLAVE
leer_env() {
  [ -f "$1" ] || return 0
  tr -d '\r' < "$1" \
    | sed -n "s/^[[:space:]]*$2[[:space:]]*=[[:space:]]*//p" \
    | tail -n 1 \
    | sed -e 's/[[:space:]]*$//' -e 's/^"\(.*\)"$/\1/' -e "s/^'\(.*\)'\$/\1/"
}

# Pone CLAVE=valor. Si la clave ya existe, la reemplaza; si no, la agrega al final.
# El valor llega por ENVIRON, así que las barras y los & no se interpretan.
# Uso: poner_env ARCHIVO CLAVE VALOR
poner_env() {
  local archivo="$1" tmp
  [ -f "$archivo" ] || : > "$archivo"
  tmp="$archivo.tmp.$$"
  CLAVE="$2" VALOR="$3" awk '
    BEGIN { hecho = 0; clave = ENVIRON["CLAVE"]; valor = ENVIRON["VALOR"] }
    {
      sub(/\r$/, "")
      if ($0 ~ ("^[[:space:]]*" clave "[[:space:]]*=")) {
        if (!hecho) { print clave "=" valor; hecho = 1 }
        next
      }
      print
    }
    END { if (!hecho) print clave "=" valor }
  ' "$archivo" > "$tmp" && mv "$tmp" "$archivo"
}

# Reemplaza {{NOMBRE}} por su valor y escribe el resultado. Falla si queda un marcador sin reemplazar.
# Uso: expandir_plantilla ORIGEN DESTINO [CLAVE=VALOR ...]
expandir_plantilla() {
  local origen="$1" destino="$2" texto par clave valor
  shift 2
  texto="$(cat "$origen")" || return 1
  for par in "$@"; do
    clave="${par%%=*}"
    valor="${par#*=}"
    texto="${texto//\{\{$clave\}\}/"$valor"}"
  done
  if printf '%s' "$texto" | grep -q '{{[A-Z_][A-Z_]*}}'; then
    echo "La plantilla $origen tiene un marcador sin valor." >&2
    return 1
  fi
  printf '%s\n' "$texto" > "$destino" || return 1
}

# Clave de 48 caracteres hexadecimales.
nueva_clave() {
  od -An -N24 -tx1 /dev/urandom | tr -d ' \n'
}

probar_url() {
  curl -fsS -m 3 -o /dev/null "$1" 2>/dev/null
}

# Espera hasta SEGUNDOS a que la URL responda.
esperar_url() {
  local url="$1" max i=0
  max=$(( $2 / 2 ))
  while [ "$i" -lt "$max" ]; do
    if probar_url "$url"; then return 0; fi
    sleep 2
    i=$((i + 1))
  done
  return 1
}

# Imprime el PID guardado en ARCHIVO si el proceso sigue vivo. Si no, no imprime nada y devuelve error.
pid_vivo() {
  local p
  [ -f "$1" ] || return 1
  p="$(tr -d ' \r\n' < "$1")"
  case "$p" in
    ''|*[!0-9]*) return 1 ;;
  esac
  kill -0 "$p" 2>/dev/null || return 1
  echo "$p"
}

# Para un proceso y sus hijos: primero TERM, y si no sale en 5 segundos, KILL.
parar_arbol() {
  local p="$1" h i=0
  for h in $(pgrep -P "$p" 2>/dev/null); do parar_arbol "$h"; done
  kill -TERM "$p" 2>/dev/null
  while [ "$i" -lt 5 ] && kill -0 "$p" 2>/dev/null; do
    sleep 1
    i=$((i + 1))
  done
  if kill -0 "$p" 2>/dev/null; then kill -KILL "$p" 2>/dev/null; fi
  return 0
}

es_puerto() {
  case "$1" in
    ''|*[!0-9]*) return 1 ;;
  esac
  [ "$1" -ge 1024 ] && [ "$1" -le 65535 ]
}

# Revisa el .env. Imprime una línea por problema: "ERROR: ..." o "AVISO: ...". No cambia nada.
# Uso: revisar_env ARCHIVO
revisar_env() {
  local f="$1" v re
  v="$(leer_env "$f" TU_NOMBRE)"
  [ -n "$v" ] || echo "ERROR: TU_NOMBRE está vacío. Pon tu nombre."

  v="$(leer_env "$f" JARVIS_ZONA_HORARIA)"
  re='^[A-Za-z]+(/[A-Za-z0-9_+-]+)+$'
  if [ -z "$v" ]; then
    echo "ERROR: JARVIS_ZONA_HORARIA está vacía. Pon tu zona, por ejemplo America/Bogota."
  elif ! [[ "$v" =~ $re ]]; then
    echo "ERROR: JARVIS_ZONA_HORARIA no tiene forma de zona horaria. Usa Continente/Ciudad, por ejemplo America/Bogota."
  fi

  v="$(leer_env "$f" FASE)"
  if [ "$v" != "1" ] && [ "$v" != "2" ]; then
    echo "ERROR: FASE debe ser 1 o 2. La fase 3 no se instala desde aquí."
  fi

  for k in MODELO_PROVEEDOR MODELO_ID MODELO_CLAVE; do
    v="$(leer_env "$f" "$k")"
    [ -n "$v" ] || echo "ERROR: $k está vacía. Ver .env.example para saber qué poner."
  done

  v="$(leer_env "$f" API_SERVER_KEY)"
  if [ -n "$v" ] && [ "${#v}" -lt 16 ]; then
    echo "ERROR: API_SERVER_KEY tiene menos de 16 caracteres. Bórrala para que el instalador genere una nueva."
  fi

  for k in API_SERVER_PORT PANEL_PUERTO; do
    v="$(leer_env "$f" "$k")"
    if [ -n "$v" ] && ! es_puerto "$v"; then
      echo "ERROR: $k debe ser un número entre 1024 y 65535."
    fi
  done
  pa="$(leer_env "$f" API_SERVER_PORT)"
  pb="$(leer_env "$f" PANEL_PUERTO)"
  if [ -n "$pa" ] && [ "$pa" = "$pb" ]; then
    echo "ERROR: API_SERVER_PORT y PANEL_PUERTO no pueden ser el mismo número."
  fi

  tok="$(leer_env "$f" TELEGRAM_BOT_TOKEN)"
  uid="$(leer_env "$f" TELEGRAM_ALLOWED_USERS)"
  re_tok='^[0-9]+:[A-Za-z0-9_-]+$'
  if [ -n "$tok" ] && ! [[ "$tok" =~ $re_tok ]]; then
    echo "ERROR: TELEGRAM_BOT_TOKEN no tiene la forma de un token de BotFather (números, dos puntos y letras)."
  fi
  if [ -n "$uid" ] && ! [[ "$uid" =~ ^[0-9]+$ ]]; then
    echo "ERROR: TELEGRAM_ALLOWED_USERS debe tener solo tu número de usuario de Telegram."
  fi
  if [ -n "$tok" ] && [ -z "$uid" ]; then
    echo "AVISO: Telegram no se activará: falta TELEGRAM_ALLOWED_USERS (tu número de usuario; lo da @userinfobot). Sin él, el bot no contesta a nadie. El resto de la instalación sigue igual."
  fi
  if [ -n "$uid" ] && [ -z "$tok" ]; then
    echo "AVISO: Hay TELEGRAM_ALLOWED_USERS pero no TELEGRAM_BOT_TOKEN. Telegram no se activará."
  fi
  v="$(leer_env "$f" FASE)"
  if [ "$v" = "2" ] && [ -z "$(leer_env "$f" ELEVENLABS_API_KEY)" ]; then
    echo "AVISO: Fase 2 sin ELEVENLABS_API_KEY: la voz de ElevenLabs no funcionará hasta que la pongas."
  fi
  return 0
}

# Lee el mensaje de una tarea: lo que va después de "## Mensaje para Hermes", en una sola línea.
# Uso: leer_mensaje ARCHIVO
leer_mensaje() {
  sed -n '/^## Mensaje para Hermes[[:space:]]*$/,$p' "$1" \
    | sed '1d' \
    | sed '/^## /,$d' \
    | sed '/^[[:space:]]*$/d' \
    | tr '\n' ' ' \
    | tr -d '"' \
    | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//'
}

# Devuelve 0 si Telegram se activa: hace falta el token y tu número de usuario permitido.
# Uso: telegram_activo ARCHIVO_ENV
telegram_activo() {
  local t u
  t="$(leer_env "$1" TELEGRAM_BOT_TOKEN)"
  u="$(leer_env "$1" TELEGRAM_ALLOWED_USERS)"
  [ -n "$t" ] && [[ "$u" =~ ^[0-9]+$ ]]
}

# Quita todas las líneas de una clave del archivo.
# Uso: quitar_env ARCHIVO CLAVE
quitar_env() {
  [ -f "$1" ] || return 0
  local tmp="$1.tmp.$$"
  CLAVE="$2" awk 'BEGIN { c = ENVIRON["CLAVE"] }
    { sub(/\r$/, ""); if ($0 ~ ("^[[:space:]]*" c "[[:space:]]*=")) next; print }' "$1" > "$tmp" && mv "$tmp" "$1"
}

# Devuelve 0 si algo ya responde en 127.0.0.1 en ese puerto (cualquier respuesta HTTP cuenta).
# Uso: puerto_ocupado PUERTO
puerto_ocupado() {
  curl -s -o /dev/null -m 2 "http://127.0.0.1:$1/" 2>/dev/null
}
