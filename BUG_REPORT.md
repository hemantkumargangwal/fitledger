# FitSaarthi — Bug Report (Phase 3: Fixes)

Date: 2027-01-02 · Branch: `fix/phase-3-bugs` (built on `audit/phase-1-discovery`) · **Not pushed, not deployed.**

Checks run after the fixes: server tests **34 / 34 pass** (`node --test test/*.test.js`, 6 new regression tests in `server/test/phase3Regression.test.js`), client `eslint` clean, client `vite build` succeeds. Packages were installed only from the existing lock files (`npm ci`).

## Fixed

| ID | Bug | Fix | Files |
|---|---|---|---|
| T1 (critical) | Refreshing or opening any app URL (e.g. `/members`) shows Vercel 404 and the owner has to log in again | Added SPA rewrite `/(.*) → /index.html` (static files such as assets, robots.txt and sitemap.xml are still served first by Vercel) | `vercel.json` |
| T2 / B1 (high) | New member got a code already used by another member after any delete (`count + 1`) | Atomic per-gym counter `Gym.memberCodeCounter` incremented with `$inc`. On first use it is seeded from the highest existing code number for that gym, so old codes are never reused | `server/controllers/memberController.js`, `server/models/Gym.js`, `server/utils/memberCode.js` |
| T3 / B2 (high) | Search text like `+91` or `(` caused a server error (and could slow the DB); Payments page then showed "No payments yet" | All `$regex` searches now use `escapeRegex()` (literal match, max 100 chars, array params safe). Payments page now shows an error toast instead of silently pretending there is no data | `server/utils/search.js`, member/payment/enquiry/lead controllers, `client/src/pages/Payments.jsx` |
| T4 (high) | Members past their expiry date still showed "Active" | New `syncMemberStatuses()`: runs before the member list loads and for all gyms in the 6-hourly scheduler (after reminders). A membership stays active through its expiry date (IST) and becomes expired the next day, so the "expires today" reminder still works. The manual sync endpoint uses the same rule | `server/services/memberStatusService.js`, `memberController.js`, `emailAutomationService.js` |
| T5 (medium) | Members search matched names only | Search box now matches name, email and mobile (digits only, `+91` prefix tolerated) | `client/src/pages/Members.jsx` |
| B3 (medium) | Enquiry follow-up email could be sent only once ever, even if the first one failed | Follow-up duplicate key is now per enquiry per minute: blocks double clicks, allows later follow-ups and retries | `server/controllers/enquiryController.js` |
| B4 (medium) | Emails left "pending" after a restart were never sent or retried | Retry job now also picks logs stuck in `pending` for 15+ minutes (still max 3 attempts) | `server/services/emailAutomationService.js` |

## Not fixed yet (need your decision or a larger change)

| ID | Item | Why not now |
|---|---|---|
| Data | Existing duplicate member codes in production (e.g. two members may share a code) and the unique index `{gymId, memberCode}` that seems not to exist in the live DB | Fixing needs a one-time DB change on production data. I can write a safe script (report duplicates, renumber only with your OK, then create the index) |
| T5 (part) | Members page still loads only the first 100 members, so search can't find member 101+ | Needs server-side paged search; planned for the roadmap |
| T6 | No "expired, not renewed" list on Reports | Feature work, goes into `FEATURE_ROADMAP.md` (daily owner action list) |
| T7 / B8 | Payments of deleted members show "—" | Product choice: soft-delete members, or show "Deleted member" |
| T8–T13, B5–B7, B9 | Low-priority UI, validation and error-format items | Listed in `TEST_REPORT.md` / `PROJECT_AUDIT.md`; can be done in a cleanup pass |
| Security | `xlsx@0.18.5` advisories, JWT in localStorage, in-memory rate limits, committed `node_modules` | Each changes dependencies or behaviour; I'll propose them separately |

## Test limits
- The regression tests cover the helper logic (regex escaping, code numbering, status dates, retry filter, follow-up key, Vercel rewrite). The database calls themselves (`$inc` counter, `updateMany`) were not run against MongoDB, because no test DB is available here. They should be checked on a staging DB, or on the live demo gym after deploy, by repeating the Phase 2 steps (add two members, delete the first, add again → codes must differ; refresh `/members` → no 404).
- Nothing was deployed, so the live site still has all Phase 2 bugs until you deploy this branch.
