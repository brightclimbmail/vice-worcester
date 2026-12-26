/**
 * VICE website forms -> email (Google Apps Script web app, runs on connect@brightclimb.com).
 *
 * Receives the three site forms (performer pitch, private event, VICE list),
 * emails pitches and event requests to NOTIFY_TO with Reply-To set to the visitor,
 * and logs every entry (including VICE list signups, which are not emailed) to the
 * "VICE form submissions" sheet.
 *
 * Script properties (Project Settings > Script Properties):
 *   NOTIFY_TO  where messages go. Use connect@brightclimb.com while testing;
 *              switch to info@viceworcester.com at go-live (comma-separate for both).
 *   SHEET_ID   set automatically on first run (the backup log sheet).
 *
 * Deploy: Deploy > New deployment > Web app, Execute as: Me, Who has access: Anyone.
 * Paste the /exec URL into FORM_ENDPOINT in index.html.
 */
const FORMS = {
  performer: { subject: 'Booking pitch', fields: ['name', 'email', 'type', 'link'] },
  party:     { subject: 'Private event request', fields: ['name', 'email', 'date', 'guests', 'kind'] },
  list:      { subject: 'New VICE list signup', fields: ['email'], noEmail: true } // signups only go to the sheet: one-line emails get flagged as spam
};
const LABELS = { name: 'Name', email: 'Email', type: 'What they do', link: 'Link', date: 'Date', guests: 'Guests', kind: 'Type of event' };

function doPost(e) {
  const p = (e && e.parameter) || {};
  const form = FORMS[p.form];
  if (!form) return out_({ ok: false, error: 'unknown form' });
  if (p.website) return out_({ ok: true });                 // honeypot: bots fill it, people never see it
  const email = String(p.email || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return out_({ ok: false, error: 'bad email' });

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    // simple flood guard: at most 30 messages an hour
    const cache = CacheService.getScriptCache();
    const n = Number(cache.get('count') || 0);
    if (n >= 30) return out_({ ok: false, error: 'busy' });
    cache.put('count', String(n + 1), 3600);

    const vals = form.fields.map(f => String(p[f] || '').slice(0, 500).trim());
    const body = form.fields.map((f, i) => `${LABELS[f]}: ${vals[i] || '-'}`).join('\n') +
      '\n\nSent from the form on viceworcester.com. Reply to this email to answer them.';
    const to = PropertiesService.getScriptProperties().getProperty('NOTIFY_TO') || Session.getEffectiveUser().getEmail();
    if (!form.noEmail) MailApp.sendEmail({ to, replyTo: email, subject: `VICE website: ${form.subject}`, body, name: 'VICE website' });
    log_(p.form, vals);
  } finally {
    lock.releaseLock();
  }
  return out_({ ok: true });
}

function doGet() { return out_({ ok: true, service: 'vice-forms' }); }

function log_(form, vals) {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('SHEET_ID'), ss;
  try { ss = id && SpreadsheetApp.openById(id); } catch (err) { ss = null; }
  if (!ss) {
    ss = SpreadsheetApp.create('VICE form submissions');
    props.setProperty('SHEET_ID', ss.getId());
  }
  let sh = ss.getSheetByName(form);
  if (!sh) {
    sh = ss.insertSheet(form);
    sh.appendRow(['Received'].concat(FORMS[form].fields.map(f => LABELS[f])));
  }
  sh.appendRow([new Date()].concat(vals));
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/** Run once from the editor to authorize and send yourself a test message. */
function test() {
  const r = doPost({ parameter: { form: 'performer', name: 'Test act', email: 'test@example.org', type: 'DJ', link: '' } });
  Logger.log(r.getContent());
}
