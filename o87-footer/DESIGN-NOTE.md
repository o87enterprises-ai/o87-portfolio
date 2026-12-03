# o87 Official Footer — Standing Design Note

**Rule: every page of every site o87 builds ends with the official o87 footer.**
This applies from now on, to new sites and to edits of existing ones. Do not wait
to be asked, and do not skip it because a page is "just a subpage".

## Where it goes
- Last visible element on **every** page/route — home, subpages, legal pages, 404, modals-as-pages.
- Put it in the shared layout/template so no page can miss it (not pasted per page).
- Sits above nothing: no ads, trackers, chat widgets or cookie banners below it.

## What it must say (exact — do not reword or restyle)
| Piece | Content | Link |
|---|---|---|
| Left | "Property of" + official o87 logo (the logo is the name — don't repeat it as text) | https://github.com/o87enterprises-ai |
| Right | "Sponsored by" + official Truegle logo (same: no repeated name) | https://truegle.info |
| Below | "Booking info: o87-portfolio.pages.dev · 541-623-0460" | https://o87-portfolio.pages.dev · `tel:+15416230460` |

Logos are the transparent cut-outs (`o87-logo-transparent.png`, `truegle-logo-transparent.png`).
Never stretch, recolor, add effects, or put them back on a gray box
(see `BRAND_GUIDELINES.md` → Logo Don'ts).

## Source of truth
- Drop-in snippet (self-contained, logos embedded): `o87-footer/o87-footer.html`
  in https://github.com/o87enterprises-ai/o87-portfolio (paste before `</body>`).
- React/other frameworks: port the markup + CSS as one shared component; serve the
  logo as a same-origin file. Reference port: `TruegleSearch/apps/frontend/src/components/Footer.jsx`.
- Theming: override the `--o87-*` CSS variables on `.o87-footer`
  (use a light variant on light sites so the booking links keep contrast).

## Allowed variations (only these)
- **Truegle's own properties** omit the "Sponsored by Truegle" half (it would link to itself).
- Anything else — a client who objects, a different layout — ask the owner first.

## Checks before calling it done
1. Visible on every route, at 375px and desktop widths, no horizontal scroll.
2. Both logo links and the `tel:` link work; links open safely (`rel="noopener"`).
3. No new third-party requests (privacy/no-tracking policy); CSP allows the logo (`img-src 'self' data:`).
4. Footer is the final element — nothing renders below it.

## Open
- Generated prospect pitch pages in `optimo-dash` (`apps/web/lib/leads/site.ts`, `templates.ts`)
  do **not** include it yet — owner has not decided. Client sites for hire
  (addiebear, bo wimbley, nwsiding) are not in these repos; apply this note in whichever repo holds them.
