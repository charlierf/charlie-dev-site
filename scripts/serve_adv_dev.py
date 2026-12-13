#!/usr/bin/env python3
"""Local development server for adv/ with SQLite logging, /api/lawra.php (Gemini 3 Flash), and /api/admin.php."""

import functools
import hmac
import http.cookies
import http.server
import json
import os
import re
import secrets
import sqlite3
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
ADV_DIR = ROOT / "adv"
DATA_DIR = ADV_DIR / "api" / "data"
DB_PATH = DATA_DIR / "lawra.sqlite"
PROMPT_FILE = ADV_DIR / "api" / "prompt.txt"
DEFAULT_MODEL = "gemini-3-flash-preview"

SESSIONS: dict[str, bool] = {}
BRACKET_COMPLETE_RE = re.compile(
    r"\[\[LAWRA_COMPLETE\]\]\s*(?:```(?:json)?\s*)?(\{.*?\})(?:\s*```)?\s*\[\[/LAWRA_COMPLETE\]\]",
    re.S | re.I,
)
BRACKET_STRIP_RE = re.compile(r"\[\[LAWRA_COMPLETE\]\].*?\[\[/LAWRA_COMPLETE\]\]", re.S | re.I)
COMMENT_COMPLETE_RE = re.compile(r"<!--LAWRA_COMPLETE:(\{.*?\})-->", re.S)

FIELD_PATTERNS = {
    "client_name": re.compile(r"^(?:Nome(?: do cliente| completo)?|Client name)\s*:\s*(.+)$", re.I),
    "contacts": re.compile(r"^(?:Contatos?|Telefone|WhatsApp|E-?mail|Contacts?)\s*:\s*(.+)$", re.I),
    "location": re.compile(r"^(?:Localiza[çc][ãa]o|Cidade(?:\s*\/\s*Estado)?|Location)\s*:\s*(.+)$", re.I),
    "area_of_law": re.compile(r"^(?:[ÁA]rea(?: do [Dd]ireito| jur[íi]dica)?|Area of law)\s*:\s*(.+)$", re.I),
    "responsible_attorney": re.compile(r"^(?:Advogado(?: [Rr]espons[áa]vel)?|Responsible attorney)\s*:\s*(.+)$", re.I),
    "case_summary": re.compile(r"^(?:Resumo(?: do caso)?|Case summary)\s*:\s*(.+)$", re.I),
    "viability_assessment": re.compile(r"^(?:(?:Avalia[çc][ãa]o de )?[Vv]iabilidade|Viability assessment)\s*:\s*(.+)$", re.I),
}

USER_AFFIRM_RE = re.compile(
    r"\b(sim|correto|correta|certinho|certo|confirmo|confirmado|pode enviar|pode mandar|tudo certo|est[aá] certo|autorizo|concordo|ok|exato|perfeito|envie|encaminhe)\b",
    re.I,
)
USER_NEGATE_RE = re.compile(
    r"\b(n[aã]o\s+(?:est[aá]|confirmo|autorizo|envie)|corrigir|alterar|errado|errada)\b",
    re.I,
)
REPLY_FORWARD_RE = re.compile(
    r"(?:encaminhad[ao]|enviad[ao]|encaminhei|enviei|enviamos|encaminhamos|receber[aá]|entrar[aá] em contato|dentro de 24|em at[eé] 24)",
    re.I,
)


def extract_fields_from_text(text: str) -> dict[str, str]:
    extracted: dict[str, str] = {}
    for raw_line in text.splitlines():
        line = re.sub(r"^[>*•\-#\s]+", "", raw_line.strip())
        line = line.replace("**", "").replace("__", "").replace("`", "").strip()
        if not line:
            continue
        for key, pat in FIELD_PATTERNS.items():
            m = pat.match(line)
            if m:
                val = m.group(1).strip()
                if val and val.lower() not in ("—", "-", "n/a", "não informado", "não informada"):
                    extracted[key] = val
                break
    if extracted and not extracted.get("responsible_attorney"):
        extracted["responsible_attorney"] = "Charlie Fonseca"
    return extracted


