# court-sites — show a court's own page inside the app

Court websites refuse to be framed (X-Frame-Options / frame-ancestors) and many block their
CSS / JS from other origins. So the whole page — document and assets — is served from this
API under one path per court website:

    /api/courts/:id/site/https/bombayhighcourt.gov.in/bhc/displayboard

| File                     | Does                                                                                                     |
| ------------------------ | -------------------------------------------------------------------------------------------------------- |
| `court-sites.routes.ts`  | the route, plus the middleware that sends stray requests back into the mirror                            |
| `court-sites.service.ts` | one request: check the site is allowed → fetch → rewrite → respond                                       |
| `mirror-path.ts`         | real URL ⇄ mirror path, and "is this one of the court's sites?"                                          |
| `allowed-sites.ts`       | which sites a court's pages may come from (its display board / roster hosts)                             |
| `cache-policy.ts`        | which answers Vercel's CDN may cache (stylesheets, scripts, images, fonts — never pages or data)         |
| `upstream/`              | fetching from the court: plain `fetch`, then a repaired TLS connection, then headless Chrome (see below) |
| `rewrite/`               | making the page work under the mirror: URL rewriting, the in-page script, PDFs, hiding menus and bots    |

Only the court's own sites are served — never an arbitrary URL.

## Only the board or roster

`rewrite/trims.ts` lists, by site, what is left out of a framed page: the site's name, menus, side
columns, footer, chat bots. It is CSS added to the page, so a site that changes its layout shows
its banner again but never loses its content. Notes and disclaimers about the board are kept.
Kerala's roster is a pop-up on its home page, so `rewrite/kerala-roster.ts` builds a page for it.

## Court sites with broken TLS

Several court sites set up HTTPS in ways browsers tolerate but Node refuses: they leave out their
intermediate certificate, or lack secure renegotiation. `upstream/tls-repair/` handles both the way
a browser does: it downloads the missing certificate from the address inside the site's own
certificate, and allows legacy renegotiation. Certificates are still fully checked against Node's
trusted roots. Headless Chrome is the last resort and only exists when running locally, not on Vercel.
