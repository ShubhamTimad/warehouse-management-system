from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any

from jinja2 import Environment, StrictUndefined, TemplateError
from sqlalchemy import select
from sqlalchemy.orm import Session

from modules.platform.emails.constants import EVENT_CODES
from modules.platform.emails.model import EmailLog, EmailTemplate, EmailTemplateMapping
from modules.platform.emails.smtp_transport import send_via_smtp
from modules.platform.settings.smtp_config import SmtpConfig, get_smtp_config, is_email_delivery_enabled


_VAR_RE = re.compile(r"{{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*}}")

_RESET_LINK_FALLBACK_BLOCK = """
{% if reset_link %}
<p>To choose or reset your password, click the button below:</p>
<p>
  <a
    href="{{reset_link}}"
    style="display:inline-block;padding:10px 18px;background:#d71920;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:600;"
  >
    Set / Reset Password
  </a>
</p>
<p>If the button does not work, copy and paste this URL into your browser:</p>
<p><a href="{{reset_link}}">{{reset_link}}</a></p>
{% endif %}
""".strip()


def extract_variables(content: str) -> list[str]:
    if not content:
        return []
    return sorted({m.group(1) for m in _VAR_RE.finditer(content)})


def _missing_vars(required: list[str], payload: dict[str, Any]) -> list[str]:
    missing: list[str] = []
    for k in required:
        if k not in payload:
            missing.append(k)
    return missing


_env = Environment(autoescape=True, undefined=StrictUndefined)


def render_template(content: str, payload: dict[str, Any]) -> str:
    tmpl = _env.from_string(content)
    return tmpl.render(**(payload or {}))


@dataclass(frozen=True)
class TriggerResult:
    status: str  # sent|failed|skipped
    missing_variables: list[str]
    error: str | None = None


class EmailSender:
    """Send via SMTP when delivery is enabled in Settings; otherwise log to console (dev)."""

    def send_email(
        self,
        *,
        to_email: str,
        subject: str,
        body: str,
        cfg: SmtpConfig | None = None,
    ) -> None:
        if cfg is None:
            if not is_email_delivery_enabled():
                print(f"[email-engine] (delivery disabled) to={to_email} subject={subject!r}\n{body}\n")
                raise RuntimeError(
                    "Email delivery is disabled. Enable SMTP in Admin → Settings, "
                    "or set EMAIL_DELIVERY_ENABLED=true and SMTP_HOST."
                )

            cfg = get_smtp_config()
            if cfg is None:
                print(
                    f"[email-engine] (SMTP not configured) to={to_email} subject={subject!r}\n{body}\n"
                )
                raise RuntimeError(
                    "SMTP is not configured. Set SMTP host, username, and app password in Admin → Settings."
                )

        send_via_smtp(cfg, to_email=to_email, subject=subject, body=body)


class EmailNotificationService:
    def __init__(self, db: Session, *, sender: EmailSender | None = None) -> None:
        self._db = db
        self._sender = sender or EmailSender()

    def trigger_event(self, *, event_code: str, payload: dict[str, Any]) -> TriggerResult:
        code = (event_code or "").strip().upper()
        if code not in EVENT_CODES:
            return self._log(code, payload, status="failed", subject="", body="", error_message="Unknown event_code")

        mapping = self._db.scalar(select(EmailTemplateMapping).where(EmailTemplateMapping.event_code == code))
        template: EmailTemplate | None
        if mapping is None:
            template = self._db.scalar(
                select(EmailTemplate)
                .where(
                    EmailTemplate.event_code == code,
                    EmailTemplate.is_active.is_(True),
                )
                .order_by(EmailTemplate.updated_at.desc(), EmailTemplate.id.desc())
            )
            if template is None:
                return TriggerResult(status="skipped", missing_variables=[], error=None)
        else:
            if not bool(mapping.is_enabled):
                return TriggerResult(status="skipped", missing_variables=[], error=None)
            template = self._db.get(EmailTemplate, int(mapping.template_id))
            if template is None or not bool(template.is_active):
                return TriggerResult(status="skipped", missing_variables=[], error=None)

        body_html = template.body_html
        if code == "USER_CREATED" and "reset_link" not in body_html and payload and payload.get("reset_link"):
            body_html = body_html + "\n\n" + _RESET_LINK_FALLBACK_BLOCK

        required = sorted(set(extract_variables(template.subject) + extract_variables(body_html)))
        missing = _missing_vars(required, payload or {})
        if missing:
            return self._log(
                code,
                payload,
                status="failed",
                subject=template.subject,
                body=body_html,
                error_message=f"Missing variables: {', '.join(missing)}",
                missing_variables=missing,
            )

        try:
            rendered_subject = render_template(template.subject, payload)
            rendered_body = render_template(body_html, payload)
        except TemplateError as exc:
            return self._log(
                code,
                payload,
                status="failed",
                subject=template.subject,
                body=template.body_html,
                error_message=f"Template render error: {exc}",
            )

        to_email = str(payload.get("email") or payload.get("to_email") or "").strip()
        if not to_email:
            return self._log(
                code,
                payload,
                status="failed",
                subject=rendered_subject,
                body=rendered_body,
                error_message="Missing recipient email (payload.email or payload.to_email)",
            )

        try:
            self._sender.send_email(to_email=to_email, subject=rendered_subject, body=rendered_body)
            return self._log(code, payload, status="sent", subject=rendered_subject, body=rendered_body, error_message=None)
        except Exception as exc:  # pragma: no cover
            return self._log(
                code,
                payload,
                status="failed",
                subject=rendered_subject,
                body=rendered_body,
                error_message=str(exc),
            )

    def _log(
        self,
        event_code: str,
        payload: dict[str, Any],
        *,
        status: str,
        subject: str,
        body: str,
        error_message: str | None,
        missing_variables: list[str] | None = None,
    ) -> TriggerResult:
        to_email = str(payload.get("email") or payload.get("to_email") or "").strip() or "—"
        self._db.add(
            EmailLog(
                event_code=event_code,
                to_email=to_email,
                subject=subject or "",
                body=body or "",
                status=status,
                error_message=error_message,
            )
        )
        self._db.commit()
        return TriggerResult(status=status, missing_variables=missing_variables or [], error=error_message)
