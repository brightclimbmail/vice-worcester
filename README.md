# VICE Worcester website concept (Bright Climb)

A one-page static site: plain HTML, CSS and JS, with no build step. Open `index.html` in a browser to view it.

## What's in it
- **Hero:** the VICE logo on an animated synthwave grid that matches the brand's Miami-neon look. There is a slot for a 10 to 15 second muted video loop.
- **Live open/closed pill and last-call countdown:** these run on Worcester time and use the hours from viceworcester.com.
- **Pick your vice:** a giant type list. On desktop, hovering shows a photo or clip that follows the cursor. On phones, tapping shows it.
- **This week:** the next 7 days, rolling forward automatically. Each event has a one-tap "+ Calendar" button that downloads an .ics file.
- **The scene:** a photo and video wall. Every slot is labeled with the shot it needs.
- **VICE Supply Co. merch:** featured products that link to VICE's Fourthwall shop.
- **Perform at VICE:** a talent application form. **Private events:** an inquiry form.
- **Hours, address, directions, Instagram and email.** Also a sign-up for the text/email list.
- **Phone action bar:** Directions, Tonight and Merch, pinned to the bottom of the screen.

All copy, events, products and prices are placeholders until the owner confirms them. The `CONFIG` block at the top of the script holds the hours, the weekly lineup, the vices and the products.

## Media shot list (owner supplies)
| Slot | Format | Shot |
|---|---|---|
| VIDEO 01 | 16:9 and 9:16, 10–15 s, no audio | Hero loop: crowd, pours, neon |
| VIDEO 02 | 9:16, 15 s | Doors open to a packed floor |
| VIDEO 03 | 4:5 | Bartender pour in slow motion |
| VIDEO 04–05 | 4:5 | Band mid-song; dance floor after midnight |
| PHOTO 01 | 16:9 | Full room from the door, lights on |
| PHOTO 02 / 05 | 4:5 | Signature cocktail close-ups |
| PHOTO 03 / 06 | 4:5 | Performer on stage; first-timer at the open mic |
| PHOTO 04 | Panorama | Exterior on Pleasant St at night, sign lit |
| PHOTO 07 | 4:5 | Group toast in a reserved section |
| Product photos | 4:5, plain wall | Each merch item, front and back |

One busy night with a recent phone covers all of it. Shoot 4K at 30 fps, keep the lens clean and use the bar's own lighting.

## Merch
VICE already sells merch through **Fourthwall**, which handles printing, checkout and shipping. The site features a few products and links to that shop, so there's no separate cart or payment setup to maintain. To set it up, paste the shop URL into `SHOP_URL` at the top of the script, and optionally paste each product's page URL into its `link` field.

## Hosting
- **The concept/demo** is fine on a public GitHub Pages repo. No secrets live in the code.
- **The live store should not run on GitHub Pages.** GitHub's terms say Pages isn't meant to run an online business or e-commerce site. Deploy the same repo to a host that allows commercial sites instead, such as Cloudflare Pages or Netlify, and connect viceworcester.com to it.

## Preview and go-live
- Preview: https://vice.brightclimb.com (CNAME file = `vice.brightclimb.com`, a CNAME record `vice` -> `brightclimbmail.github.io` in brightclimb.com DNS at Hostinger). Every page has `<meta name="robots" content="noindex">` while it's a preview.
- Go-live: set CNAME to the client's domain, remove the noindex lines, point the client's DNS at GitHub Pages, then delete the `vice` record at Hostinger.

## Live event calendar
- The "This week" section reads `assets/events.json`. If that file is missing or broken, the page falls back to the regular hours (closed Mon; Sun and Tue to Thu 5 to 12; Fri and Sat 5 to 2).
- Main sync: a Google Apps Script on connect@brightclimb.com (`scripts/vice-calendar-sync.gs`). Every 10 minutes it reads the "VICE Events" calendar VICE shared with that account and, only when something changed, commits `assets/events.json` through the GitHub API. Pages republishes in about a minute. Setup is in the comment at the top of the script; the only secret is a fine-grained GitHub token (this repo only, Contents read/write) kept in the script's properties.
- It publishes only the event title, night, start and end time, and a short "DJ ..." or "Hosted by ..." line. All-day entries, canceled events and private events are skipped. An all-day entry with "closed" in its title marks that date closed; extra closed holidays go in `extraClosed` in the script (and `scripts/closed-dates.json` for the backup). Events that start before 5 AM count as the previous night. On any error the site keeps the last good file.
- Backup: `scripts/build_events.py` with `.github/workflows/events.yml` (run by hand from the Actions tab; needs `GCAL_SERVICE_ACCOUNT_JSON` and `GCAL_CALENDAR_ID` secrets). GitHub's own scheduled runs can be hours late, which is why the timer lives in Apps Script.

## Go-live checklist (wait for domain access)
1. Find where viceworcester.com is registered (Squarespace Domains or elsewhere) and write down every current DNS record first, especially MX, SPF, DKIM and DMARC for info@viceworcester.com. Don't change those.
2. Change `CNAME` to `viceworcester.com` and remove the `noindex` meta line from index.html and gallery.html. Commit.
3. At the registrar: replace the apex A records with GitHub Pages' four A records (185.199.108.153, .109.153, .110.153, .111.153), add the AAAA records if offered, and point `www` with a CNAME to `brightclimbmail.github.io`. Remove Squarespace's own A and CNAME website records only.
4. In GitHub Pages settings, confirm the custom domain, wait for the certificate, then turn on Enforce HTTPS.
5. Test: the site, www redirect, HTTPS, the calendar, Directions, merch links, gallery and both forms. Send a test email to info@viceworcester.com.
6. Delete the `vice` record at Hostinger, and point VICE's Google Business Profile at the new site.
7. Rollback: restore the saved Squarespace records (step 1) and set `CNAME` back to `vice.brightclimb.com`. Squarespace stays live until its plan is canceled, so keep it until the new site has run a week.
