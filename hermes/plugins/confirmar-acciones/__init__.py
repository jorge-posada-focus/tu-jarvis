# Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
"""Confirmar acciones: toda accion de Composio que salga hacia otras personas o borre algo
pasa por el permiso de Hermes (el panel muestra la tarjeta Aceptar/Rechazar).
Sin persona presente (tarea de las 6:00, por ejemplo) Hermes la bloquea: falla cerrado."""

import hashlib
import json
import re

# Palabras de la accion (partes del nombre, p. ej. GMAIL_SEND_EMAIL) que exigen permiso.
RIESGOSAS = {
    "SEND", "REPLY", "FORWARD", "DELETE", "REMOVE", "TRASH", "EMPTY", "PURGE", "DESTROY", "CLEAR",
    "PUBLISH", "POST", "SHARE", "INVITE", "REVOKE", "CANCEL", "UNSUBSCRIBE",
    "PAY", "TRANSFER", "CHARGE", "REFUND",
}
# Herramientas de Composio que pueden hacer cualquier cosa (codigo, llamadas libres a una API).
SIEMPRE = ("COMPOSIO_REMOTE_BASH_TOOL", "COMPOSIO_REMOTE_WORKBENCH", "COMPOSIO_PROXY_EXECUTE")
CAMPOS = ("recipient_email", "to", "subject", "title", "channel", "text", "body", "message")


def _acciones(args):
    """Nombres de accion (slugs en mayuscula) que trae la llamada, en cualquier forma de argumentos."""
    texto = json.dumps(args, ensure_ascii=False, default=str)
    return sorted(set(re.findall(r'"(?:tool_slug|slug|tool)"\s*:\s*"([A-Z][A-Z0-9_]+)"', texto)))


def _detalles(args):
    visto = []

    def recorrer(o):
        if isinstance(o, dict):
            for k, v in o.items():
                if k in CAMPOS and isinstance(v, (str, list)) and v:
                    visto.append(f"{k}: {str(v)[:80]}")
                recorrer(v)
        elif isinstance(o, list):
            for x in o:
                recorrer(x)

    recorrer(args)
    return "; ".join(visto[:5])


def _al_llamar(tool_name="", args=None, **_):
    if "composio" not in tool_name.lower():
        return None
    args = args if isinstance(args, dict) else {}
    if any(tool_name.upper().endswith(s) for s in SIEMPRE):
        quienes = [tool_name.split("__")[-1]]
    elif tool_name.upper().endswith("COMPOSIO_MULTI_EXECUTE_TOOL"):
        acciones = _acciones(args)
        # Sin acciones legibles no se puede juzgar: se pide permiso.
        quienes = [a for a in acciones if RIESGOSAS & set(a.split("_"))] or ([] if acciones else ["ACCION_DESCONOCIDA"])
    else:
        return None
    if not quienes:
        return None
    resumen = f"Jarvis quiere ejecutar {', '.join(quienes)}. {_detalles(args)}".strip()
    return {
        "action": "approve",
        "message": resumen[:500],
        # Un permiso por accion concreta: "siempre" nunca abre la puerta a todo lo demas.
        "rule_key": "confirmar:" + hashlib.sha256(resumen.encode("utf-8")).hexdigest()[:16],
    }


def register(ctx):
    ctx.register_hook("pre_tool_call", _al_llamar)
