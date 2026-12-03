# Tu Jarvis · creado por Jorge Posada (Focus), con ayuda de Claude · https://recursos.focusagents.cloud/tu-propio-jarvis/
import importlib.util, pathlib
p = pathlib.Path(__file__).resolve().parent.parent / "__init__.py"
s = importlib.util.spec_from_file_location("confirmar", p); m = importlib.util.module_from_spec(s); s.loader.exec_module(m)
f = m._al_llamar
N = "mcp__composio__COMPOSIO_MULTI_EXECUTE_TOOL"
def multi(slug, **a): return {"tools": [{"tool_slug": slug, "arguments": a}]}

r = f(N, multi("GMAIL_SEND_EMAIL", recipient_email="a@b.co", subject="Hola"))
assert r and r["action"] == "approve" and "a@b.co" in r["message"] and "Hola" in r["message"]
assert f(N, multi("GMAIL_DELETE_MESSAGE"))["action"] == "approve"
assert f(N, multi("GOOGLEDOCS_CREATE_DOCUMENT", title="x")) is None      # crear un Doc propio no pide permiso
assert f(N, multi("GMAIL_FETCH_EMAILS")) is None
assert f(N, {"tools": [{"tool_slug": "GOOGLEDOCS_CREATE_DOCUMENT"}, {"tool_slug": "GMAIL_SEND_EMAIL"}]})["action"] == "approve"
assert f(N, {"algo": "raro"})["action"] == "approve"                     # no se entiende: pide permiso
assert f("mcp__composio__COMPOSIO_REMOTE_BASH_TOOL", {"command": "ls"})["action"] == "approve"
assert f("mcp__composio__COMPOSIO_SEARCH_TOOLS", {}) is None
assert f("terminal", {"command": "ls"}) is None
a = f(N, multi("GMAIL_SEND_EMAIL", recipient_email="a@b.co"))["rule_key"]
b = f(N, multi("GMAIL_SEND_EMAIL", recipient_email="c@d.co"))["rule_key"]
assert a != b
print("ok: 10 comprobaciones")
