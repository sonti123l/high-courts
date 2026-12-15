# case-status — a case's status by case number, from eCourts

A search goes to eCourts' "Case Status: case number" page (hcservices.ecourts.gov.in): open a
visit, read its CAPTCHA with our OCR, search, then read the page of each matching case in the
same visit. The case page is kept as eCourts shows it: its sections, labels and columns
(`parse/`).

## eCourts' limit, and how many people that serves

eCourts refuses searches ("errorDataLimit") once one server has made about 25–30 in a few
minutes, and lets it back about 45 minutes later. It does not publish the limit. Every
visitor's search goes out from our server, so **all visitors share that one allowance**. More
servers or more money do not raise it. Fewer searches to eCourts do:

| Piece                         | File                     | Does                                                                                                                       |
| ----------------------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Stored answers                | `case-cache.ts`          | a case searched in the last hour is served from Postgres to everyone: no eCourts search                                    |
| One search per case           | `queue/jobs.ts`          | visitors searching the same case at once share one search (unique index on active jobs)                                    |
| Pace                          | `queue/budget.ts`        | searches go out at a steady pace (token bucket in Postgres, shared by all instances)                                       |
| Pause                         | `queue/budget.ts`        | when eCourts refuses anyway, nothing goes out for 20 minutes                                                               |
| Line                          | `queue/jobs.ts`          | searches beyond the pace wait their turn, oldest first; the visitor sees their place                                       |
| No one waiting = not searched | `queue/jobs.ts`          | a search nobody has asked about for 20 s (tab closed, Cancel) is skipped                                                   |
| Full line                     | `case-status.service.ts` | beyond 200 waiting, a new search is turned away with the time to come back                                                 |
| Per-visitor limit             | `case-status.service.ts` | 3 searches waiting at once and 30 an hour per visitor (hashed IP), so one person or bot cannot use up everyone's allowance |
| Old answer over an error      | `answers.ts`             | while eCourts refuses or fails, a case found before is shown, marked with its date                                         |

A search whose server died is closed when the next visitor asks for that case, or by the clean-up that
runs with the scheduled warm-up (`clean-up.ts`), which also deletes answers older than 60 days.

There is no separate worker process. The visitors' own requests move the line
(`queue/runner.ts`): each request (a new search, or "how is my search doing?" every 2 s)
claims the next search in line if the budget allows, runs it and stores the answer. One SQL
statement (`claimNext`) takes the token and the job together, so instances never overspend the
budget or run a job twice.

**What this means for capacity.** At the default pace (3 a minute, 180 an hour), the line holds
at most 200 searches, about an hour (`MAX_WAITING`, case-status.service.ts). A visitor who arrives
when it is full is told when to come back, rather than kept waiting for hours; a search for a case
already in line still joins it. Those waiting check every 2 s near the front and up to every 10 s
further back (`pollSeconds`, queue/budget.ts), so a long line costs the database little. In a
test with 10,000 searches arriving at once, 200 joined the line and 9,796 were told to come back. In practice many look up the same cases (a
lawyer's cause list, a client checking again), and those are served from storage at once. The
pace is the number to tune: raise it while `refusedLastHour` stays 0, lower it if eCourts
refuses. Serving many more _different_ cases per hour needs eCourts' own access for partners,
not more servers.

## Court sites with a CAPTCHA

Benches whose court has a reader for its own case search are searched there first
(`court-first.ts`). Where that search has a CAPTCHA, the visitor types it: we never read or solve it.
Each CAPTCHA is one visit to the court's site, so they are spent only when needed:

| Piece             | File             | Does                                                                                                                                                                                                              |
| ----------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CAPTCHA on demand | `court-first.ts` | Search is tried without a code first: a saved answer from the last hour is served with no CAPTCHA; otherwise the answer is the CAPTCHA (`status: "captcha"`) and the form shows it. Opening the tab loads nothing |
| Per-court pace    | `court-pace.ts`  | about 30 visits a minute to any one court site (burst of 10), shared by all instances: a token bucket per court in `ecourts_budget`                                                                               |
| Busy → eCourts    | `court-first.ts` | when a court's pace is used up, a bench also on eCourts joins the eCourts line instead (as when the site is down)                                                                                                 |
| Busy, site only   | `court-pace.ts`  | the Supreme Court (no eCourts) answers 429 with a wait of a few to 20 s, spread so refused visitors do not all come back at once; the page counts down and retries by itself                                      |

Load test against a stand-in court, 1,000 people searching different cases at once: the court got
10 CAPTCHA requests and 10 searches; the other 990 went to the eCourts line (which takes 200 and
tells the rest when to come back). The same 1,000 asking again within the hour: the 10 found were
served from storage with no court request. On a site-only court, retrying for 2 minutes: 69
searches went through (29 CAPTCHAs a minute), never more than 10 at once at the court; the others
were told to wait, about 70 small requests a second in all. Refused visitors are not served in
arrival order: whoever retries when a turn is free gets it.

## Order PDFs

eCourts serves an order's PDF only inside the visit that opened the case, and ends idle
visits. The link the API gives (`/order-pdf?case=…&filename=…`) names the case, not the
visit, so it is the same for everyone and the CDN keeps the PDF for 30 days. When the stored
visit has ended, the case is searched again through the line, then the PDF fetched.

## Watching it

`GET /api/case-status/queue` (with `Authorization: Bearer <ADMIN_API_KEY>`) shows the budget, the line, and the last hour's searches
(done, refused by eCourts, failed). Each search also logs `case-status <key>: <outcome> in <ms>`.

## Tuning

All in code, with the reasons next to them: `queue/budget.ts` (pace, burst, pause),
`case-cache.ts` (how long answers are reused), `case-status.service.ts` (per-visitor limits),
`queue/jobs.ts` (how long a search waits for someone to ask about it).
