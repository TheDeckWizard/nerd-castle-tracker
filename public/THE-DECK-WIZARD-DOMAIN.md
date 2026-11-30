# the-deck-wizard.com (item 42) — notes only

Do **not** change DNS or auto-renew until Josh types the registrar login himself.

## Intended setup
- Serve the public Deck Wizard / Nerd Castle page, the deck builder, recommendations, and (if public) card analytics on **https://the-deck-wizard.com**.
- Prefer a GitHub Pages custom domain on the existing TheDeckWizard / nerd-castle-tracker publish path.
- Keep the current tracker at https://thedeckwizard.github.io/nerd-castle-tracker/ and link the domain to and from it.
- Do not open T620 WAN ports, port-forward, or DMZ.

## GitHub Pages (prepared, not applied)
When Josh is ready, in the `TheDeckWizard/nerd-castle-tracker` repo (or a new public-site repo if we split it):

1. Add a `CNAME` file containing exactly:
   ```
   the-deck-wizard.com
   ```
2. In the repo Pages settings, set the custom domain to `the-deck-wizard.com` and enable DNS enforcement / HTTPS.
3. At the registrar, Josh adds:
   - `CNAME` `www` → `thedeckwizard.github.io`
   - Apex (`@`): either an ALIAS/ANAME to `thedeckwizard.github.io`, or the GitHub Pages A records published by GitHub at that time (confirm live values on docs.github.com/pages before entering them).

Do not commit the CNAME tonight; the domain does not yet serve this page, and no desktop shortcut should be created for it until it does.

## Registrar
Looked up during the 2026-11-29 8:19 PM ET window only if a registration confirmation was already in Drive or mail. Record the registrar name here when found; Josh types any login on the registrar site, never in chat. Do not change auto-renew.
