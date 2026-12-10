# High Court Cause List & Case Status — System Report

**Measured on:** 9 December 2026, 12:10–12:40 IST, against production
(backend `backend-theta-five-57.vercel.app`, Vercel Mumbai region `bom1`; database Railway Postgres).
**Code version:** `main` after PR #22 (commit `73718b5`).

---

## 1. Summary

|                                                           | Courts                                             | Benches |
| --------------------------------------------------------- | -------------------------------------------------- | ------- |
| High Courts in the app                                    | **25**                                             | 48      |
| **Cause lists** from eCourts (court's own site as backup) | **22**                                             | 40      |
| **Cause lists** from the court's own website only         | **2** (Delhi, Madhya Pradesh)                      | 4       |
| Cause lists not available                                 | **1** (Punjab & Haryana: blocks cloud servers)     | 0       |
| **Case status** court's own site first, then eCourts      | **14**                                             | 19      |
| — of these, the visitor types the court's CAPTCHA         | 10                                                 | 14      |
| — of these, no CAPTCHA                                    | 4                                                  | 5       |
| **Case status** from eCourts only                         | 8 courts + the other benches of Bombay and Gauhati | 21      |
| **Case status** from the court's own website only         | 2 (Delhi, Madhya Pradesh)                          | 4       |

**Headline numbers (production, 9 Dec 2026):**

- A court's cause list the first time anyone opens a date: **1.7–7.6 s** for most courts, but **12–32 s** for Bombay, Karnataka, Gujarat and Madras.
- The same list a second time: **~0.8–1.3 s** (database copy) or **~0.1 s** (Vercel's edge copy).
- A cause-list PDF the first time: **0.4–12 s** (one outlier: Rajasthan Jaipur 24 s). The second time: **~0.1–0.2 s**.
- Case status from a court site with no CAPTCHA: **2–3 s** the first time, **~0.6 s** the second.
- **Failing today:** cause-list PDFs for Allahabad, Gujarat, Himachal and Rajasthan Jodhpur. eCourts lists them but will not serve them, and these benches have no court-site reader yet.

---

## 2. Where each court's data comes from

### 2.1 Cause lists

The rule is **eCourts first, the High Court's own site second**:

1. The bench's lists are read from eCourts (`hcservices.ecourts.gov.in`, date query).
2. If eCourts fails for the whole bench, and the bench has a court-site reader ("backup"), the lists are read from the court's website instead. They are marked _"from the court's website"_.
3. If eCourts lists a cause list but refuses its PDF ("CauseList is not available"), the PDF route sends the visitor to the court's own copy. Today this covers:
   - Kerala, matched exactly by judges and list type;
   - Madurai, Guwahati and Srinagar, the court's whole-day list of the same kind;
   - Rajasthan Jodhpur, from its quick-cause-list page.

| Court                      | Benches                                                               | Source                                                   | Court-site backup              |
| -------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------ |
| Andhra Pradesh             | Principal                                                             | eCourts                                                  | aphc.gov.in                    |
| Telangana                  | Principal                                                             | eCourts                                                  | —                              |
| Madras                     | Principal, Madurai                                                    | eCourts                                                  | mhc.tn.gov.in (both)           |
| Karnataka                  | Bengaluru, Dharwad, Kalaburagi                                        | eCourts                                                  | yes (all three)                |
| Allahabad                  | Principal                                                             | eCourts                                                  | **none**                       |
| Kerala                     | Principal                                                             | eCourts                                                  | hckinfo.keralacourts.in        |
| Bombay                     | Appellate, Original, Aurangabad, Nagpur, Goa, Special Court, Kolhapur | eCourts                                                  | Appellate and Original only    |
| Calcutta                   | Original, Appellate, Jalpaiguri, Port Blair                           | eCourts                                                  | —                              |
| Chhattisgarh               | Principal                                                             | eCourts                                                  | highcourt.cg.gov.in            |
| Gauhati                    | Guwahati, Kohima, Aizawl, Itanagar                                    | eCourts                                                  | Guwahati only                  |
| Gujarat                    | Principal                                                             | eCourts                                                  | **none**                       |
| Himachal Pradesh           | Principal                                                             | eCourts                                                  | **none**                       |
| Jammu & Kashmir and Ladakh | Jammu, Srinagar, Ladakh                                               | eCourts                                                  | jkhighcourt.nic.in (all three) |
| Jharkhand                  | Principal                                                             | eCourts                                                  | jharkhandhighcourt.nic.in      |
| Manipur                    | Principal                                                             | eCourts                                                  | hcmimphal.nic.in               |
| Meghalaya                  | Principal                                                             | eCourts                                                  | —                              |
| Orissa                     | Principal                                                             | eCourts                                                  | orissahighcourt.nic.in         |
| Patna                      | Principal                                                             | eCourts                                                  | **none**                       |
| Rajasthan                  | Jaipur, Jodhpur                                                       | eCourts                                                  | Jodhpur quick-cause-list page  |
| Sikkim                     | Principal                                                             | eCourts                                                  | hcs.gov.in                     |
| Tripura                    | Principal                                                             | eCourts                                                  | —                              |
| Uttarakhand                | Principal                                                             | eCourts                                                  | ehcr.uk.gov.in                 |
| **Delhi**                  | Delhi High Court                                                      | **court website only**                                   | —                              |
| **Madhya Pradesh**         | Jabalpur, Indore, Gwalior                                             | **court website only** (mphc.gov.in)                     | —                              |
| **Punjab & Haryana**       | —                                                                     | **not available** (site refuses cloud servers, HTTP 403) | —                              |

### 2.2 Case status

The rule is **the High Court's own site first, then eCourts**. eCourts is searched when:

- the court's site has **no such case** (eCourts may hold cases or details the court's site does not); or
- the court's site **does not answer**.

A wrong or expired CAPTCHA is not a "not found": the visitor is asked to type the new code.

| Court                 | Benches searched on the court's site | Court site                  | CAPTCHA                       |
| --------------------- | ------------------------------------ | --------------------------- | ----------------------------- |
| Andhra Pradesh        | Principal                            | digi-courts.aphc.ap.gov.in  | yes (maths, e.g. "71 plus 6") |
| Madras                | Principal, Madurai                   | hcmadras.tn.gov.in          | yes                           |
| Karnataka             | Bengaluru, Dharwad, Kalaburagi       | judiciary.karnataka.gov.in  | yes                           |
| Allahabad             | Principal                            | allahabadhighcourt.in       | yes                           |
| Kerala                | Principal                            | hckinfo.keralacourts.in     | yes                           |
| Chhattisgarh          | Principal                            | highcourt.cg.gov.in         | yes                           |
| Gujarat               | Principal                            | gujarathc-casestatus.nic.in | yes                           |
| Meghalaya             | Principal                            | meghalayahighcourt.nic.in   | yes (maths)                   |
| Patna                 | Principal                            | patnahighcourt.gov.in       | yes                           |
| Rajasthan             | Jaipur, Jodhpur                      | hcraj.nic.in                | yes                           |
| Bombay                | Appellate Side, Original Side        | bombayhighcourt.gov.in      | no                            |
| Gauhati               | Guwahati                             | ghcservices.assam.gov.in    | no                            |
| Himachal Pradesh      | Principal                            | highcourt.hp.gov.in         | no                            |
| Sikkim                | Principal                            | hcs.gov.in                  | no                            |
| Delhi, Madhya Pradesh | all                                  | court website only          | —                             |

**eCourts only:**

- Telangana;
- Calcutta (4 benches);
- Jammu & Kashmir and Ladakh (3);
- Jharkhand, Manipur, Orissa, Tripura, Uttarakhand;
- Bombay's Aurangabad, Nagpur, Goa, Special Court and Kolhapur benches;
- Gauhati's Kohima, Aizawl and Itanagar benches.

**CAPTCHAs:**

- **eCourts searches:** the backend reads eCourts' CAPTCHA itself (OCR, `case-status/captcha.ts`). This was built before the court-first work.
- **Court-site searches:** the visitor types the court's CAPTCHA. The app never reads it.

---

## 3. Cause lists — first and second fetch, every court

**Method.** Date **03-12-2026**, a past day no one had opened, so the first request had to go to the source. Each court was asked three times in a row:

- **1st:** the backend reads eCourts or the court site, then saves a copy in the database.
- **2nd:** a new address, so Vercel's edge is skipped; the backend answers from its **database copy**.
- **3rd:** the same address again; Vercel's **edge copy** answers (`x-vercel-cache: HIT`). The backend is not run.

Then each bench's first PDF was opened twice: 1st from the source, 2nd from the edge copy.

A court's time is for **all its benches together**: the slowest bench decides it.

| #   | Court                                        | Lists                          | 1st (source) | 2nd (database) | 3rd (edge) | First PDF: 1st → 2nd                         | Result                                              |
| --- | -------------------------------------------- | ------------------------------ | ------------ | -------------- | ---------- | -------------------------------------------- | --------------------------------------------------- |
| 1   | Andhra Pradesh                               | 53                             | 6.95 s       | 1.24 s         | 0.10 s     | 2.50 → 0.14 s                                | ✅                                                  |
| 2   | Telangana                                    | 56                             | 6.44 s       | 1.33 s         | 0.13 s     | 2.88 → 0.17 s                                | ✅                                                  |
| 3   | Madras (Principal / Madurai)                 | 3 / 30                         | **32.10 s**  | 0.96 s         | 0.08 s     | 3.33 → 2.16 s / 4.44 → 0.68 s                | ✅ slow first read                                  |
| 4   | Karnataka (Bengaluru / Dharwad / Kalaburagi) | 77 / 27 / 23                   | **21.84 s**  | 0.98 s         | 0.13 s     | 12.49 → 0.11 / 2.47 → 0.17 / 2.01 → 0.13 s   | ✅ slow first read                                  |
| 5   | Allahabad                                    | 103                            | 2.67 s       | 0.96 s         | 0.11 s     | **404** (3.20 → 1.96 s)                      | ❌ PDFs refused by eCourts                          |
| 6   | Kerala                                       | 45                             | 5.84 s       | 0.82 s         | 0.10 s     | 10.75 → 0.19 s (court's copy)                | ✅ via court site                                   |
| 7   | Bombay (7 benches)                           | 59 / 50 / 31 / 25 / 0 / 0 / 10 | **12.54 s**  | 1.08 s         | 0.11 s     | 2.1–8.2 s → 0.12–0.40 s                      | ✅                                                  |
| 8   | Calcutta (4 benches)                         | 28 / 3 / 57 / 2                | 2.90 s       | 1.00 s         | 0.08 s     | 0.7–3.9 s → 0.13–0.24 s                      | ✅                                                  |
| 9   | Chhattisgarh                                 | 50                             | 4.83 s       | 0.96 s         | 0.13 s     | 3.35 → 0.14 s                                | ✅                                                  |
| 10  | Gauhati (4 benches)                          | 37 / 5 / 2 / 2                 | 4.14 s       | 0.90 s         | 0.16 s     | 1.2–6.4 s → 0.12–0.20 s                      | ✅                                                  |
| 11  | Gujarat                                      | 69                             | **24.42 s**  | 1.03 s         | 0.09 s     | **404 after 30.12 s, again after 21.18 s**   | ❌ PDFs refused, slowly                             |
| 12  | Himachal Pradesh                             | 31                             | 1.91 s       | 0.90 s         | 0.37 s     | **404** (1.04 → 0.88 s)                      | ❌ PDFs refused by eCourts                          |
| 13  | J&K and Ladakh (3 benches)                   | 29 / 21 / 1                    | 3.04 s       | 0.98 s         | 0.09 s     | 1.9–5.3 s → 0.09–0.99 s                      | ✅                                                  |
| 14  | Jharkhand                                    | 33                             | 2.36 s       | 0.81 s         | 0.09 s     | 2.99 → 0.22 s                                | ✅                                                  |
| 15  | Manipur                                      | 7                              | 1.83 s       | 0.80 s         | 0.09 s     | 1.29 → 0.10 s                                | ✅                                                  |
| 16  | Meghalaya                                    | 10                             | 1.71 s       | 0.82 s         | 0.15 s     | 2.91 → 0.11 s                                | ✅                                                  |
| 17  | Orissa                                       | 14                             | 2.55 s       | 1.03 s         | 0.09 s     | 2.17 → 0.14 s                                | ✅                                                  |
| 18  | Patna                                        | 35                             | 2.99 s       | 0.81 s         | 0.09 s     | 2.55 → 0.10 s                                | ✅ (today's PDFs were refused earlier in the day)   |
| 19  | Rajasthan (Jaipur / Jodhpur)                 | 55 / 53                        | 6.21 s       | 1.12 s         | 0.10 s     | **23.89** → 0.21 s / **404** (2.04 → 1.00 s) | ⚠️ Jodhpur PDF refused                              |
| 20  | Sikkim                                       | 1                              | 1.68 s       | 0.77 s         | 0.09 s     | 3.30 → 0.17 s                                | ✅                                                  |
| 21  | Tripura                                      | 3                              | 2.39 s       | 0.79 s         | 0.13 s     | 1.13 → 0.11 s                                | ✅                                                  |
| 22  | Uttarakhand                                  | 15                             | 3.22 s       | 0.76 s         | 0.09 s     | 2.34 → 0.10 s                                | ✅                                                  |
| 23  | Delhi (court site)                           | 21                             | 2.71 s       | 0.96 s         | 0.11 s     | 2.09 → 1.29 s                                | ✅                                                  |
| 24  | Madhya Pradesh (court site)                  | 32 / 12 / 7                    | 7.57 s       | 1.03 s         | 0.20 s     | 1.70 → 0.11 s (web-page list, not PDF)       | ✅ (HTTP 429 if asked more than ~60 times a minute) |
| 25  | Punjab & Haryana                             | —                              | 0.39 s (404) | —              | —          | —                                            | ❌ not set up                                       |

**Today's lists (09-12-2026).** These were already read by the morning warm-up job (section 6.3), so every court answered from the database copy. Earlier today, eCourts refused today's PDFs on these benches:

- every PDF: Madurai, Allahabad, Kerala, Gujarat, Himachal, Patna;
- some PDFs: Guwahati, Srinagar, Rajasthan.

Madurai and Patna served yesterday's PDFs normally, so their lists for today were probably not uploaded yet. Kerala, Madurai, Guwahati and Srinagar now open the court's own copy instead.

**Observations:**

- **The 2nd read is ~1 s** whatever the court. Most of that is the database round trip: the backend is in Mumbai, the database is not in Asia, and each query takes ~230 ms.
- **The 3rd read is ~0.1 s.** Vercel's edge answers without running the backend.
- **A failed PDF is not cached**, so every visitor waits again. Gujarat makes each visitor wait 20–30 s for a 404.

---

## 4. Case status — first and second fetch

### 4.1 Case types (the "Case type" dropdown)

The 1st request is from the source (a new address, so the edge copy is skipped). The 2nd is the edge copy.

| Bench                       | Types     | Source today                  | 1st           | 2nd (edge)    |
| --------------------------- | --------- | ----------------------------- | ------------- | ------------- |
| Andhra Pradesh              | 80        | court site + CAPTCHA          | 1.04 s        | 0.09 s        |
| Telangana                   | 91        | eCourts                       | 2.41 s        | 0.11 s        |
| Madras Principal / Madurai  | 177 / 125 | court site + CAPTCHA          | 0.82 / 0.61 s | 0.36 / 0.14 s |
| Karnataka Bengaluru         | 70        | court site + CAPTCHA          | 0.93 s        | 0.09 s        |
| Allahabad                   | 156       | **eCourts (court site down)** | **16.30 s**   | 0.11 s        |
| Kerala                      | 373       | court site + CAPTCHA          | 0.60 s        | 0.35 s        |
| Bombay Appellate / Original | 123 / 237 | court site                    | 1.04 / 0.59 s | 0.11 / 0.59 s |
| Calcutta Original           | 134       | eCourts                       | 1.27 s        | 0.09 s        |
| Chhattisgarh                | 62        | court site + CAPTCHA          | 4.43 s        | 0.18 s        |
| Gauhati Guwahati            | 222       | **eCourts (court site down)** | **11.58 s**   | 0.16 s        |
| Gujarat                     | 65        | court site + CAPTCHA          | 1.28 s        | 0.11 s        |
| Himachal Pradesh            | 92        | court site                    | 1.01 s        | 0.17 s        |
| J&K Jammu                   | 237       | eCourts                       | 1.47 s        | 0.14 s        |
| Jharkhand                   | 64        | eCourts                       | 0.78 s        | 0.11 s        |
| Meghalaya                   | 228       | court site + CAPTCHA          | 1.03 s        | 0.09 s        |
| Patna                       | 45        | court site + CAPTCHA          | 1.73 s        | 0.40 s        |
| Rajasthan Jaipur / Jodhpur  | 120 / 118 | court site + CAPTCHA          | 2.66 / 3.08 s | 0.08 / 0.13 s |
| Sikkim                      | 39        | court site                    | 1.38 s        | 0.11 s        |
| Uttarakhand                 | 198       | eCourts                       | 1.06 s        | 0.09 s        |
| Delhi                       | 160       | court website                 | 0.52 s        | 0.08 s        |
| Madhya Pradesh Jabalpur     | 53        | court website                 | 1.65 s        | 0.09 s        |

When a court's site is down, the list falls back to eCourts' types. That fallback is kept only briefly (browser 60 s, edge 5 min), so the court's site is tried again soon.

### 4.2 Searches

| Court            | Case            | 1st search | From                                            | 2nd search | From                            |
| ---------------- | --------------- | ---------- | ----------------------------------------------- | ---------- | ------------------------------- |
| Bombay Appellate | WP 1000/2024    | 2.79 s     | court site (9 sections)                         | 0.55 s     | database copy                   |
| Sikkim           | WP(C) 10/2024   | 2.16 s     | court site (11 sections)                        | 0.59 s     | database copy                   |
| Himachal Pradesh | CWP 1000/2024   | 11.88 s    | **eCourts** (court site did not answer in time) | 1.68 s     | court site (answered this time) |
| Gauhati          | WP(C) 1000/2024 | 21.52 s    | **error 502**: court site timed out             | —          | —                               |

**CAPTCHA courts.** The court's picture is shown in about **1–3 s**. A search that reached each court with a deliberately wrong code came back "code did not match" in **1–4 s**. That was tested on Madras, Madurai, Kerala, Chhattisgarh, Gujarat, Meghalaya, Patna and both Rajasthan benches.

A real found case on these courts needs a typed code, so it can only be timed by a person using the app.

**eCourts searches.** These take **5–15 s** (the app's own estimate for CAPTCHA, search and case pages). They wait in a shared line when many people search at once (section 6.2). They were not timed for this report.

**Gauhati gap, found during this test.** A no-CAPTCHA court whose site is down should go to eCourts. That needs the court's own name for the case type, which each server instance keeps in memory. A fresh instance has no names while the court's site is down, so it returned an error instead of searching eCourts. **To be fixed:** the page should send the case type's name with every search.

---

## 5. Where data is kept: the caches

The app uses four layers. Each one answers before the next is asked:

```
Visitor's browser  →  Vercel edge (Mumbai)  →  Backend function (Vercel)  →  Database (Railway Postgres)  →  eCourts / court website
   max-age               s-maxage                 in-memory (per instance)      saved copies
```

### 5.1 Every kind of data, how long it is kept, when it is read again

| Data                                                         | Browser keeps                   | Vercel edge keeps                            | Backend memory                              | Database copy                                                  | When it is read again from the source                                                          |
| ------------------------------------------------------------ | ------------------------------- | -------------------------------------------- | ------------------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Courts, benches, search links                                | 60 s                            | 5 min (+ up to 1 day stale while refreshing) | bench rows 5 min; case-status address 5 min | permanent (seeded)                                             | only when an admin changes them; shows within 5 min                                            |
| **Cause list, today or a future date**                       | 60 s                            | 5 min (+5 min stale while refreshing)        | —                                           | **fresh 10 min**, then re-read on the next visit; kept forever | when a visitor asks after 10 min, or the warm-up job runs                                      |
| **Cause list, a past date**                                  | 5 min                           | 1 day (+1 day stale)                         | —                                           | **fresh 24 h**; kept forever                                   | on the first visit after 24 h                                                                  |
| Cause list with a failed or old bench                        | not kept                        | not kept                                     | —                                           | last good copy shown, marked "old"                             | on every request, until the source answers                                                     |
| **Cause-list PDF** (eCourts or court site)                   | 1 day                           | **7 days**                                   | —                                           | **not stored**                                                 | after 7 days, or when the edge drops it                                                        |
| PDF from the court's own copy (refused by eCourts)           | 10 min                          | 10 min                                       | court-site reader map 10 min                | not stored                                                     | every 10 min                                                                                   |
| Madhya Pradesh web-page list                                 | 10 min                          | 10 min                                       | —                                           | not stored                                                     | every 10 min                                                                                   |
| **Case types, court site**                                   | 5 min                           | 1 day (+1 day stale)                         | **1 h per instance**                        | —                                                              | after 1 h in memory; edge copy up to a day                                                     |
| Case types, court site down (eCourts used)                   | 60 s                            | 5 min                                        | —                                           | —                                                              | within 5 min                                                                                   |
| Case types, eCourts                                          | 5 min                           | 1 day (+1 day stale)                         | —                                           | —                                                              | edge copy up to a day                                                                          |
| **Case search answer: found**                                | never (no-store)                | never                                        | —                                           | **fresh 1 h**; kept **60 days**                                | after 1 h on a normal search; **Search again / Refresh re-asks if older than 5 min**           |
| Case search answer: not found                                | never                           | never                                        | —                                           | fresh **30 min**                                               | after 30 min                                                                                   |
| Court-site answers stored before 9 Dec (old reader)          | —                               | —                                            | —                                           | ignored once the `v2` change is deployed                       | the next search reads the court again                                                          |
| Case search when the source fails                            | —                               | —                                            | —                                           | a found copy up to 60 days old is shown, marked "old"          | on the next search                                                                             |
| eCourts order PDF                                            | 1 day                           | **30 days** (immutable)                      | —                                           | not stored                                                     | after 30 days                                                                                  |
| Court CAPTCHA visit (the court's session behind the picture) | —                               | —                                            | —                                           | **10 min, used once**                                          | a new picture for every search                                                                 |
| eCourts search line (jobs)                                   | —                               | —                                            | —                                           | finished jobs kept **24 h**                                    | a waiting search nobody polls for **20 s** is dropped; a running one is failed after **150 s** |
| Display boards (court pages shown in the app)                | 0 s (pages), 1 h (static files) | 10 s (pages), 1 day (static files)           | —                                           | —                                                              | every 10 s at most per region                                                                  |

### 5.2 How much data is stored

The production database could not be read for this report: direct reads were refused by the safety check. The sizes below are from the **local database**, which has the same tables, plus production's measured list counts.

| Table                                 | What one row is                         | Average row (measured) | Largest row | Growth                                            |
| ------------------------------------- | --------------------------------------- | ---------------------- | ----------- | ------------------------------------------------- |
| `cause_list_cache`                    | one bench's lists for one date          | **1.6 KB**             | 7.4 KB      | ~44 benches × each date opened; **never deleted** |
| `case_status_results`                 | one case's answer (found / not found)   | **3.0 KB**             | 9.3 KB      | one per case searched; **deleted after 60 days**  |
| `case_status_jobs`                    | one eCourts search in the line          | small                  | —           | **deleted 24 h after finishing**                  |
| `court_visits`                        | one CAPTCHA session                     | small                  | —           | **deleted after 10 min**                          |
| `ecourts_budget`, `court_site_routes` | one row each per limit / per court host | tiny                   | —           | fixed                                             |

**Estimates:**

- **Cause lists:** about 44 benches × 2 days a day (today + tomorrow, from the warm-up) × 1.6 KB ≈ **140 KB a day, ≈ 50 MB a year**. Rows are never deleted, so this keeps growing slowly.
- **Case answers:** 1,000 different cases searched a day × 3 KB ≈ 3 MB a day. Rows are deleted after 60 days, so this stays at about **180 MB**.
- **PDFs** are not stored in the database at all. Only Vercel's edge and browsers keep them.

---

## 6. How the API handles many users at once

### 6.1 Most requests never reach the backend

- Court data, cause lists, PDFs and case types are served by Vercel's edge. The same list asked by 1,000 lawyers within 5 minutes is read from eCourts **once**.
- Behind the edge, the database copy is shared by every server instance. A list read by one instance is served by all.
- Vercel starts more backend instances when traffic grows. Each holds at most **5** database connections and closes idle ones after **20 s**.

### 6.2 eCourts case searches go through a shared line

eCourts blocked the app after about 25–30 searches in a few minutes, for about 45 minutes. So:

| Limit                               | Value                                               |
| ----------------------------------- | --------------------------------------------------- |
| Burst after a quiet spell           | 4 searches                                          |
| Steady pace (all users together)    | **3 a minute, 180 an hour**                         |
| Pause after eCourts says "too many" | 20 min (found copies are still shown, marked "old") |
| One visitor at once                 | 3 searches                                          |
| One visitor per hour                | 30 searches                                         |
| Same case asked by many people      | searched once; everyone waiting gets that answer    |

The page shows each person their place in line and an estimated wait. The line is kept in the database, so every instance shares it.

### 6.3 Court websites are protected too

- **Court-site case searches** run straight away. No limit has been seen on those sites. Each visitor's CAPTCHA session is kept apart from everyone else's.
- **Madhya Pradesh** allows about **60 requests a minute**. Above that it answers HTTP 429, as seen during this test.
- **Warm-up job (Vercel Cron):**
  - **today's** lists at about **06:00 and 07:00 IST**;
  - **tomorrow's** lists at about **20:00 and 21:00 IST**.

  It reads 4 benches at a time, skips any bench saved in the last 3 hours, and starts no new bench after 200 s. It needs `CRON_SECRET` in the backend's production settings.
- **Display boards** are fetched from the court at most once every 10 s per region, however many screens show them.

---

## 7. What fails today, and what would fix it

| Problem                                                                                     | Effect                                                                            | Fix                                                                            |
| ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| eCourts refuses PDFs for **Allahabad, Gujarat, Himachal** every day                         | lists show, but PDFs do not open                                                  | write cause-list readers for their court sites (the same fallback as Kerala's) |
| Rajasthan **Jodhpur** PDFs refused, and its quick-cause-list page does not have them either | some PDFs do not open                                                             | read hcraj.nic.in's main cause-list page                                       |
| Failed PDFs are not cached                                                                  | Gujarat makes each visitor wait 20–30 s for an error                              | remember "not available" for ~10 min                                           |
| **Gauhati / Allahabad / Andhra Pradesh** sites sometimes time out from Vercel               | search goes to eCourts, or (no-CAPTCHA courts on a fresh instance) shows an error | send the case type's name with every search (section 4.2)                      |
| **Karnataka** site was down for a while on 8–9 Dec                                          | each visitor waited ~46 s before eCourts was used                                 | remember "site down" for a few minutes                                         |
| **Punjab & Haryana** refuses cloud servers                                                  | no cause list                                                                     | needs a different hosting route                                                |
| Database is far from the Mumbai backend                                                     | every database copy costs ~1 s                                                    | move the database to an Indian region                                          |
| `cause_list_cache` never deletes rows                                                       | slow growth (~50 MB a year)                                                       | delete copies older than e.g. 90 days                                          |
