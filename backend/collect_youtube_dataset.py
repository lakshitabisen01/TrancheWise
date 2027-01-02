import argparse
import json
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

YT_API_BASE = "https://www.googleapis.com/youtube/v3"
DATA_DIR = Path(__file__).parent / "data"
STATE_PATH = DATA_DIR / "youtube_collector_state.json"
CREATORS_PATH = DATA_DIR / "youtube_creators.json"
VIDEOS_PATH = DATA_DIR / "youtube_videos.json"

MIN_ELIGIBLE_VIDEOS = 40
MIN_SPAN_DAYS = 365
RECENT_EXCLUSION_DAYS = 14
MAX_PLAYLIST_PAGES = 4  # up to 200 videos per channel to ensure >=40 videos & >=12 months after exclusions

DISCOVERY_QUERIES: List[Tuple[str, str]] = [
    ("skincare routine india", "Skincare & Beauty"),
    ("sunscreen review india", "Skincare & Beauty"),
    ("college vlog india", "College & Youth Lifestyle"),
    ("student life india", "College & Youth Lifestyle"),
    ("tech review india", "Tech & Gadgets"),
    ("budget smartphone review india", "Tech & Gadgets"),
    ("fitness workout india", "Fitness & Outdoor"),
    ("home workout nutrition india", "Fitness & Outdoor"),
    ("makeup tutorial india", "Skincare & Beauty"),
    ("hostel life india", "College & Youth Lifestyle"),
    ("laptop unboxing india", "Tech & Gadgets"),
    ("running marathon india", "Fitness & Outdoor"),
    ("haircare routine india", "Skincare & Beauty"),
    ("study with me india", "College & Youth Lifestyle"),
    ("ai tools productivity india", "Tech & Gadgets"),
    ("cricket fitness training india", "Fitness & Outdoor"),
    ("dermatologist skincare india", "Skincare & Beauty"),
    ("acne skincare routine", "Skincare & Beauty"),
    ("mens grooming skincare india", "Skincare & Beauty"),
    ("indian beauty blogger", "Skincare & Beauty"),
    ("delhi university vlog", "College & Youth Lifestyle"),
    ("iit college vlog", "College & Youth Lifestyle"),
    ("mumbai college vlog", "College & Youth Lifestyle"),
    ("bangalore lifestyle vlog", "College & Youth Lifestyle"),
    ("tech burner gadget review", "Tech & Gadgets"),
    ("camera review india", "Tech & Gadgets"),
    ("coding software developer india", "Tech & Gadgets"),
    ("pc build india", "Tech & Gadgets"),
    ("gym diet plan india", "Fitness & Outdoor"),
    ("yoga wellness india", "Fitness & Outdoor"),
    ("trekking travel india", "Fitness & Outdoor"),
    ("cycling fitness india", "Fitness & Outdoor"),
    ("minimalist lifestyle india", "College & Youth Lifestyle"),
    ("fashion haul india", "Skincare & Beauty"),
    ("healthy recipes india", "Fitness & Outdoor"),
    ("smartphone comparison india", "Tech & Gadgets"),
    ("korean skincare review", "Skincare & Beauty"),
    ("engineering student vlog india", "College & Youth Lifestyle"),
    ("headphones earbuds review india", "Tech & Gadgets"),
    ("calisthenics workout india", "Fitness & Outdoor"),
]


def _load_api_key() -> str:
    val = os.getenv("YOUTUBE_API_KEY", "").strip()
    if val:
        return val
    env_path = Path(__file__).parent / ".env"
    if env_path.exists():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            s = line.strip()
            if not s or s.startswith("#") or "=" not in s:
                continue
            k, v = s.split("=", 1)
            if k.strip() == "YOUTUBE_API_KEY":
                return v.strip().strip('"').strip("'")
    raise RuntimeError("YOUTUBE_API_KEY not found in environment or backend/.env")


