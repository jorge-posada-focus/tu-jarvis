#!/usr/bin/env bash
# Tu Jarvis · creado por Jorge Posada (Focus) · https://recursos.focusagents.cloud/tu-propio-jarvis/
# Deja tu Jarvis corriendo las 24 horas en un servidor (VPS) Ubuntu o Debian limpio,
# con una dirección https que se abre con una contraseña, sin túneles ni terminal.
#
# Cómo se corre, en el servidor, como root, desde la carpeta del repo (con el .env ya lleno):
#   bash instalar/servidor.sh
# Opciones: --dominio tu.dominio.com   --clave "tu contraseña"
# Sin dominio, usa una dirección gratis de la forma IP.sslip.io.
#
# Es seguro correrlo otra vez. Necesita un servidor sin otra web en los puertos 80 y 443.
# Estado: sin probar todavía en un servidor real. Ver docs/11-servidor-avanzado.md.

set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
REPO="$(dirname "$DIR")"
. "$DIR/lib.sh"

USUARIO=jarvis
DESTINO="/home/$USUARIO/jarvis"
DOMINIO=""
CLAVE=""
CLAVE_GENERADA=0

while [ $# -gt 0 ]; do
  case "$1" in
    --dominio) DOMINIO="${2:-}"; shift 2 ;;
    --clave) CLAVE="${2:-}"; shift 2 ;;
    *) fail "No conozco la opción $1. Las que existen son --dominio y --clave." ;;
  esac
done

[ "$(id -u)" = "0" ] || fail "Este script se corre como root. Entra al servidor como root, o usa: sudo bash instalar/servidor.sh"
command -v apt-get >/dev/null 2>&1 || fail "Este script es para Ubuntu o Debian (usa apt). En otro sistema, sigue los pasos a mano en docs/11-servidor-avanzado.md."
[ -f "$REPO/.env" ] || fail "No encuentro $REPO/.env. Copia .env.example como .env, llénalo y vuelve a correr este script."
for k in TU_NOMBRE JARVIS_ZONA_HORARIA MODELO_PROVEEDOR MODELO_ID MODELO_CLAVE; do
  [ -n "$(leer_env "$REPO/.env" "$k")" ] || fail "Falta $k en el .env. Llénalo y vuelve a correr este script."
done

echo "== 1 de 6: datos de acceso =="

if [ -z "$DOMINIO" ]; then
  DOMINIO="$(leer_env "$REPO/.env" PANEL_DOMINIO)"
fi
if [ -z "$DOMINIO" ]; then
  IP="$(curl -4 -fsS -m 8 https://api.ipify.org 2>/dev/null || hostname -I | awk '{print $1}')"
  [ -n "$IP" ] || fail "No pude saber la IP del servidor. Pásala con --dominio IP.sslip.io"
  read -r -p "¿Tienes un dominio apuntando a este servidor? Escríbelo, o pulsa Enter para usar $IP.sslip.io: " DOMINIO || true
  [ -n "$DOMINIO" ] || DOMINIO="$IP.sslip.io"
fi
DOMINIO="$(printf '%s' "$DOMINIO" | sed -e 's#^https\?://##' -e 's#/.*$##' | tr 'A-Z' 'a-z')"

[ -n "$CLAVE" ] || CLAVE="$(leer_env "$REPO/.env" PANEL_CLAVE)"
if [ -z "$CLAVE" ]; then
  echo "Elige la contraseña con la que vas a entrar a tu panel (mínimo 12 caracteres)."
  echo "Si pulsas Enter sin escribir nada, te genero una y te la muestro al final."
  read -r -s -p "Contraseña: " CLAVE; echo
  if [ -z "$CLAVE" ]; then
    CLAVE="$(openssl rand -base64 24 | tr -d '/+=' | cut -c1-20)"
    CLAVE_GENERADA=1
  else
    read -r -s -p "Repítela: " CLAVE2; echo
    [ "$CLAVE" = "$CLAVE2" ] || fail "Las dos contraseñas no coinciden."
  fi
fi
[ "${#CLAVE}" -ge 12 ] || fail "La contraseña es muy corta: usa al menos 12 caracteres. Cualquiera en internet puede intentar entrar."

echo "== 2 de 6: programas del servidor =="

export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y curl git ufw openssl ca-certificates gpg debian-keyring debian-archive-keyring apt-transport-https

if ! command -v node >/dev/null 2>&1 || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 18 ]; then
  apt-get install -y nodejs
fi
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 18 ] \
  || fail "Este servidor trae Node.js $(node -v) y hace falta la 18 o más. Instala una versión nueva desde nodejs.org y vuelve a correr el script."

if ! command -v caddy >/dev/null 2>&1; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -y
  apt-get install -y caddy
fi

