# Queues, jobs and protection: what is used where

Most requests end at eCourts or a court's website, which are slow, go down, and limit how often one
server may ask. Everything here exists to ask them less and to keep the app answering when they fail.
Paths are under `backend/src/`.

## In place

| Concept                           | Where                                                                      | Why there                                                                                                             |
| --------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Job queue (Postgres)              | `modules/case-status/queue/jobs.ts`                                        | eCourts case searches wait their turn, oldest first; `FOR UPDATE SKIP LOCKED` keeps two servers off one job           |
| Token bucket, pause               | `modules/case-status/queue/budget.ts`                                      | 3 searches a minute for all servers together; 20 minutes of silence when eCourts refuses                              |
| One job per case                  | unique index on active jobs                                                | visitors searching the same case share one search, across servers                                                     |
| Dead-job recovery                 | `queue/jobs.ts` (`isStuck`), `modules/case-status/clean-up.ts`             | a search whose server died is closed, not handed to the next visitor                                                  |
| Scheduled jobs                    | `.github/workflows/warm-up.yml`, `backend/vercel.json`                     | lists are read before visitors ask; old searches are cleared out in the same run                                      |
| Worker pool, one retry, deadline  | `shared/resilience/job-batch.ts`, used by `modules/cause-lists/warm-up.ts` | 4 benches at a time; failed ones again after 40 s; ends inside the 300 s function limit                               |
| Background work                   | `modules/cause-lists/refresh.ts` (`waitUntil`)                             | the visitor gets the saved list at once and it is re-read behind them                                                 |
| Per-court pace (token bucket)     | `modules/case-status/court-pace.ts`                                        | about 30 visits a minute to each court's own case search, for all servers together; beyond it, eCourts or a countdown |
| CAPTCHA on demand                 | `modules/case-status/court-first.ts`                                       | a court CAPTCHA is fetched only when a search needs it, not when the form opens; saved answers need none              |
| Single flight                     | `shared/resilience/single-flight.ts`: list reads, court-site case searches | the same read is not started twice on one server                                                                      |
| Circuit breaker                   | `shared/resilience/circuit-breaker.ts`: every court site, eCourts' lists   | after 5 failures in a row a site is left alone for 30 s, so visitors get the saved copy or other source at once       |
| Visitor limits                    | `shared/http/limit-visitor.ts` on searches, CAPTCHAs, lists and PDFs       | one script cannot get our address blocked for everyone                                                                |
| Cache: CDN, then Postgres, memory | `shared/http/cache-control.ts`, `freshness.ts`, `cache-policy.ts`, tables  | most visits never reach a court; an old copy is shown, marked, when the source fails                                  |
| Timeouts, retry of safe requests  | `modules/court-sites/upstream/`, `ecourts.client.ts`                       | a glitch is retried once; a posted form is never sent twice                                                           |
| Fallback source                   | `refresh.ts`, `cause-list-pdf.ts`, `court-first.ts`                        | eCourts and the court's own site stand in for each other                                                              |

The breaker, single flight and visitor limits are kept in each server's memory: no database trip per
request, and good enough while there are few servers. The eCourts budget and the per-court pace must
be exact, so they are in Postgres.

## Left out on purpose

| Concept                          | Add it when                                                                                                  |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Redis, BullMQ, SQS               | the Postgres queue is the bottleneck. Today the limit is eCourts' 3 searches a minute, which no queue raises |
| A separate worker server         | jobs must run with no visitor present (hearing alerts by SMS or e-mail, say)                                 |
| Read replicas, sharding, Kafka   | the database is measurably busy; it holds a few MB                                                           |
| Visitor limits shared by servers | abuse spreads over many servers: Vercel's firewall first, then a table                                       |