def parse_completion_marker(raw_reply: str) -> tuple[bool, str, dict]:
    m = BRACKET_COMPLETE_RE.search(raw_reply)
    if m:
        clean_reply = BRACKET_STRIP_RE.sub("", raw_reply).strip()
        strip_matched = True
    else:
        m = COMMENT_COMPLETE_RE.search(raw_reply)
        if not m:
            return False, raw_reply, {}
        clean_reply = COMMENT_COMPLETE_RE.sub("", raw_reply).strip()
        strip_matched = True

    fields: dict = {}
    try:
        parsed_meta = json.loads(m.group(1))
        if isinstance(parsed_meta, dict):
            fields = {
                "status": "completed",
                "client_name": str(parsed_meta.get("client_name") or "").strip(),
                "contacts": str(parsed_meta.get("contacts") or "").strip(),
                "location": str(parsed_meta.get("location") or "").strip(),
                "area_of_law": str(parsed_meta.get("area_of_law") or "").strip(),
                "responsible_attorney": str(parsed_meta.get("responsible_attorney") or "Charlie Fonseca").strip() or "Charlie Fonseca",
                "case_summary": str(parsed_meta.get("case_summary") or "").strip(),
                "viability_assessment": str(parsed_meta.get("viability_assessment") or "").strip(),
            }
    except json.JSONDecodeError:
        pass
    return strip_matched, clean_reply, fields


def detect_implicit_completion(stored_messages: list[dict], clean_reply: str) -> dict | None:
    candidate = extract_fields_from_text(clean_reply)
    if len(candidate) < 3:
        for msg in reversed(stored_messages):
            if msg.get("role") != "model":
                continue
            ext = extract_fields_from_text(str(msg.get("text") or ""))
            if len(ext) >= 3:
                candidate = ext
                break
    if len(candidate) < 3:
        return None

    last_user_text = ""
    for msg in reversed(stored_messages):
        if msg.get("role") == "user":
            last_user_text = str(msg.get("text") or "").strip()
            break

    user_confirmed = False
    if last_user_text and len(last_user_text) <= 220:
        user_confirmed = bool(USER_AFFIRM_RE.search(last_user_text) and not USER_NEGATE_RE.search(last_user_text))

    reply_forwards = bool(REPLY_FORWARD_RE.search(clean_reply))
    if not user_confirmed and not reply_forwards:
        return None

    candidate["status"] = "completed"
    return candidate


def build_datetime_context() -> str:
    try:
        now = datetime.now(ZoneInfo("America/Maceio"))
    except Exception:
        now = datetime.now(timezone(timedelta(hours=-3)))

    weekdays = ["segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado", "domingo"]
    months = [
        "janeiro", "fevereiro", "março", "abril", "maio", "junho",
        "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
    ]
    dow = weekdays[now.weekday()]
    month = months[now.month - 1]
    in_hours = (0 <= now.weekday() <= 4) and (9 <= now.hour < 18)
    hours_note = (
        "Sim (dentro do horário comercial: segunda a sexta, 09h às 18h)."
        if in_hours
        else "Não (fora do horário comercial: segunda a sexta, 09h às 18h; o advogado responde em até 24h em dias úteis)."
    )
    return (
        "\n\n• CURRENT DATE & TIME CONTEXT (Brazil — Aracaju/SE, UTC-3):\n"
        f" - Today is {dow}, {now.day} de {month} de {now.year} ({now.strftime('%Y-%m-%d')}), current local time {now.strftime('%H:%M')}.\n"
        f" - Office currently in business hours: {hours_note}"
    )


