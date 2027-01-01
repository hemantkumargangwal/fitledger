# FitSaarthi — Feature Roadmap (Phase 4)

Date: 2027-01-02 · Based on the code audit, live test and fixes so far. Effort: S = 1–2 days, M = 3–5 days, L = 1–2 weeks (one developer).

**Goal for the next 6–8 weeks:** a gym owner opens FitSaarthi every morning, sees who to call and how much money is pending, and trusts the numbers. Features are ordered by that goal, not by size.

---

## 0. Before any new feature (must-do, ~1 week)
| Item | Why | Effort |
|---|---|---|
| Deploy `fix/phase-3-bugs` after staging check | Live site still has refresh-404 and duplicate member IDs | S |
| One-time DB script: report duplicate member codes, renumber (with owner OK), create unique index `{gymId, memberCode}` | Prevents duplicate IDs at DB level | S |
| Server-side member search + paging (name, mobile, code) | Members page only loads 100; bigger gyms lose members | M |
| Replace `xlsx@0.18.5` (known advisories) with SheetJS ≥0.20.2 from their CDN, or `exceljs` | Import is a core feature and an attack surface | S |
| Remove committed `node_modules`, dead unscoped services, `.bak/.tmp` files | Repo hygiene, avoids future cross-gym leak | S |
| Landing page: remove or label unverified testimonials/stats, add real Privacy Policy and Terms | Legal trust; needed before paid plans | S |

## 1. Daily owner action list ("Aaj ka kaam") — highest value
One screen on login, built from data that already exists.

| Card | Source (already in DB) | Action buttons |
|---|---|---|
| Expiring in next 7 days | `Member.expiryDate`, status active | Call, WhatsApp, Record renewal |
| **Expired, not renewed** (0–30 days) | status expired, no newer membership | Call, WhatsApp, Mark "not coming" |
| Pending balance | `membershipAssignment.totalAmountPayable` − payments in that period | Record payment |
| Enquiries to follow up today | Enquiry status open/in-progress, no contact for N days | Call, Convert to member |
| Pending enrollments | `Enrollment` status pending | Approve / Reject |
| Birthdays / anniversaries today | `dateOfBirth`, anniversary field | WhatsApp wish |

- New API `GET /dashboard/action-list` (one aggregate per card, all `gymId`-scoped).
- "Done for today" tick per item, stored in a small `ActionLog`, so the list shrinks as staff work.
- Effort: **M**. Fixes TEST_REPORT T6.

## 2. Revenue dashboard owners can trust
| Feature | Detail | Effort |
|---|---|---|
| Collected vs due | This month: collected, still due, overdue; by plan and by payment mode | M |
| Monthly chart fixes | Always show every month incl. ₹0, month names with year, 3/6/12 months | S |
| Renewal revenue forecast | Sum of memberships expiring in next 30 days × renewal rate | S |
| Expenses module | Dashboard already shows Expenses/Profit cards but there is no way to add expenses; add simple expense entry (rent, salary, electricity) so Profit is real | M |
| Daily cash closing | Today's cash/UPI/card totals for front-desk handover | S |

## 3. Retention
| Feature | Detail | Effort |
|---|---|---|
| Renewal rate & churn | % of memberships that renewed within 15 days of expiry, by month and by plan | M |
| Member lifetime | Average months stayed, lifetime value per member | S |
| At-risk list | Expired not renewed, and (once attendance exists) no visit in 10+ days | S (after attendance) |
| Win-back campaign | Select expired members → send WhatsApp/email template via existing MSG91 bulk message, with opt-out | M |
| Attendance / check-in | Dashboard has a "Visits" card but no check-in exists. Start with staff tapping "Checked in" on the member row or a QR at the desk | L |

## 4. Insights (after 1–3 are live and have data)
- Best-selling plans and which plans renew best.
- Peak joining months and enquiry-to-member conversion by source.
- Simple weekly summary email/WhatsApp to the owner (uses existing scheduler + EmailLog).
- Effort: **M**. Keep to rule-based numbers first; no AI needed for v1.

## 5. Excel import (exists) — improvements
The preview → review → commit flow already exists. Improve it:
| Item | Effort |
|---|---|
| Downloadable sample template (Hindi/English headers) | S |
| Import membership plan, start/end date and amount paid, so expiry reminders and dues work for imported members (today imported members may miss reminders, audit B5) | M |
| Assign member codes to imported members using the new counter | S |
| Import summary report download (created / skipped / errors) | S |
| Payment history import | M |

## 6. Later (platform)
- Staff logins with roles (front desk: add member/payment only; owner: reports).
- FitSaarthi's own subscription billing and trial enforcement (trial end is stored but not enforced).
- Move scheduler to a separate cron/worker; Redis-backed rate limit; httpOnly cookie session instead of localStorage JWT.
- GST invoice PDF (endpoint returns 501 today).

---

## Suggested order
| Week | Work |
|---|---|
| 1 | Section 0 (deploy fixes, DB script, search paging, xlsx, legal pages) |
| 2–3 | Daily action list + collected vs due |
| 4 | Chart fixes, expenses, cash closing |
| 5–6 | Renewal rate/churn, win-back, import improvements |
| 7+ | Attendance, insights, staff roles |

**Success checks:** owner opens the app daily; overdue renewals called within 2 days; pending dues shown match the cash register; renewal rate visible per month.
