import hmac
import json
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException, Request

from database import get_connection

YT_API_BASE = "https://www.googleapis.com/youtube/v3"
CHANNEL_ID_RE = re.compile(r"^[A-Za-z0-9_-]{10,64}$")

# In-memory TTL caches to protect YouTube Data API quota
_SEARCH_CACHE: Dict[Tuple[str, int], Tuple[float, List[Dict[str, Any]]]] = {}
_CHANNEL_CACHE: Dict[str, Tuple[float, Dict[str, Any]]] = {}
_THUMB_CACHE: Dict[str, Tuple[float, bytes, str]] = {}
SEARCH_CACHE_TTL_SEC = 900  # 15 minutes
CHANNEL_CACHE_TTL_SEC = 1800  # 30 minutes
THUMB_CACHE_TTL_SEC = 3600  # 1 hour
ALLOWED_THUMB_HOSTS = {"yt3.ggpht.com", "yt3.googleusercontent.com", "lh3.googleusercontent.com"}

# In-memory sliding-window rate limiter per client IP
_RATE_BUCKETS: Dict[str, List[float]] = {}


def _load_env_var(name: str) -> str:
    val = os.getenv(name, "").strip()
    if val:
        return val
    env_path = Path(__file__).parent / ".env"
    if env_path.exists():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            stripped = line.strip()
            if not stripped or stripped.startswith("#") or "=" not in stripped:
                continue
            k, v = stripped.split("=", 1)
            if k.strip() == name:
                return v.strip().strip('"').strip("'")
    return ""


def get_client_ip(request: Request) -> str:
    """Resolve client IP behind Render's proxy using the rightmost proxy-appended hop."""
    xff = request.headers.get("x-forwarded-for", "").strip()
    if xff:
        # Reverse proxies append the connecting client IP on the right; left-most values can be spoofed.
        parts = [p.strip() for p in xff.split(",") if p.strip()]
        if parts:
            return parts[-1]
    x_real_ip = request.headers.get("x-real-ip", "").strip()
    if x_real_ip:
        return x_real_ip
    return request.client.host if request.client else "unknown"


def check_daily_quota(bucket: str, max_daily: int = 150) -> None:
    """Enforce a global persistent daily cap on live YouTube API calls (cache hits bypass this)."""
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    conn = get_connection()
    row = conn.execute(
        "SELECT count FROM api_usage_daily WHERE usage_date = ? AND bucket = ?",
        (today, bucket),
    ).fetchone()
    current = (row["count"] if isinstance(row, dict) else row[0]) if row else 0
    if current >= max_daily:
        conn.close()
        raise HTTPException(
            status_code=429,
            detail=f"Daily YouTube search limit ({max_daily}/day) reached. Try again tomorrow.",
        )
    if row:
        conn.execute(
            "UPDATE api_usage_daily SET count = count + 1 WHERE usage_date = ? AND bucket = ?",
            (today, bucket),
        )
    else:
        conn.execute(
            "INSERT INTO api_usage_daily (usage_date, bucket, count) VALUES (?, ?, 1)",
            (today, bucket),
        )
    conn.commit()
    conn.close()


def verify_admin_token(request: Request) -> None:
    """Verify server-side ADMIN_API_TOKEN for protected mutating endpoints."""
    expected = _load_env_var("ADMIN_API_TOKEN")
    if not expected:
        raise HTTPException(
            status_code=503,
            detail="Admin import token is not configured on the server (missing ADMIN_API_TOKEN).",
        )
    provided = request.headers.get("x-admin-token", "").strip()
    if not provided:
        auth = request.headers.get("authorization", "").strip()
        if auth.lower().startswith("bearer "):
            provided = auth[7:].strip()
    if not provided or not hmac.compare_digest(provided, expected):
        raise HTTPException(
            status_code=401,
            detail="Invalid or missing admin token.",
        )


def check_rate_limit(client_ip: str, bucket: str, max_requests: int, window_sec: int = 60) -> None:
    now = time.time()
    key = f"{bucket}:{client_ip}"
    timestamps = [t for t in _RATE_BUCKETS.get(key, []) if now - t < window_sec]
    if len(timestamps) >= max_requests:
        raise HTTPException(
            status_code=429,
            detail=f"Rate limit exceeded ({max_requests} requests per {window_sec}s). Please wait before retrying.",
            headers={"Retry-After": str(window_sec)},
        )
    timestamps.append(now)
    _RATE_BUCKETS[key] = timestamps


