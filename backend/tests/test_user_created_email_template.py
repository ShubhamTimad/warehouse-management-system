from jinja2 import Environment, StrictUndefined
from modules.platform.emails.service import (
    extract_variables,
    _missing_vars,
    _RESET_LINK_FALLBACK_BLOCK,
    render_template,
)


def test_user_created_template_renders_reset_link():
    tmpl_text = """
<p>Hello {{user_name}},</p>
<p>Your account has been created and is now active.</p>
<p>You can sign in with your registered email: <strong>{{email}}</strong>.</p>
{% if temp_password %}
<p><strong>Temporary password:</strong> {{temp_password}}</p>
<p>Please change your password after you sign in.</p>
{% endif %}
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
{% if setup_link %}
<p><strong>MFA setup:</strong> <a href="{{setup_link}}">Set up your authenticator app</a></p>
{% endif %}
""".strip()

    payload = {
        "user_name": "John Doe",
        "username": "jdoe",
        "email": "jdoe@example.com",
        "company_name": "Acme Logistics",
        "temp_password": "TempPassword123!",
        "reset_link": "https://wms.example.com/reset-password?token=secure123token",
        "setup_link": "",
        "login_link": "https://wms.example.com/workspace/login",
    }

    env = Environment(autoescape=True, undefined=StrictUndefined)
    rendered = env.from_string(tmpl_text).render(**payload)

    assert "https://wms.example.com/reset-password?token=secure123token" in rendered
    assert "Set / Reset Password" in rendered
    assert "TempPassword123!" in rendered


def test_user_created_fallback_when_template_missing_reset_link():
    legacy_db_template = """
<p>Hello {{user_name}},</p>
<p>Your account has been created and is now active.</p>
<p>You can sign in with your registered email: <strong>{{email}}</strong>.</p>
{% if temp_password %}
<p><strong>Temporary password:</strong> {{temp_password}}</p>
<p>Please change your password after you sign in.</p>
{% endif %}
""".strip()

    payload = {
        "user_name": "Jane Smith",
        "username": "jsmith",
        "email": "jsmith@example.com",
        "company_name": "Acme Logistics",
        "temp_password": "",
        "reset_link": "https://wms.example.com/reset-password?token=resetxyz456",
        "setup_link": "",
        "login_link": "https://wms.example.com/workspace/login",
    }

    body_html = legacy_db_template
    if "reset_link" not in body_html and payload.get("reset_link"):
        body_html = body_html + "\n\n" + _RESET_LINK_FALLBACK_BLOCK

    required = sorted(set(extract_variables(body_html)))
    missing = _missing_vars(required, payload)
    assert not missing

    rendered = render_template(body_html, payload)
    assert "https://wms.example.com/reset-password?token=resetxyz456" in rendered
    assert "Set / Reset Password" in rendered

