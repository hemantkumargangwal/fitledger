# FitSaarthi — Test Report (Phase 2: Live QA)

Date: 2027-01-01 (IST evening) · Site: fitsaarthi.brainstacks.in · Account: demo owner account (login typed by the owner)
Branch: `audit/phase-1-discovery`

**Rules followed:** only test records were created (3 members named "QA Test One/Two/Three", mobile 900000000x, no email) and all 3 were deleted again. No existing member, payment or enquiry was changed. No email was triggered (test members had no email; no enquiry follow-up was sent). No payment was recorded.

**Not tested live (by design):** enquiry emails, expiry reminders, payment receipts, MSG91 delivery (would send real mail), Excel import commit, enrollment link, plan share, GST billing. Server tests were not run because installing packages needs your OK.

---

## Confirmed live bugs

| # | Severity | What I did | What happened | Expected | Cause in code |
|---|---|---|---|---|---|
| T1 | **Critical** | Opened `/login`, `/members` or `/dashboard` directly, and pressed Back after that | Vercel "404: NOT_FOUND" page. After it, the only way back in is the landing page, and its Sign In link showed the login form again, so the owner has to sign in again | Page opens normally | `vercel.json` has no SPA rewrite to `index.html`. Every browser refresh, bookmark or shared link inside the app breaks |
| T2 | **High** | Added QA Test One (code alp3) and QA Test Two (alp4), deleted One, added QA Test Three | QA Test Three also got code **alp4**. Two members shared one member ID | Unique member ID | `buildMemberCode` uses `count + 1` (audit B1). The unique index `{gymId, memberCode}` is evidently not active in the production DB, so instead of an error you get duplicates |
| T3 | **High** | Payments page, searched `+91` | Console error, table shows "No payments yet" (looks like all data is gone). Searching `silver` works | Matching payments, or "no results" | Unescaped `$regex` (audit B2). The client also hides the error as an empty state |
| T4 | **High** | Members list on 1 Jan 2027 | Two members whose membership expired on 19 Dec 2026 still show **Active** | Expired | Status only changes when `sync-status` is called; nothing calls it automatically. Dashboard counts them as "lost", list says Active, so the two screens disagree |
| T5 | Medium | Members page, searched `7724` (part of a member's mobile) | "No members found" | The member with that mobile | Members search is client-side, **name only**, and only over the first 100 members loaded. Gym staff usually search by phone; gyms with 100+ members can't find older members |
| T6 | Medium | Reports, "Expiring within 30 days" | "No members expiring soon", while 2 memberships already expired 13 days ago | A list of overdue renewals too | Report only looks forward; already-expired, not-renewed members are invisible to the owner |
| T7 | Medium | Payments list | One ₹1,200 payment (25 Oct 2026) shows member "—" | Member name, or a clear "deleted member" label | Deleting a member keeps payments (audit B8) |
| T8 | Low | Members table | Name and member code are joined with no space, e.g. "QA Test Onealp3" | "QA Test One · alp3" or separate column | UI formatting |
| T9 | Low | Members and Payments tables | Some rows show one name ("hemant") in one place and another ("hemantnew") elsewhere; action buttons read "Update hemant" on a row shown as "hemantnew" | Same name everywhere | Display field mismatch (name vs code concatenation) |
| T10 | Low | Every app page | Browser tab title stays "Dashboard \| FitSaarthi" on Members, Payments, Reports | Page-specific title | `Seo` title not set per page |
| T11 | Low | Reports, 6-month revenue chart | Only 5 bars, labelled "07 … 11" with no month name/year; Dec and Jan missing; subtitle "Last 6months" | 6 labelled months incl. zero months | Zero-revenue months dropped; label formatting |
| T12 | Low | Add member with mobile `344242424` (existing data) | Accepted (9 digits) | 10-digit Indian mobile check | No mobile validation on member form |
| T13 | Low | First login attempt | Page briefly showed "Login failed", then the owner was signed in | Clear message like "Server is waking up, please retry" | Likely Render cold start; generic error text (needs a repeat test to confirm) |

## Other observations (not bugs, but worth fixing)
- **Landing page trust issues:** testimonials from "Sarah Johnson, Mike Chen, Emily Rodriguez", "1,200+ gyms, 50K+ members, 4.9/5" and a "$24,580" revenue mock. If these are not real, they can mislead buyers and break consumer-protection rules in India. Privacy, Terms, About, Contact links all point to `#` (no real pages), which is needed for a SaaS handling member data.
- Payment action buttons are icons with no text labels (screen readers and new staff can't tell them apart).
- Date filters show the browser's `mm/dd/yyyy` format; Indian users expect `dd/mm/yyyy`.
- Dashboard shows "Visits" but there is no attendance/check-in module in the app or the API, so Visits is always 0.
- Payments "Revenue (this month) ₹0" is correct for 1 Jan, but there is no "collected vs due" view for pending balances.

## Verified working
- Login (email), dashboard load, sidebar navigation (when clicking, not refreshing).
- Add member, delete member with confirmation dialog, list refresh.
- Payments list, payment search with normal text, Reports page load and filters.
- Gym data isolation: only this gym's records appeared (server-side check from Phase 1 agrees).

## Recommended fix order for Phase 3
1. T1 SPA rewrite in `vercel.json` (one-line config fix, biggest user impact).
2. T2 atomic member code counter + make sure the unique index exists (clean up current duplicates first, with your OK).
3. T3 escape search input everywhere; show an error state instead of "No payments yet".
4. T4 run status sync daily (scheduler) and compute status from expiry date when listing.
5. T5 server-side member search by name **and phone**, with paging.
6. T6 add "Expired, not renewed" list to Reports/Dashboard.
7. Remaining low items, then enquiry follow-up resend (audit B3) and stuck `pending` emails (audit B4) with mocked MSG91 tests.
