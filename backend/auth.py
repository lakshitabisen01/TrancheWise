import hashlib
import hmac
import os
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional

from fastapi import HTTPException, Request

from database import get_connection, row_to_dict

SESSION_TTL_DAYS = 7
PBKDF2_ITERATIONS = 210_000


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _hash_password(password: str, salt: Optional[bytes] = None) -> str:
    salt_bytes = salt or os.urandom(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt_bytes, PBKDF2_ITERATIONS)
    return f"{salt_bytes.hex()}:{dk.hex()}"


def _verify_password(password: str, stored: str) -> bool:
    try:
        salt_hex, hash_hex = stored.split(":", 1)
        salt_bytes = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(hash_hex)
    except ValueError:
        return False
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt_bytes, PBKDF2_ITERATIONS)
    return hmac.compare_digest(dk, expected)


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _extract_bearer_token(request: Request) -> str:
    auth = request.headers.get("authorization", "").strip()
    if auth.lower().startswith("bearer "):
        return auth[7:].strip()
    return request.headers.get("x-session-token", "").strip()


def _create_session(conn: Any, user_id: int) -> Dict[str, Any]:
    raw_token = secrets.token_urlsafe(32)
    token_hash = _hash_token(raw_token)
    now = _now()
    expires_at = (now + timedelta(days=SESSION_TTL_DAYS)).isoformat()
    conn.execute(
        "INSERT INTO admin_sessions (user_id, token_hash, created_at, expires_at) VALUES (?, ?, ?, ?)",
        (user_id, token_hash, now.isoformat(), expires_at),
    )
    return {"token": raw_token, "expires_at": expires_at}


def get_auth_status(request: Request) -> Dict[str, Any]:
    conn = get_connection()
    cnt_row = conn.execute("SELECT COUNT(*) AS cnt FROM admin_users").fetchone()
    cnt = cnt_row["cnt"] if isinstance(cnt_row, dict) else cnt_row[0]

    username: Optional[str] = None
    authenticated = False
    token = _extract_bearer_token(request)
    if token:
        token_hash = _hash_token(token)
        row = conn.execute(
            """
            SELECT u.username, s.expires_at
            FROM admin_sessions s
            JOIN admin_users u ON s.user_id = u.id
            WHERE s.token_hash = ?
            """,
            (token_hash,),
        ).fetchone()
        if row:
            rec = row_to_dict(row)
            if rec["expires_at"] > _now().isoformat():
                authenticated = True
                username = rec["username"]
            else:
                conn.execute("DELETE FROM admin_sessions WHERE token_hash = ?", (token_hash,))
                conn.commit()
    conn.close()
    return {
        "admin_configured": cnt > 0,
        "authenticated": authenticated,
        "username": username,
    }


def setup_first_admin(username: str, password: str) -> Dict[str, Any]:
    clean_user = username.strip()
    if len(clean_user) < 3:
        raise HTTPException(status_code=400, detail="Username must be at least 3 characters.")
    if len(password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters.")

    conn = get_connection()
    cnt_row = conn.execute("SELECT COUNT(*) AS cnt FROM admin_users").fetchone()
    cnt = cnt_row["cnt"] if isinstance(cnt_row, dict) else cnt_row[0]
    if cnt > 0:
        conn.close()
        raise HTTPException(
            status_code=409,
            detail="An admin account is already configured. Please sign in.",
        )

    pw_hash = _hash_password(password)
    cur = conn.execute(
        "INSERT INTO admin_users (username, password_hash, created_at) VALUES (?, ?, ?)",
        (clean_user, pw_hash, _now().isoformat()),
    )
    user_id = cur.lastrowid
    session = _create_session(conn, user_id)
    conn.commit()
    conn.close()
    return {
        "username": clean_user,
        "token": session["token"],
        "expires_at": session["expires_at"],
    }


def login_admin(username: str, password: str) -> Dict[str, Any]:
    clean_user = username.strip()
    conn = get_connection()
    row = conn.execute(
        "SELECT id, username, password_hash FROM admin_users WHERE username = ?",
        (clean_user,),
    ).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=401, detail="Invalid username or password.")

    user = row_to_dict(row)
    if not _verify_password(password, user["password_hash"]):
        conn.close()
        raise HTTPException(status_code=401, detail="Invalid username or password.")

    # Clean up expired sessions opportunistically
    conn.execute("DELETE FROM admin_sessions WHERE expires_at <= ?", (_now().isoformat(),))
    session = _create_session(conn, user["id"])
    conn.commit()
    conn.close()
    return {
        "username": user["username"],
        "token": session["token"],
        "expires_at": session["expires_at"],
    }


def logout_admin(request: Request) -> Dict[str, Any]:
    token = _extract_bearer_token(request)
    if token:
        conn = get_connection()
        conn.execute("DELETE FROM admin_sessions WHERE token_hash = ?", (_hash_token(token),))
        conn.commit()
        conn.close()
    return {"status": "signed_out"}


def verify_admin_session(request: Request) -> Dict[str, Any]:
    """Verify database-backed admin session token for protected endpoints."""
    token = _extract_bearer_token(request)
    if not token:
        raise HTTPException(
            status_code=401,
            detail="Admin sign-in required. Sign in via the Brand Manager account menu.",
        )

    conn = get_connection()
    row = conn.execute(
        """
        SELECT u.id, u.username, s.expires_at
        FROM admin_sessions s
        JOIN admin_users u ON s.user_id = u.id
        WHERE s.token_hash = ?
        """,
        (_hash_token(token),),
    ).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=401, detail="Invalid or expired admin session. Please sign in again.")

    rec = row_to_dict(row)
    if rec["expires_at"] <= _now().isoformat():
        conn.execute("DELETE FROM admin_sessions WHERE token_hash = ?", (_hash_token(token),))
        conn.commit()
        conn.close()
        raise HTTPException(status_code=401, detail="Admin session expired. Please sign in again.")

    conn.close()
    return {"user_id": rec["id"], "username": rec["username"]}
