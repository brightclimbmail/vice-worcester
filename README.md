# VICE Worcester website concept (Bright Climb)

A one-page static site: plain HTML, CSS and JS, with no build step. Open `index.html` in a browser to view it.

## What's in it
- **Hero:** the VICE logo on an animated synthwave grid that matches the brand's Miami-neon look. There is a slot for a 10 to 15 second muted video loop.
- **Live open/closed pill and last-call countdown:** these run on Worcester time and use the hours from viceworcester.com.
- **Pick your vice:** a giant type list. On desktop, hovering shows a photo or clip that follows the cursor. On phones, tapping shows it.
- **This week:** the next 7 days, rolling forward automatically. Each event has a one-tap "+ Calendar" button that downloads an .ics file.
- **The scene:** a photo and video wall. Every slot is labeled with the shot it needs.
- **VICE Supply Co. merch:** a bag drawer, a choice of pickup at the bar or shipping, and secure checkout.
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

## Checkout (how merch payment works)
The site never handles card numbers. Each product or the bag sends the buyer to a **hosted checkout**:
- **Stripe Payment Links:** the simplest option. Make one link per product in the Stripe dashboard, then paste it into the product's `link` field. Stripe hosts the payment page.
- **Shopify Starter ($5/mo):** use this if VICE wants inventory, variants and print-on-demand. Embed Buy Buttons in the merch section. Checkout happens on Shopify.
- **Square Online checkout links:** use this if the bar already runs Square at the register, so that merch sales land in the same system.

## Hosting
- **The concept/demo** is fine on a public GitHub Pages repo. No secrets live in the code.
- **The live store should not run on GitHub Pages.** GitHub's terms say Pages isn't meant to run an online business or e-commerce site. Deploy the same repo to a host that allows commercial sites instead, such as Cloudflare Pages or Netlify, and connect viceworcester.com to it.