def utc_now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def get_conn() -> sqlite3.Connection:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS conversations (
            id TEXT PRIMARY KEY,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'active',
            client_name TEXT DEFAULT '',
            contacts TEXT DEFAULT '',
            location TEXT DEFAULT '',
            area_of_law TEXT DEFAULT '',
            responsible_attorney TEXT DEFAULT 'Charlie Fonseca',
            case_summary TEXT DEFAULT '',
            viability_assessment TEXT DEFAULT '',
            notified_at TEXT DEFAULT NULL,
            messages_json TEXT NOT NULL DEFAULT '[]'
        )
        """
    )
    conn.commit()
    return conn


def normalize_session_id(raw: object) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9_-]", "", str(raw or ""))
    if 8 <= len(cleaned) <= 64:
        return cleaned
    return secrets.token_hex(16)


def fetch_conv(conn: sqlite3.Connection, sid: str) -> dict | None:
    row = conn.execute("SELECT * FROM conversations WHERE id = ? LIMIT 1", (sid,)).fetchone()
    if not row:
        return None
    d = dict(row)
    d["messages"] = json.loads(d.pop("messages_json", "[]") or "[]")
    return d


def upsert_conv(conn: sqlite3.Connection, sid: str, messages: list[dict], fields: dict | None = None) -> dict:
    fields = fields or {}
    now = utc_now()
    existing = fetch_conv(conn, sid)

    status = fields.get("status", existing["status"] if existing else "active")
    client_name = fields.get("client_name", existing["client_name"] if existing else "")
    contacts = fields.get("contacts", existing["contacts"] if existing else "")
    location = fields.get("location", existing["location"] if existing else "")
    area_of_law = fields.get("area_of_law", existing["area_of_law"] if existing else "")
    attorney = fields.get("responsible_attorney", existing["responsible_attorney"] if existing else "Charlie Fonseca")
    summary = fields.get("case_summary", existing["case_summary"] if existing else "")
    viability = fields.get("viability_assessment", existing["viability_assessment"] if existing else "")
    notified_at = fields.get("notified_at", existing["notified_at"] if existing else None)
    created_at = existing["created_at"] if existing else now
    msg_json = json.dumps(messages, ensure_ascii=False)

    if existing:
        conn.execute(
            """
            UPDATE conversations SET
                updated_at = ?, status = ?, client_name = ?, contacts = ?, location = ?,
                area_of_law = ?, responsible_attorney = ?, case_summary = ?,
                viability_assessment = ?, notified_at = ?, messages_json = ?
            WHERE id = ?
            """,
            (now, status, client_name, contacts, location, area_of_law, attorney, summary, viability, notified_at, msg_json, sid),
        )
    else:
        conn.execute(
            """
            INSERT INTO conversations (
                id, created_at, updated_at, status, client_name, contacts, location,
                area_of_law, responsible_attorney, case_summary, viability_assessment,
                notified_at, messages_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (sid, created_at, now, status, client_name, contacts, location, area_of_law, attorney, summary, viability, notified_at, msg_json),
        )
    conn.commit()
    return fetch_conv(conn, sid) or {}


def simulate_notify(conv: dict) -> bool:
    print(
        f"[LAWRA NOTIFY SIMULATED] session={conv.get('id')} client={conv.get('client_name') or 'Visitante'} area={conv.get('area_of_law') or 'Geral'} msgs={len(conv.get('messages') or [])}",
        flush=True,
    )
    return True