echo "== 3 de 6: usuario y carpeta de tu Jarvis =="

id "$USUARIO" >/dev/null 2>&1 || adduser --disabled-password --gecos "" "$USUARIO"
if [ "$REPO" != "$DESTINO" ]; then
  mkdir -p "$DESTINO"
  cp -a "$REPO/." "$DESTINO/"
fi
poner_env "$DESTINO/.env" PANEL_CLAVE "$CLAVE"
poner_env "$DESTINO/.env" PANEL_DOMINIO "$DOMINIO"
chown -R "$USUARIO:$USUARIO" "/home/$USUARIO"
chmod 600 "$DESTINO/.env"

echo "== 4 de 6: instalar Hermes y tu Jarvis (como el usuario $USUARIO) =="

su - "$USUARIO" -c "cd '$DESTINO' && bash instalar/instalar.sh"
# instalar.sh deja todo arrancado a mano; aquí lo maneja el servidor, para que reviva solo.
su - "$USUARIO" -c "cd '$DESTINO' && bash instalar/parar.sh" || true

HERMES_BIN="$(su - "$USUARIO" -c 'command -v hermes' 2>/dev/null || true)"
[ -n "$HERMES_BIN" ] || HERMES_BIN="$(find "/home/$USUARIO" -type f -name hermes -perm -u+x 2>/dev/null | head -n 1)"
[ -n "$HERMES_BIN" ] || fail "No encuentro el comando hermes del usuario $USUARIO. Mira docs/08-errores-comunes.md."
PUERTO_PANEL="$(leer_env "$DESTINO/.env" PANEL_PUERTO)"
[ -n "$PUERTO_PANEL" ] || PUERTO_PANEL=8765
RUTA_PATH="$(dirname "$HERMES_BIN"):/home/$USUARIO/.local/bin:/usr/local/bin:/usr/bin:/bin"

echo "== 5 de 6: que arranque solo y se reinicie si se cae =="

cat > /etc/systemd/system/jarvis-hermes.service <<UNIDAD
[Unit]
Description=Hermes de tu Jarvis
After=network-online.target
Wants=network-online.target

[Service]
User=$USUARIO
WorkingDirectory=$DESTINO
Environment=HERMES_HOME=$DESTINO/.jarvis/hermes
Environment=PATH=$RUTA_PATH
ExecStart=$HERMES_BIN gateway run
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
UNIDAD

cat > /etc/systemd/system/jarvis-panel.service <<UNIDAD
[Unit]
Description=Panel de tu Jarvis
After=jarvis-hermes.service
Wants=jarvis-hermes.service

[Service]
User=$USUARIO
WorkingDirectory=$DESTINO
ExecStart=$(command -v node) panel/server.mjs
Restart=always
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
UNIDAD

systemctl daemon-reload
systemctl enable --now jarvis-hermes.service jarvis-panel.service

echo "== 6 de 6: dirección https con contraseña y cortafuegos =="

[ -f /etc/caddy/Caddyfile ] && ! grep -q "tu Jarvis" /etc/caddy/Caddyfile && cp /etc/caddy/Caddyfile "/etc/caddy/Caddyfile.antes-de-jarvis"
cat > /etc/caddy/Caddyfile <<CADDY
# Configuración de tu Jarvis. Caddy consigue y renueva el certificado https solo.
$DOMINIO {
	reverse_proxy 127.0.0.1:$PUERTO_PANEL {
		flush_interval -1
	}
}
CADDY
systemctl enable caddy >/dev/null 2>&1 || true
systemctl restart caddy

PUERTO_SSH="$(sshd -T 2>/dev/null | awk '/^port /{print $2; exit}')"
[ -n "$PUERTO_SSH" ] || PUERTO_SSH=22
ufw allow "$PUERTO_SSH/tcp" >/dev/null
ufw allow 80/tcp >/dev/null
ufw allow 443/tcp >/dev/null
ufw --force enable >/dev/null

esperar_url "http://127.0.0.1:$PUERTO_PANEL/login" 90 \
  || fail "El panel no respondió. Mira: journalctl -u jarvis-panel -n 50 y journalctl -u jarvis-hermes -n 50"

echo ""
echo "Listo. Tu Jarvis corre las 24 horas."
echo "Ábrelo desde cualquier navegador, sin terminal: https://$DOMINIO"
if [ "$CLAVE_GENERADA" = "1" ]; then
  echo "Contraseña (guárdala ahora, no se vuelve a mostrar): $CLAVE"
else
  echo "Entra con la contraseña que elegiste."
fi
echo "El primer https puede tardar un minuto en estar listo. Si no abre, revisa que el dominio apunte a este servidor y que el proveedor deje abiertos los puertos 80 y 443."
echo "Para ver si está vivo:  systemctl status jarvis-hermes jarvis-panel"
exit 0
