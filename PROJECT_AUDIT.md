# FitSaarthi — Project Audit (Phase 1: Discovery)

Date: 2027-01-02 · Branch: `audit/phase-1-discovery` · Commit audited: `cff9168` ("add defualt plan and add import option")

Scope: code reading only. Nothing was run against the live site or production data. Every "implemented" item below was checked in code; anything that also needs a live check is marked **(verify in Phase 2)**.

---

## 1. Architecture

| Layer | What is used |
|---|---|
| Frontend | React + Vite, Tailwind, React Router, Axios (`client/`). Deployed on Vercel (`vercel.json`), site `fitsaarthi.brainstacks.in` |
| Backend | Node + Express 4 (`server/`), deployed on Render (`VITE_API_URL` points to an onrender.com host) |
| Database | MongoDB via Mongoose 7 (no migration tool; schemas in `server/models`) |
| Auth | JWT (HS256, `JWT_SECRET`, default 30 day expiry) sent as `Authorization: Bearer`; stored in browser `localStorage` |
| Email | MSG91 email API (templates per event) + Nodemailer/SMTP for some mails (`server/services/emailService.js`) |
| Uploads | `multer` memory storage, 5 MB, 1 file, only for member import (xlsx/csv parsed with `xlsx`) |
| Tests | `node --test` in `server/test` (8 files). No frontend tests. CI: `.github/workflows/ci.yml` runs `npm run check` (server tests + client lint + client build) |

**API layout:** every route is mounted twice, under `/api/*` and `/api/v1/*` (`server/app.js`). Public endpoints: `/health`, `/api/auth/{register,login,forgot-password,reset-password}`, `/api/enrollment` (GET/POST, signed token), `/api/public/shared-plans/:shareToken`. Everything else uses `auth` + `ownerOnly`.

**Roles:** only `owner` exists in practice. `authorize()` supports more roles but no staff/trainer role is wired.

**Tenant (gym-wise) isolation:** each owner `User` has one `gymId`. `auth` middleware sets `req.gymId = user.gymId._id` from the DB (not from a client header), and controllers add `gymId: req.gymId` to queries. The client also sends a gym id header, but the server does not trust it. I checked every query in `server/controllers`: all read/update/delete paths are scoped by `gymId` (by-id lookups use `findOne({ _id, gymId })` first). This is the strongest part of the codebase.

**Modules (server controllers → client pages):** auth/profile/settings, members (CRUD, bulk update/delete, bulk message, status sync, enrollment invite/approve/reject, Excel/CSV import with preview → review → commit), memberships (plans), payments (add/edit/delete, search, analytics, CSV export, receipt), dashboard/reports (many aggregates), enquiries (CRM), leads (API only; `/leads` page redirects to enquiries), workout and diet plans (with system default templates, clone, duplicate), plan share links (public, hashed token, expiry, revoke), invoices and mandates (stubs, see below), activity log.

---

## 2. Feature status

### Implemented (verified in code)
- Owner registration with gym + 30-day trial dates, login by email or phone, profile update, change password, forgot/reset password by 6-digit OTP (hashed, 10 min TTL, 5 attempts, timing-safe compare).
- Password hashing with bcrypt (cost 12); password field `select: false`; tokens revoked after password change (`changedPasswordAfter`).
- Member CRUD with gym scoping, member codes, membership assignment, status sync (active/expired).
- Public member enrollment link (JWT, 7 days, purpose-checked) → pending list → approve/reject.
- Member import from Excel/CSV: header mapping, review, duplicate phone detection within file and against existing members.
- Payments with search, analytics, CSV export (quotes escaped).
- Enquiries with idempotency key on create.
- Workout/diet plans with default templates; public plan share with random 32-byte token stored as SHA-256 hash, expiry, revoke, `no-store` and `noindex` headers.
- Basic security headers, CORS allow-list, request id, JSON body limit 2 MB, in-memory rate limits on auth endpoints and public plan share.