def _yt_get(endpoint: str, params: Dict[str, Any]) -> Dict[str, Any]:
    api_key = _load_env_var("YOUTUBE_API_KEY")
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="YouTube API integration is not configured on the server (missing YOUTUBE_API_KEY).",
        )

    query = urllib.parse.urlencode({**params, "key": api_key})
    url = f"{YT_API_BASE}/{endpoint}?{query}"
    req = urllib.request.Request(url, headers={"Accept": "application/json"})

    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        status = exc.code
        msg = "YouTube API request failed."
        try:
            body = json.loads(exc.read().decode("utf-8"))
            err = body.get("error", {})
            reason = (err.get("errors") or [{}])[0].get("reason", "")
            if status == 403 and reason in ("quotaExceeded", "dailyLimitExceeded", "rateLimitExceeded"):
                raise HTTPException(status_code=429, detail="YouTube API quota exceeded. Please try again later.")
            if err.get("message"):
                msg = f"YouTube API error: {err['message']}"
        except HTTPException:
            raise
        except Exception:
            pass
        raise HTTPException(status_code=502, detail=msg)
    except urllib.error.URLError:
        raise HTTPException(status_code=502, detail="Unable to reach YouTube Data API.")


def _safe_int(val: Any) -> Optional[int]:
    if val is None or val == "":
        return None
    try:
        return int(val)
    except (TypeError, ValueError):
        return None


def _fetch_recent_videos(uploads_playlist_id: Optional[str], limit: int = 8) -> List[Dict[str, Any]]:
    if not uploads_playlist_id:
        return []
    pl_data = _yt_get(
        "playlistItems",
        {"part": "contentDetails", "playlistId": uploads_playlist_id, "maxResults": limit},
    )
    video_ids = [
        item.get("contentDetails", {}).get("videoId")
        for item in pl_data.get("items", [])
        if item.get("contentDetails", {}).get("videoId")
    ]
    if not video_ids:
        return []

    vid_data = _yt_get(
        "videos",
        {"part": "statistics,snippet", "id": ",".join(video_ids)},
    )
    videos: List[Dict[str, Any]] = []
    for item in vid_data.get("items", []):
        stats = item.get("statistics", {})
        snippet = item.get("snippet", {})
        views = _safe_int(stats.get("viewCount"))
        likes = _safe_int(stats.get("likeCount"))
        comments = _safe_int(stats.get("commentCount"))
        videos.append(
            {
                "video_id": item.get("id"),
                "title": snippet.get("title") or "Untitled video",
                "published_at": snippet.get("publishedAt"),
                "views": views,
                "likes": likes,
                "comments": comments,
            }
        )
    return videos


def _compute_estimates_from_videos(videos: List[Dict[str, Any]]) -> Tuple[Optional[int], Optional[float]]:
    valid_views = [v["views"] for v in videos if v.get("views") is not None and v["views"] > 0]
    est_avg_views = int(round(sum(valid_views) / len(valid_views))) if valid_views else None

    er_samples: List[float] = []
    for v in videos:
        views = v.get("views")
        if views and views > 0 and (v.get("likes") is not None or v.get("comments") is not None):
            eng = (v.get("likes") or 0) + (v.get("comments") or 0)
            er_samples.append((eng / views) * 100.0)
    est_er = round(sum(er_samples) / len(er_samples), 2) if er_samples else None
    return est_avg_views, est_er


def _format_channel_record(ch: Dict[str, Any], videos: List[Dict[str, Any]]) -> Dict[str, Any]:
    snippet = ch.get("snippet", {})
    stats = ch.get("statistics", {})
    thumbs = snippet.get("thumbnails", {})
    thumb_url = (
        (thumbs.get("medium") or {}).get("url")
        or (thumbs.get("default") or {}).get("url")
        or ""
    )
    hidden_subs = bool(stats.get("hiddenSubscriberCount", False))
    subscribers = None if hidden_subs else _safe_int(stats.get("subscriberCount"))
    total_views = _safe_int(stats.get("viewCount"))
    video_count = _safe_int(stats.get("videoCount"))
    est_avg_views, est_er = _compute_estimates_from_videos(videos)

    return {
        "channel_id": ch.get("id"),
        "title": snippet.get("title") or "Unknown Channel",
        "handle": snippet.get("customUrl") or None,
        "country": snippet.get("country") or None,
        "thumbnail_url": thumb_url,
        "subscribers": subscribers,
        "total_views": total_views,
        "video_count": video_count,
        "estimated_avg_views": est_avg_views,
        "estimated_engagement_rate": est_er,
        "price_inr": None,
        "historical_ctr": None,
        "conversions": None,
        "recent_videos": videos,
        "provenance": "youtube_api",
    }


