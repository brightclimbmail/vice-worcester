"""Build assets/events.json from VICE's Google Calendar.

Runs in GitHub Actions (see .github/workflows/events.yml). It reads the calendar with a
Google service account that VICE shares the calendar with (read-only), so the calendar
stays private and no calendar link is stored in this public repo.

Secrets (GitHub repo -> Settings -> Secrets and variables -> Actions):
  GCAL_SERVICE_ACCOUNT_JSON  the service account key file contents
  GCAL_CALENDAR_ID           the VICE Events calendar ID

Only title, night, start/end time and a short performer line are published. All-day
entries, canceled events and events marked private are skipped. If anything fails, the
existing events.json is left untouched so the site keeps its last good data.

Local test without Google: python scripts/build_events.py --from-json events-api.json
"""
import json, os, re, sys, datetime as dt
from zoneinfo import ZoneInfo

NY = ZoneInfo("America/New_York")
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "events.json")
DAYS_AHEAD = 60
CLOSED_FILE = os.path.join(os.path.dirname(__file__), "closed-dates.json")
NIGHT_ROLLOVER_HOUR = 5  # events starting before 5 AM belong to the previous night


def clean_title(t):
    t = re.sub(r"\s*-\s+", " · ", (t or "").strip())
    return re.sub(r"\s{2,}", " ", t).strip(" ·")


def clean_detail(d):
    d = re.sub(r"<[^>]+>", " ", d or "")
    d = d.strip().splitlines()[0].strip() if d.strip() else ""
    m = re.match(r"(?i)^(dj|host)\s*-\s*(.+)$", d)
    if m:
        d = ("DJ " if m.group(1).lower() == "dj" else "Hosted by ") + m.group(2).strip()
    return d[:80]


def closed_dates(events, now=None):
    """Dates VICE is closed: scripts/closed-dates.json plus any all-day calendar entry with "closed" in its title."""
    today = (now or dt.datetime.now(NY)).date().isoformat()
    out = set()
    try:
        out |= set(json.load(open(CLOSED_FILE)))
    except FileNotFoundError:
        pass
    for e in events:
        st = e.get("start", {})
        if "date" in st and e.get("status") != "cancelled" and "closed" in (e.get("summary") or "").lower():
            out.add(st["date"])
    return sorted(d for d in out if d >= today)


def to_public(events, now=None):
    now = now or dt.datetime.now(NY)
    out = []
    for e in events:
        if e.get("status") == "cancelled" or e.get("visibility") in ("private", "confidential"):
            continue
        st, en = e.get("start", {}), e.get("end", {})
        if "dateTime" not in st:  # all-day entries (holidays, notes) are skipped
            continue
        s = dt.datetime.fromisoformat(st["dateTime"]).astimezone(NY)
        f = dt.datetime.fromisoformat(en.get("dateTime", st["dateTime"])).astimezone(NY)
        if f < now:
            continue
        night = (s - dt.timedelta(hours=NIGHT_ROLLOVER_HOUR)).date()
        base = dt.datetime.combine(night, dt.time(0), NY)
        hours = lambda t: round((t - base).total_seconds() / 3600, 2)
        title = clean_title(e.get("summary"))
        if not title:
            continue
        item = {"date": night.isoformat(), "title": title, "start": hours(s), "end": hours(f)}
        det = clean_detail(e.get("description"))
        if det and det.lower() not in title.lower():
            item["detail"] = det
        out.append(item)
    out.sort(key=lambda x: (x["date"], x["start"]))
    return out


def fetch_google():
    from google.oauth2 import service_account
    from google.auth.transport.requests import AuthorizedSession

    info = json.loads(os.environ["GCAL_SERVICE_ACCOUNT_JSON"])
    creds = service_account.Credentials.from_service_account_info(
        info, scopes=["https://www.googleapis.com/auth/calendar.readonly"])
    sess = AuthorizedSession(creds)
    cal = os.environ["GCAL_CALENDAR_ID"]
    now = dt.datetime.now(dt.timezone.utc)
    params = {"singleEvents": "true", "orderBy": "startTime", "maxResults": 250,
              "timeMin": (now - dt.timedelta(hours=12)).isoformat(),
              "timeMax": (now + dt.timedelta(days=DAYS_AHEAD)).isoformat()}
    items, token = [], None
    while True:
        if token:
            params["pageToken"] = token
        r = sess.get(f"https://www.googleapis.com/calendar/v3/calendars/{cal}/events", params=params, timeout=30)
        r.raise_for_status()
        j = r.json()
        items += j.get("items", [])
        token = j.get("nextPageToken")
        if not token:
            return items


def main():
    try:
        if len(sys.argv) == 3 and sys.argv[1] == "--from-json":
            raw = json.load(open(sys.argv[2]))
            raw = raw.get("events", raw.get("items", raw))
        else:
            raw = fetch_google()
        events = to_public(raw)
        closed = closed_dates(raw)
    except Exception as exc:  # keep last good data
        print(f"Calendar read failed, keeping the current events.json: {exc}", file=sys.stderr)
        return 0
    data = {"updated": dt.datetime.now(NY).isoformat(timespec="minutes"), "closed": closed, "events": events}
    old = None
    if os.path.exists(OUT):
        try:
            o = json.load(open(OUT))
            old = (o.get("events"), o.get("closed"))
        except Exception:
            pass
    if old == (events, closed):
        print("No calendar changes.")
        return 0
    with open(OUT, "w") as fh:
        json.dump(data, fh, indent=1, ensure_ascii=False)
        fh.write("\n")
    print(f"Wrote {len(events)} events.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