### MSG91 email automation (`server/services/emailAutomationService.js`)
| Email | In code? | Trigger |
|---|---|---|
| New enquiry | Yes | `createEnquiry` queues `ENQUIRY` |
| Manual enquiry follow-up | Yes, but one per enquiry only (see bug B3) | `POST /enquiries/:id/send-email`, sent immediately |
| New member welcome | Yes | on membership assignment when member had no earlier membership |
| Expiry 7 days / 3 days / expiry day | Yes | scheduler every 6 h (`setInterval` in the API process) |
| Fee payment confirmation | Yes | `addPayment` and on assign-membership with payment (`PAYMENT_RECEIPT`) |
| Renewal confirmation | Yes | on membership assignment when an earlier membership existed |

- **Duplicate prevention:** yes, unique `dedupeKey` on `EmailLog` (e.g. `EXPIRY_3_DAYS:<member>:<periodKey>`).
- **Delivery log:** yes, `EmailLog` with status `pending/sent/failed/unknown/cancelled`, attempts, provider response, last error.
- **Retry:** yes, `failed` logs retried by the 6-hourly job, max 3 attempts. Timeouts become `unknown` and are never retried (deliberate, avoids double send).
- Each template is switched on only when its `MSG91_TEMPLATE_*` env var is set; a missing template throws and the event is logged as an error. **Which templates are set in production is unknown (verify in Phase 2 with mocks, no real sends).**

### Partially implemented
- **Trial:** trial dates are stored and returned, but nothing on the server or client blocks a gym after `trialEndsAt`. No billing/subscription flow.
- **Invoices:** list/create/WhatsApp share link exist; `GET /invoices/:id/pdf` always returns 501 "PDF generation is not configured yet".
- **Mandates (auto-pay):** only stores a record and active/paused status; no payment gateway behind it.
- **Leads:** full API exists, but the `/leads` page redirects to Enquiries and `LeadManagement.jsx` is not routed, so two overlapping CRM models exist.
- **Roles:** only owner; no staff/trainer accounts.
- **Expiry scheduler:** works only while the Render process is awake; on a sleeping/free instance reminders are delayed or skipped until the next wake.

### Missing (relative to the Phase 4 roadmap)
Revenue dashboard with targets, retention/churn analytics, daily owner action list, insights, subscription billing for FitSaarthi itself, staff roles, audit trail UI for emails (EmailLog exists but no screen), frontend tests.

---

## 3. Bugs found in code (to confirm live in Phase 2)

| # | Severity | Bug | Where |
|---|---|---|---|
| B1 | High | **Adding a member can fail after any member is deleted.** Member code is `prefix + (count + 1)`. After a delete the count drops, the new code equals an existing one, the unique index `{gymId, memberCode}` rejects it and the API returns 500 "Server error". Also racy for two adds at once. Same helper is used by enrollment approval. | `memberController.buildMemberCode` |
| B2 | High | **Search breaks on special characters.** User text goes straight into Mongo `$regex` without escaping. Searching a phone like `+91...` or a name with `(` gives a 500; a crafted pattern can also slow the DB (ReDoS). | member list/search, payments search, enquiries, leads |
| B3 | Medium | **Enquiry follow-up email can be sent only once, ever.** dedupeKey is `ENQUIRY_FOLLOWUP:<enquiryId>`, so a second follow-up returns 409, and if the first send failed the owner cannot retry from the button either. | `enquiryController.sendEnquiryEmail` |
| B4 | Medium | **Emails can get stuck in `pending`.** Status is set to pending, attempts++ and saved before sending; if the process restarts mid-send, retry only picks `failed`, so the email is never sent and never marked failed. Queued sends run in `setImmediate` after the response, so a restart right after a request loses them. | `emailAutomationService.deliverEmailLog / retryFailedEmailLogs` |
| B5 | Medium | **Expiry reminder query and check disagree.** The job selects by `expiryDate` but skips members without `membershipAssignment.endDate`, so members whose expiry was set directly (e.g. imported) never get reminders. Day window is UTC-midnight based while the display uses IST; reminders may be one day off if expiry dates are stored as IST midnight. | `runExpiryReminderJob` |
| B6 | Low | `updateProfile` does not validate email format, so an owner can save an invalid email (and lose email login). | `authController.updateProfile` |
| B7 | Low | If a user's gym document is missing, `auth` middleware crashes on `user.gymId._id` (500 instead of 401). | `middleware/auth.js` |
| B8 | Low | Deleting a member keeps their payments (revenue stays, but payments point to a missing member and show blank names). Decide if this is intended. | `deleteMember` |
| B9 | Low | Many controllers are not wrapped in `asyncHandler` and return a plain `{ message: 'Server error' }`, so error format differs across the API. | members, payments, dashboard, plans |