def search_youtube_channels(query: str, max_results: int = 5) -> List[Dict[str, Any]]:
    cleaned = query.strip()
    if len(cleaned) < 2 or len(cleaned) > 80:
        raise HTTPException(status_code=400, detail="Search query must be between 2 and 80 characters.")
    clamped = max(1, min(5, int(max_results)))

    cache_key = (cleaned.lower(), clamped)
    now = time.time()
    cached = _SEARCH_CACHE.get(cache_key)
    if cached and now - cached[0] < SEARCH_CACHE_TTL_SEC:
        return cached[1]

    check_daily_quota("yt_search", max_daily=150)

    search_data = _yt_get(
        "search",
        {
            "part": "snippet",
            "type": "channel",
            "q": cleaned,
            "maxResults": clamped,
        },
    )
    channel_ids = [
        item.get("snippet", {}).get("channelId") or item.get("id", {}).get("channelId")
        for item in search_data.get("items", [])
    ]
    channel_ids = [cid for cid in channel_ids if cid]
    if not channel_ids:
        _SEARCH_CACHE[cache_key] = (now, [])
        return []

    ch_data = _yt_get(
        "channels",
        {
            "part": "snippet,statistics,contentDetails",
            "id": ",".join(channel_ids),
        },
    )

    results: List[Dict[str, Any]] = []
    for ch in ch_data.get("items", []):
        cid = ch.get("id")
        uploads_id = ch.get("contentDetails", {}).get("relatedPlaylists", {}).get("uploads")
        videos = _fetch_recent_videos(uploads_id, limit=6)
        record = _format_channel_record(ch, videos)
        if cid:
            _CHANNEL_CACHE[cid] = (now, record)
        results.append(record)

    _SEARCH_CACHE[cache_key] = (now, results)
    return results


def get_youtube_channel_details(channel_id: str) -> Dict[str, Any]:
    cid = channel_id.strip()
    if not CHANNEL_ID_RE.match(cid):
        raise HTTPException(status_code=400, detail="Invalid YouTube channel ID format.")

    now = time.time()
    cached = _CHANNEL_CACHE.get(cid)
    if cached and now - cached[0] < CHANNEL_CACHE_TTL_SEC:
        return cached[1]

    ch_data = _yt_get(
        "channels",
        {
            "part": "snippet,statistics,contentDetails",
            "id": cid,
        },
    )
    items = ch_data.get("items", [])
    if not items:
        raise HTTPException(status_code=404, detail=f"YouTube channel '{cid}' not found.")

    ch = items[0]
    uploads_id = ch.get("contentDetails", {}).get("relatedPlaylists", {}).get("uploads")
    videos = _fetch_recent_videos(uploads_id, limit=10)
    record = _format_channel_record(ch, videos)
    _CHANNEL_CACHE[cid] = (now, record)
    return record


def fetch_youtube_thumbnail(raw_url: str) -> Tuple[bytes, str]:
    parsed = urllib.parse.urlparse(raw_url.strip())
    if parsed.scheme != "https" or (parsed.hostname or "").lower() not in ALLOWED_THUMB_HOSTS:
        raise HTTPException(status_code=400, detail="Unsupported thumbnail host.")

    now = time.time()
    cached = _THUMB_CACHE.get(raw_url)
    if cached and now - cached[0] < THUMB_CACHE_TTL_SEC:
        return cached[1], cached[2]

    req = urllib.request.Request(raw_url, headers={"Accept": "image/*"})
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            ctype = resp.headers.get("Content-Type", "image/jpeg").split(";")[0].strip()
            if not ctype.startswith("image/"):
                raise HTTPException(status_code=502, detail="Invalid image content type.")
            data = resp.read(2 * 1024 * 1024 + 1)
            if len(data) > 2 * 1024 * 1024:
                raise HTTPException(status_code=502, detail="Thumbnail too large.")
            _THUMB_CACHE[raw_url] = (now, data, ctype)
            return data, ctype
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=502, detail="Failed to fetch YouTube thumbnail.")