def _parse_iso_duration_sec(iso: str) -> int:
    m = re.match(r"^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$", iso or "")
    if not m:
        return 0
    h = int(m.group(1) or 0)
    mins = int(m.group(2) or 0)
    s = int(m.group(3) or 0)
    return h * 3600 + mins * 60 + s


def _follower_band(subscribers: int) -> str:
    if subscribers < 100_000:
        return "nano_micro"
    if subscribers < 500_000:
        return "mid"
    return "macro"


class QuotaTracker:
    def __init__(self, initial: Optional[Dict[str, int]] = None) -> None:
        d = initial or {}
        self.search_list_calls = int(d.get("search_list_calls", 0))
        self.other_calls = int(d.get("other_calls", 0))

    @property
    def search_units(self) -> int:
        return self.search_list_calls * 100

    @property
    def other_units(self) -> int:
        return self.other_calls

    @property
    def total_units(self) -> int:
        return self.search_units + self.other_units

    def to_dict(self) -> Dict[str, int]:
        return {
            "search_list_calls": self.search_list_calls,
            "search_list_units": self.search_units,
            "other_calls": self.other_calls,
            "other_units": self.other_units,
            "total_units": self.total_units,
        }


def _yt_get(endpoint: str, params: Dict[str, Any], api_key: str, quota: QuotaTracker) -> Dict[str, Any]:
    query = urllib.parse.urlencode({**params, "key": api_key})
    url = f"{YT_API_BASE}/{endpoint}?{query}"
    req = urllib.request.Request(url, headers={"Accept": "application/json"})
    last_err: Optional[Exception] = None
    for attempt in range(6):
        try:
            with urllib.request.urlopen(req, timeout=40) as resp:
                if endpoint == "search":
                    quota.search_list_calls += 1
                else:
                    quota.other_calls += 1
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            body = exc.read().decode("utf-8", errors="ignore")
            raise RuntimeError(f"YouTube API HTTP {exc.code} on {endpoint}: {body[:250]}") from exc
        except (TimeoutError, urllib.error.URLError, OSError) as exc:
            last_err = exc
            time.sleep(min(20.0, 2.5 * (attempt + 1)))
    raise RuntimeError(f"YouTube API request failed after retries on {endpoint}: {last_err}")


def _load_json(path: Path, default: Any) -> Any:
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    return default


def _save_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    payload = json.dumps(data, indent=2)
    for attempt in range(8):
        try:
            tmp.write_text(payload, encoding="utf-8")
            tmp.replace(path)
            return
        except PermissionError:
            if attempt < 7:
                time.sleep(0.5 * (attempt + 1))
            else:
                path.write_text(payload, encoding="utf-8")