class AdvDevHandler(http.server.SimpleHTTPRequestHandler):
    def _is_forbidden_path(self, req_path: str) -> bool:
        norm = req_path.split("?", 1)[0]
        if norm.startswith("/api/data/"):
            return True
        if norm in ("/api/prompt.txt", "/api/config.php", "/api/config.example.php", "/api/db.php", "/api/mailer.php"):
            return True
        return False

    def _get_session_token(self) -> str:
        raw = self.headers.get("Cookie", "")
        jar = http.cookies.SimpleCookie()
        jar.load(raw)
        return jar["lawra_dev_sid"].value if "lawra_dev_sid" in jar else ""

    def _is_admin_authed(self) -> bool:
        tok = self._get_session_token()
        return bool(tok and SESSIONS.get(tok))

    def _read_json_body(self) -> dict | None:
        length = int(self.headers.get("Content-Length", "0"))
        try:
            data = json.loads(self.rfile.read(length).decode("utf-8"))
            return data if isinstance(data, dict) else None
        except Exception:
            return None

    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        if self._is_forbidden_path(parsed.path):
            self.send_error(403, "Forbidden")
            return

        if parsed.path == "/api/admin.php":
            self._handle_admin_get(urllib.parse.parse_qs(parsed.query))
            return

        super().do_GET()

    def do_POST(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/lawra.php":
            self._handle_lawra_post()
            return
        if parsed.path == "/api/admin.php":
            self._handle_admin_post(urllib.parse.parse_qs(parsed.query))
            return
        self.send_error(404, "Endpoint not found")

    def _handle_lawra_post(self) -> None:
        payload = self._read_json_body()
        if payload is None:
            self._send_json(400, {"error": "Payload inválido."})
            return

        action = "finish" if payload.get("action") == "finish" else "chat"
        sid = normalize_session_id(payload.get("session_id"))

        stored = []
        for msg in (payload.get("messages") or [])[-40:]:
            if not isinstance(msg, dict):
                continue
            role = "model" if msg.get("role") == "model" else "user"
            text = str(msg.get("text") or "").strip()[:2000]
            if text:
                stored.append({"role": role, "text": text, "ts": str(msg.get("ts") or utc_now())})

        with get_conn() as conn:
            if action == "finish":
                if not stored:
                    existing = fetch_conv(conn, sid)
                    if not existing or not existing["messages"]:
                        self._send_json(400, {"error": "Nenhuma mensagem para registrar."})
                        return
                    stored = existing["messages"]
                finish_fields: dict = {"status": "completed"}
                for msg in reversed(stored):
                    if msg.get("role") != "model":
                        continue
                    ext = extract_fields_from_text(str(msg.get("text") or ""))
                    if ext:
                        finish_fields.update(ext)
                        if len(ext) >= 3:
                            break
                conv = upsert_conv(conn, sid, stored, finish_fields)
                notified = bool(conv.get("notified_at"))
                if not notified:
                    notified = simulate_notify(conv)
                    if notified:
                        upsert_conv(conn, sid, stored, {"status": "completed", "notified_at": utc_now()})
                self._send_json(200, {"ok": True, "session_id": sid, "completed": True, "notified": notified})
                return

            if not stored:
                self._send_json(400, {"error": "Mensagem vazia."})
                return

            api_key = os.environ.get("GEMINI_API_KEY", "").strip()
            if not api_key:
                fallback = (
                    "Modo de visualização local (sem GEMINI_API_KEY definida): sua mensagem foi registrada em SQLite para teste do painel administrativo. "
                    "Você pode clicar em **Finalizar e enviar ao advogado** ou conferir em `/admin/`."
                )
                stored.append({"role": "model", "text": fallback, "ts": utc_now()})
                upsert_conv(conn, sid, stored)
                self._send_json(
                    200,
                    {
                        "configured": False,
                        "session_id": sid,
                        "reply": fallback,
                        "completed": False,
                        "notified": False,
                    },
                )
                return

            system_prompt = (
                PROMPT_FILE.read_text(encoding="utf-8").strip()
                if PROMPT_FILE.exists()
                else "Você é Lawra, assistente virtual do escritório Charlie Fonseca Advocacia."
            ) + build_datetime_context()
            model = os.environ.get("GEMINI_MODEL", DEFAULT_MODEL).strip() or DEFAULT_MODEL
            url = (
                f"https://generativelanguage.googleapis.com/v1beta/models/"
                f"{urllib.parse.quote(model)}:generateContent?key={urllib.parse.quote(api_key)}"
            )
            contents = [{"role": m["role"], "parts": [{"text": m["text"]}]} for m in stored[-24:]]
            body = json.dumps(
                {
                    "system_instruction": {"parts": [{"text": system_prompt}]},
                    "contents": contents,
                    "generationConfig": {"temperature": 0.4, "maxOutputTokens": 2048},
                }
            ).encode("utf-8")

            req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"}, method="POST")
            try:
                with urllib.request.urlopen(req, timeout=25) as resp:
                    data = json.loads(resp.read().decode("utf-8"))
            except urllib.error.HTTPError as exc:
                self._send_json(502, {"error": f"Erro Gemini API ({exc.code})."})
                return
            except Exception as exc:
                self._send_json(502, {"error": f"Falha de conexão com Gemini API: {exc}"})
                return

            parts = (((data.get("candidates") or [{}])[0]).get("content") or {}).get("parts") or []
            raw_reply = "\n".join(p.get("text", "") for p in parts if isinstance(p, dict)).strip()
            if not raw_reply:
                self._send_json(502, {"error": "Resposta vazia do modelo."})
                return

            completed, clean_reply, fields = parse_completion_marker(raw_reply)
            if not fields:
                implicit = detect_implicit_completion(stored, clean_reply)
                if implicit is not None:
                    completed = True
                    fields = implicit
                elif completed:
                    fallback_ext = extract_fields_from_text(clean_reply)
                    if fallback_ext:
                        fields.update(fallback_ext)
                    fields["status"] = "completed"

            stored.append({"role": "model", "text": clean_reply, "ts": utc_now()})
            conv = upsert_conv(conn, sid, stored, fields)
            notified = bool(conv.get("notified_at"))
            if completed and not notified:
                notified = simulate_notify(conv)
                if notified:
                    upsert_conv(conn, sid, stored, {"notified_at": utc_now()})

            self._send_json(
                200,
                {
                    "configured": True,
                    "session_id": sid,
                    "reply": clean_reply,
                    "completed": completed,
                    "notified": notified,
                },
            )

    def _admin_password(self) -> str:
        return os.environ.get("LAWRA_ADMIN_PASSWORD", "").strip()

    def _handle_admin_get(self, qs: dict[str, list[str]]) -> None:
        if not self._admin_password():
            self._send_json(503, {"configured": False, "error": "Defina LAWRA_ADMIN_PASSWORD para usar o painel localmente."})
            return

        action = (qs.get("action") or ["me"])[0]
        if action == "me":
            self._send_json(200, {"configured": True, "authenticated": self._is_admin_authed()})
            return

        if not self._is_admin_authed():
            self._send_json(401, {"error": "Não autenticado."})
            return

        if action == "list":
            with get_conn() as conn:
                rows = conn.execute("SELECT * FROM conversations ORDER BY updated_at DESC LIMIT 250").fetchall()
            items = []
            counts = {"total": 0, "completed": 0, "active": 0, "archived": 0}
            for r in rows:
                d = dict(r)
                d["messages"] = json.loads(d.pop("messages_json", "[]") or "[]")
                items.append(d)
                counts["total"] += 1
                st = d.get("status", "active")
                if st in counts:
                    counts[st] += 1
            self._send_json(200, {"items": items, "counts": counts})
            return

        self._send_json(400, {"error": "Ação GET desconhecida."})

    def _handle_admin_post(self, qs: dict[str, list[str]]) -> None:
        admin_pw = self._admin_password()
        if not admin_pw:
            self._send_json(503, {"configured": False, "error": "Defina LAWRA_ADMIN_PASSWORD para usar o painel localmente."})
            return

        action = (qs.get("action") or [""])[0]
        if action == "logout":
            tok = self._get_session_token()
            SESSIONS.pop(tok, None)
            self._send_json(200, {"ok": True}, extra_headers=[("Set-Cookie", "lawra_dev_sid=; Path=/; HttpOnly; Max-Age=0")])
            return

        payload = self._read_json_body() or {}
        if action == "login":
            pw = str(payload.get("password") or "")
            if not hmac.compare_digest(admin_pw, pw):
                self._send_json(401, {"error": "Senha inválida."})
                return
            tok = secrets.token_hex(24)
            SESSIONS[tok] = True
            self._send_json(
                200,
                {"ok": True, "authenticated": True},
                extra_headers=[("Set-Cookie", f"lawra_dev_sid={tok}; Path=/; HttpOnly; SameSite=Strict")],
            )
            return

        if not self._is_admin_authed():
            self._send_json(401, {"error": "Não autenticado."})
            return

        if action == "test-email":
            notify_to = os.environ.get("NOTIFY_EMAIL", "contato@charliefonseca.com.br")
            print(f"[LAWRA TEST EMAIL SIMULATED] to={notify_to}", flush=True)
            self._send_json(200, {"ok": True, "channel": "dev-stdout", "to": notify_to, "error": None})
            return

        sid = normalize_session_id(payload.get("id"))
        if not payload.get("id"):
            self._send_json(400, {"error": "ID inválido."})
            return

        with get_conn() as conn:
            if action == "status":
                st = str(payload.get("status") or "active")
                if st not in ("active", "completed", "archived"):
                    self._send_json(400, {"error": "Status inválido."})
                    return
                conn.execute("UPDATE conversations SET status = ?, updated_at = ? WHERE id = ?", (st, utc_now(), sid))
                conn.commit()
                self._send_json(200, {"ok": True})
                return

            if action == "notify":
                conv = fetch_conv(conn, sid)
                if not conv:
                    self._send_json(404, {"error": "Conversa não encontrada."})
                    return
                sent = simulate_notify(conv)
                if sent:
                    conn.execute("UPDATE conversations SET notified_at = ? WHERE id = ?", (utc_now(), sid))
                    conn.commit()
                self._send_json(200, {"ok": sent, "channel": "dev-stdout", "error": None})
                return

            if action == "delete":
                conn.execute("DELETE FROM conversations WHERE id = ?", (sid,))
                conn.commit()
                self._send_json(200, {"ok": True})
                return

        self._send_json(400, {"error": "Ação desconhecida."})

    def _send_json(self, code: int, obj: dict, extra_headers: list[tuple[str, str]] | None = None) -> None:
        raw = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        for k, v in (extra_headers or []):
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(raw)


def main() -> None:
    port = int(os.environ.get("PORT", "8082"))
    handler = functools.partial(AdvDevHandler, directory=str(ADV_DIR))
    with http.server.ThreadingHTTPServer(("0.0.0.0", port), handler) as httpd:
        print(f"Serving adv + /api/lawra.php + /api/admin.php on http://0.0.0.0:{port}/")
        httpd.serve_forever()


if __name__ == "__main__":
    main()
