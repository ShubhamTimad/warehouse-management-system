#!/usr/bin/env bash
# Run from the server checkout. Passwords are read privately inside the container.
set -euo pipefail
cd "$(dirname "$0")/.."

docker compose exec backend python -c '
import sys
from datetime import datetime, timezone
from getpass import getpass

sys.path.insert(0, "/app/backend")
import db.models
from sqlalchemy import func, select, update
from db.session import SessionLocal
from core.password_policy import validate_password, PasswordPolicyError
from core.security import hash_password
from modules.platform.users.model import User
from modules.platform.auth.model import PasswordResetToken

try:
    email = input("WMS user email: ").strip()
    if not email:
        raise ValueError("Email is required.")
    with SessionLocal() as db:
        user = db.execute(select(User).where(func.lower(User.email) == email.lower())).scalar_one_or_none()
        if user is None:
            raise ValueError("No WMS user found with that email.")
        password = getpass("New login password: ")
        if password != getpass("Confirm password: "):
            raise ValueError("Passwords do not match.")
        validate_password(password, db=db)
        now = datetime.now(timezone.utc)
        user.hashed_password = hash_password(password)
        user.password_changed_at = now
        db.execute(update(PasswordResetToken).where(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.used_at.is_(None),
        ).values(used_at=now))
        db.commit()
    print("Login password updated successfully. No email was needed.")
except (ValueError, PasswordPolicyError) as exc:
    print(str(exc), file=sys.stderr)
    sys.exit(1)
except (EOFError, KeyboardInterrupt):
    print("Cancelled. Password was not changed.", file=sys.stderr)
    sys.exit(1)
'