def collect_dataset(target_channels: int, max_search_calls: int) -> Dict[str, Any]:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    api_key = _load_api_key()
    cutoff_dt = datetime.now(timezone.utc) - timedelta(days=RECENT_EXCLUSION_DAYS)

    state = _load_json(
        STATE_PATH,
        {
            "discovered_channels": {},  # channel_id -> category
            "processed_channels": [],
            "completed_queries": [],
            "quota": {},
        },
    )
    quota = QuotaTracker(state.get("quota"))
    creators: Dict[str, Dict[str, Any]] = _load_json(CREATORS_PATH, {})
    videos_by_channel: Dict[str, List[Dict[str, Any]]] = _load_json(VIDEOS_PATH, {})

    discovered: Dict[str, str] = state["discovered_channels"]
    processed = set(state["processed_channels"])
    completed_queries = set(state["completed_queries"])

    # Reconcile any partial channel where creators was saved but videos was interrupted
    missing_vids = [cid for cid in list(creators.keys()) if cid not in videos_by_channel]
    for cid in missing_vids:
        creators.pop(cid, None)
        processed.discard(cid)

    # Note: we may need more discovery queries if initial batch is exhausted before reaching target_channels
    while len(creators) < target_channels:
        # Phase 1: Discover candidate channels via search.list (100 units/call)
        search_calls_this_run = 0
        for q, category in DISCOVERY_QUERIES:
            if q in completed_queries:
                continue
            if len(creators) >= target_channels:
                break
            if search_calls_this_run >= max_search_calls:
                break
            unprocessed_count = sum(1 for cid in discovered if cid not in processed)
            if unprocessed_count >= max(25, (target_channels - len(creators)) * 2):
                break

            data = _yt_get(
                "search",
                {"part": "snippet", "type": "channel", "q": q, "maxResults": 50},
                api_key,
                quota,
            )
            search_calls_this_run += 1
            for item in data.get("items", []):
                cid = item.get("id", {}).get("channelId")
                if cid and cid not in discovered:
                    discovered[cid] = category
            completed_queries.add(q)

            state["discovered_channels"] = discovered
            state["completed_queries"] = sorted(completed_queries)
            state["quota"] = quota.to_dict()
            _save_json(STATE_PATH, state)
            time.sleep(0.15)

        pending_ids = [cid for cid in discovered if cid not in processed]
        if not pending_ids:
            break

        # Phase 2: Batch-fetch channel details (50 per call, 1 unit/call)
        saved_since_vid_flush = 0
        for i in range(0, len(pending_ids), 50):
            if len(creators) >= target_channels:
                break
            batch = pending_ids[i : i + 50]
            ch_data = _yt_get(
                "channels",
                {"part": "snippet,statistics,contentDetails", "id": ",".join(batch)},
                api_key,
                quota,
            )
            for ch in ch_data.get("items", []):
                if len(creators) >= target_channels:
                    break
                cid = ch["id"]
                processed.add(cid)
                stats = ch.get("statistics", {})
                if stats.get("hiddenSubscriberCount"):
                    continue
                subs = int(stats.get("subscriberCount") or 0)
                video_count = int(stats.get("videoCount") or 0)
                uploads_pid = ch.get("contentDetails", {}).get("relatedPlaylists", {}).get("uploads")
                if not uploads_pid or subs < 1_000 or video_count < MIN_ELIGIBLE_VIDEOS:
                    continue

                # Phase 3: Fetch video IDs from uploads playlist (1 unit/page)
                vid_ids: List[str] = []
                page_token: Optional[str] = None
                for _ in range(MAX_PLAYLIST_PAGES):
                    pl_params: Dict[str, Any] = {
                        "part": "contentDetails",
                        "playlistId": uploads_pid,
                        "maxResults": 50,
                    }
                    if page_token:
                        pl_params["pageToken"] = page_token
                    pl_data = _yt_get("playlistItems", pl_params, api_key, quota)
                    for item in pl_data.get("items", []):
                        vid = item.get("contentDetails", {}).get("videoId")
                        if vid:
                            vid_ids.append(vid)
                    page_token = pl_data.get("nextPageToken")
                    if not page_token:
                        break

                if len(vid_ids) < MIN_ELIGIBLE_VIDEOS:
                    continue

                # Phase 4: Fetch video statistics & duration (50 per call, 1 unit/call)
                eligible_videos: List[Dict[str, Any]] = []
                for j in range(0, len(vid_ids), 50):
                    vbatch = vid_ids[j : j + 50]
                    vdata = _yt_get(
                        "videos",
                        {"part": "snippet,statistics,contentDetails", "id": ",".join(vbatch)},
                        api_key,
                        quota,
                    )
                    for v in vdata.get("items", []):
                        snip = v.get("snippet", {})
                        vstats = v.get("statistics", {})
                        cdet = v.get("contentDetails", {})
                        pub_raw = snip.get("publishedAt")
                        if not pub_raw:
                            continue
                        pub_dt = datetime.fromisoformat(pub_raw.replace("Z", "+00:00"))
                        # Exclude very recent videos (< 14 days old) whose views are still growing
                        if pub_dt > cutoff_dt:
                            continue
                        if "viewCount" not in vstats:
                            continue
                        views = int(vstats["viewCount"])
                        dur_sec = _parse_iso_duration_sec(cdet.get("duration", ""))
                        title = snip.get("title", "")
                        tags = snip.get("tags") or []
                        eligible_videos.append({
                            "video_id": v["id"],
                            "channel_id": cid,
                            "published_at": pub_dt.isoformat(),
                            "post_date": pub_dt.strftime("%Y-%m-%d"),
                            "day_of_week": pub_dt.weekday(),
                            "duration_sec": dur_sec,
                            "is_short": 1 if (0 < dur_sec <= 62) else 0,
                            "title_len": len(title),
                            "has_question": 1 if "?" in title else 0,
                            "has_number": 1 if any(ch.isdigit() for ch in title) else 0,
                            "tag_count": len(tags),
                            "category": discovered.get(cid, "General"),
                            "views_as_measured_today": views,
                        })

                # Check 40+ videos and 12+ months AFTER excluding recent (<14d) videos
                if len(eligible_videos) < MIN_ELIGIBLE_VIDEOS:
                    continue
                eligible_videos.sort(key=lambda x: x["published_at"])
                oldest = datetime.fromisoformat(eligible_videos[0]["published_at"])
                newest = datetime.fromisoformat(eligible_videos[-1]["published_at"])
                span_days = (newest - oldest).days
                if span_days < MIN_SPAN_DAYS:
                    continue

                snip_ch = ch.get("snippet", {})
                creators[cid] = {
                    "channel_id": cid,
                    "title": snip_ch.get("title", ""),
                    "handle": snip_ch.get("customUrl") or "",
                    "country": snip_ch.get("country") or "",
                    "category": discovered.get(cid, "General"),
                    "current_subscribers": subs,
                    "follower_band": _follower_band(subs),
                    "eligible_video_count": len(eligible_videos),
                    "span_days": span_days,
                    "oldest_eligible_post": eligible_videos[0]["post_date"],
                    "newest_eligible_post": eligible_videos[-1]["post_date"],
                    "collected_at": datetime.now(timezone.utc).isoformat(),
                }
                videos_by_channel[cid] = eligible_videos
                saved_since_vid_flush += 1

                if saved_since_vid_flush >= 5:
                    state["processed_channels"] = sorted(processed)
                    state["quota"] = quota.to_dict()
                    _save_json(VIDEOS_PATH, videos_by_channel)
                    _save_json(CREATORS_PATH, creators)
                    _save_json(STATE_PATH, state)
                    saved_since_vid_flush = 0

            state["processed_channels"] = sorted(processed)
            state["quota"] = quota.to_dict()
            _save_json(VIDEOS_PATH, videos_by_channel)
            _save_json(CREATORS_PATH, creators)
            _save_json(STATE_PATH, state)
            saved_since_vid_flush = 0

        if len(completed_queries) >= len(DISCOVERY_QUERIES):
            break

    band_counts: Dict[str, int] = {}
    for cr in creators.values():
        b = cr["follower_band"]
        band_counts[b] = band_counts.get(b, 0) + 1

    total_videos = sum(len(v) for v in videos_by_channel.values())
    return {
        "qualifying_channels": len(creators),
        "total_eligible_videos": total_videos,
        "follower_bands": band_counts,
        "quota": quota.to_dict(),
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Collect real public YouTube creator & video dataset.")
    parser.add_argument("--limit", type=int, default=10, help="Target number of qualifying channels.")
    parser.add_argument("--max-search-calls", type=int, default=2, help="Max search.list calls in this run.")
    args = parser.parse_args()
    summary = collect_dataset(target_channels=args.limit, max_search_calls=args.max_search_calls)
    print(json.dumps(summary, indent=2))