---

## 4. Security concerns

| Area | Finding | Risk |
|---|---|---|
| Tenant isolation | All controller queries scoped by server-side `gymId`. **No cross-gym leak found in code.** Old unscoped services (`memberService`, `paymentService`, `dashboardService`) are dead code (nothing imports them) but would leak across gyms if someone reuses them. | Low now; delete the dead files |
| Injection | Regex injection / ReDoS via search (B2). No `...req.body` mass assignment found; payloads are whitelisted. Auth inputs are coerced to strings, so `{ "$ne": ... }` login tricks don't work. | Medium |
| XSS | No `dangerouslySetInnerHTML` in the client. But the JWT sits in `localStorage` for 30 days, so any future XSS (or a bad npm package) can steal sessions. No Content-Security-Policy header. | Medium |
| Secrets | `.env` files are git-ignored; `.env.example` files contain only placeholders. No passwords, API keys or demo logins found in the current files. **Git history was not checked** (shallow clone). The enrollment links reuse `JWT_SECRET`; a separate secret is safer. | Low |
| Password handling | bcrypt 12, min 8 chars with letter+number, OTP reset done well, generic "if account exists" message. Login error messages don't reveal which part was wrong. | Good |
| Rate limiting | In-memory only (resets on restart, not shared across instances), no cleanup of old keys (slow memory growth), `trust proxy` not set so behind Render every user may share the proxy IP. Public enrollment POST has no rate limit (spam). | Medium |
| Uploads | 5 MB limit, memory storage, parsed with `xlsx@0.18.5`, which has known advisories (prototype pollution CVE-2023-30533, ReDoS CVE-2024-22363). The npm package is no longer updated; fixed versions come from SheetJS's own CDN. | Medium |
| Repo hygiene | **Root `node_modules/` is committed (about 9,600 files)** even though `.gitignore` lists it. Also stray `Payments.jsx.bak` and `Payments.jsx.tmp`, unused `routes/AppRoutes.jsx` and `LeadManagement.jsx`. | Low (but bloats repo, hides supply-chain changes) |

---

## 5. Technical debt
1. Root `node_modules` tracked in git; remove from the index.
2. Dead unscoped services and duplicate route file (`AppRoutes.jsx`).
3. Two error styles (AppError + asyncHandler vs try/catch with `Server error`).
4. Routes mounted twice (`/api` and `/api/v1`) with no plan to retire one.
5. Scheduler inside the web process; should be a separate cron job or worker with a lock.
6. Member code generation should use an atomic counter per gym.
7. Leads vs Enquiries overlap; pick one model.
8. No DB migrations/seeding process beyond `seed:default-plans`; index changes rely on Mongoose `autoIndex`.
9. No frontend tests; server tests cover validators, tenant scope helper, import, plan share, email dedupe.

## 6. Tests and tooling
- `npm test` in `server/` runs 8 test files. In this audit 3 passed and 5 could not load because `server/node_modules` is not installed here (e.g. "Cannot find module 'mongoose'"). I did not install packages without your go-ahead; in Phase 2 I'll install from the lock files and run the full suite.
- CI runs on every PR and on push to `main`.

## 7. Suggested next steps (Phase 2 plan)
1. Install deps from lock files and run server tests + client lint/build.
2. Test the live app with a safe test gym: add/delete member then add again (B1), search `+91` (B2), enquiry follow-up twice (B3), reminders via mocked MSG91 only.
3. Check which `MSG91_TEMPLATE_*` values are configured (names only, never values).
4. Write `TEST_REPORT.md`, then fix confirmed bugs with regression tests on this branch.
