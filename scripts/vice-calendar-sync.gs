/**
 * VICE calendar -> website sync (Google Apps Script, runs on connect@brightclimb.com).
 *
 * Every 10 minutes it reads the "VICE Events" Google Calendar that VICE shared with this
 * account, builds the public event list and, only when something changed, commits
 * assets/events.json to github.com/brightclimbmail/vice-worcester. GitHub Pages then
 * republishes the site in about a minute.
 *
 * Setup (once):
 *  1. Services (+) > Google Calendar API > Add.
 *  2. Project Settings > Script properties > add GITHUB_TOKEN (a fine-grained GitHub token
 *     limited to the vice-worcester repo with Contents: Read and write).
 *  3. Select the function "setup" and click Run. Approve access. Done.
 *
 * Only title, night, start/end time and a short "DJ ..." / "Hosted by ..." line are
 * published. All-day entries, canceled and private events are skipped (an all-day entry
 * with "closed" in its title marks that date closed). Events starting before 5 AM count
 * as the previous night. If anything fails, the site keeps its last good data.
 */
const CFG = {
  calendarName: 'VICE Events',
  repo: 'brightclimbmail/vice-worcester',
  path: 'assets/events.json',
  branch: 'main',
  daysAhead: 60,
  rolloverHour: 5,
  tz: 'America/New_York',
  extraClosed: ['2026-12-25'], // holidays VICE is closed that aren't marked on the calendar
};

function setup() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sync').timeBased().everyMinutes(10).create();
  sync();
}

function sync() {
  const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!token) throw new Error('Add GITHUB_TOKEN in Project Settings > Script properties.');
  const cals = CalendarApp.getCalendarsByName(CFG.calendarName);
  if (!cals.length) throw new Error('Calendar "' + CFG.calendarName + '" not found on this account.');
  const now = new Date();
  const items = [];
  let pageToken;
  do {
    const res = Calendar.Events.list(cals[0].getId(), {
      singleEvents: true, orderBy: 'startTime', maxResults: 250, pageToken: pageToken,
      timeMin: new Date(now.getTime() - 12 * 3600e3).toISOString(),
      timeMax: new Date(now.getTime() + CFG.daysAhead * 864e5).toISOString(),
    });
    (res.items || []).forEach(e => items.push(e));
    pageToken = res.nextPageToken;
  } while (pageToken);

  const events = toPublic(items, now);
  const closed = closedDates(items, now);
  const body = { closed: closed, events: events };
  const sig = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify(body)));
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('LAST_SIG') === sig) return; // nothing changed

  const json = JSON.stringify(Object.assign({ updated: Utilities.formatDate(now, CFG.tz, "yyyy-MM-dd'T'HH:mmXXX") }, body), null, 1) + '\n';
  const api = 'https://api.github.com/repos/' + CFG.repo + '/contents/' + CFG.path;
  const headers = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  const cur = UrlFetchApp.fetch(api + '?ref=' + CFG.branch, { headers: headers, muteHttpExceptions: true });
  const sha = cur.getResponseCode() === 200 ? JSON.parse(cur.getContentText()).sha : undefined;
  const put = UrlFetchApp.fetch(api, {
    method: 'put', headers: headers, contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({
      message: 'Update events from VICE calendar', branch: CFG.branch, sha: sha,
      content: Utilities.base64Encode(json, Utilities.Charset.UTF_8),
      committer: { name: 'vice-calendar-bot', email: 'brightclimbmail@users.noreply.github.com' },
    }),
  });
  if (put.getResponseCode() >= 300) throw new Error('GitHub update failed: ' + put.getResponseCode() + ' ' + put.getContentText().slice(0, 300));
  props.setProperty('LAST_SIG', sig);
}

function ymd(d) { return Utilities.formatDate(d, CFG.tz, 'yyyy-MM-dd'); }
function nyParts(d) { return Utilities.formatDate(d, CFG.tz, 'yyyy-MM-dd HH mm').split(' '); }

function cleanTitle(t) {
  return String(t || '').trim().replace(/\s*-\s+/g, ' · ').replace(/\s{2,}/g, ' ').replace(/^[\s·]+|[\s·]+$/g, '');
}
function cleanDetail(d) {
  d = String(d || '').replace(/<[^>]+>/g, ' ').trim().split(/\r?\n/)[0].trim();
  const m = d.match(/^(dj|host)\s*-\s*(.+)$/i);
  if (m) d = (m[1].toLowerCase() === 'dj' ? 'DJ ' : 'Hosted by ') + m[2].trim();
  return d.slice(0, 80);
}

function toPublic(items, now) {
  const out = [];
  items.forEach(e => {
    if (e.status === 'cancelled' || e.visibility === 'private' || e.visibility === 'confidential') return;
    if (!e.start || !e.start.dateTime) return; // all-day
    const s = new Date(e.start.dateTime), f = new Date((e.end && e.end.dateTime) || e.start.dateTime);
    if (f < now) return;
    const title = cleanTitle(e.summary);
    if (!title) return;
    const night = ymd(new Date(s.getTime() - CFG.rolloverHour * 3600e3));
    const hrs = t => { // hours after midnight at the start of that night, NY time (handles DST)
      const p = nyParts(t), dayDiff = Math.round((Date.UTC(+p[0].slice(0, 4), +p[0].slice(5, 7) - 1, +p[0].slice(8, 10)) -
        Date.UTC(+night.slice(0, 4), +night.slice(5, 7) - 1, +night.slice(8, 10))) / 864e5);
      return Math.round((dayDiff * 24 + (+p[1]) + (+p[2]) / 60) * 100) / 100;
    };
    const item = { date: night, title: title, start: hrs(s), end: hrs(f) };
    const det = cleanDetail(e.description);
    if (det && title.toLowerCase().indexOf(det.toLowerCase()) < 0) item.detail = det;
    out.push(item);
  });
  out.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.start - b.start);
  return out;
}

function closedDates(items, now) {
  const today = ymd(now), set = {};
  CFG.extraClosed.forEach(d => set[d] = 1);
  items.forEach(e => {
    if (e.start && e.start.date && e.status !== 'cancelled' && /closed/i.test(e.summary || '')) set[e.start.date] = 1;
  });
  return Object.keys(set).filter(d => d >= today).sort();
}
