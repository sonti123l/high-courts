# court-sites — show a court's own page inside the app

Court websites refuse to be framed (X-Frame-Options / frame-ancestors) and many block their
CSS / JS from other origins. So the whole page — document and assets — is served from this
API under one path per court website:

    /api/courts/:id/site/https/bombayhighcourt.gov.in/bhc/displayboard

| File                     | Does                                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------- |
| `court-sites.routes.ts`  | the route, plus the middleware that sends stray requests back into the mirror                     |
| `court-sites.service.ts` | one request: check the site is allowed → fetch → rewrite → respond                                |
| `mirror-path.ts`         | real URL ⇄ mirror path, and "is this one of the court's sites?"                                   |
| `allowed-sites.ts`       | which sites a court's pages may come from (its display board / roster hosts)                      |
| `upstream/`              | fetching from the court: plain `fetch`, or a headless Chrome for sites Node can't reach (bad TLS) |
| `rewrite/`               | making the page work under the mirror: URL rewriting, the in-page script, PDFs                    |

Only the court's own sites are served — never an arbitrary URL.
