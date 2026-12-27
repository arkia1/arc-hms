# Build plan: Clinic Management System

Turns the proposal and the implementation plan into one continuous build. Task IDs (`BACK-07`) and test IDs (`TC-04`) are the ones in the **implementation plan**. The proposal numbers its tests differently, so its IDs are not used here.

Status: approved on 27 December 2026. Build in progress.

## 1. Agreed

| Topic              | Decision                                                                            |
| ------------------ | ----------------------------------------------------------------------------------- |
| Finish line        | Built and tested locally, then deployed live                                        |
| Hosting            | Database, login service and API on Railway; frontend on Vercel                      |
| Login              | Supabase Auth (the open-source service) running on Railway, using the same database |
| Email              | Demo mode: no domain yet (see section 7)                                            |
| `lockedin project` | Stopped on Railway just before this project is deployed, restarted when you ask     |
| Repository         | `arkia1/arc-hms` (public)                                                           |
| Demo clinic        | General / family clinic                                                             |
| Scope              | All of FR-C01–C10 and FR-A01–A09. Nothing from "Future Enhancements".               |

## 2. Defaults taken from the documents

- Staff confirm bookings; there is no automatic confirmation.
- Visitors can send questions without an account.
- Slots are 30 minutes, one appointment each, on one shared calendar.
- Rules: at least 2 h ahead, at most 60 days ahead, at most 3 upcoming bookings, online cancellation up to 24 h before. Admins can edit these four numbers.
- Data retention and privacy law stay "to be confirmed". The app makes no compliance claim.

## 3. Gaps in the documents, and how the build closes them

| #   | Gap                                                                                | Resolution                                                                                                                                                  |
| --- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | The ERD leaves out fields the text needs                                           | Add phone to profiles; note and status reason to appointments; name, reference number, reply and optional client link to inquiries                          |
| 2   | No endpoint for the dashboard (FR-A01)                                             | Add `GET /dashboard` for staff                                                                                                                              |
| 3   | `GET /announcements` is public, but staff must see drafts                          | Add `GET /announcements/manage` for staff                                                                                                                   |
| 4   | Admins need to see inactive services                                               | Add `GET /services/manage` for admins                                                                                                                       |
| 5   | No route returns opening hours                                                     | Include them in `GET /clinic`                                                                                                                               |
| 6   | Error code for an admin removing their own role is "TBC"                           | 422 `CANNOT_CHANGE_OWN_ROLE`                                                                                                                                |
| 7   | Deleting a slot that has past or cancelled bookings would erase history            | 409; staff block the slot instead                                                                                                                           |
| 8   | No time zone is named                                                              | Stored in clinic settings, default `Asia/Famagusta`; the database stays in UTC                                                                              |
| 9   | The database moves from Supabase cloud to Railway                                  | Supabase Auth runs beside it, so tokens, the sign-up trigger and Row-Level Security work as documented. The report's architecture section needs this change |
| 10  | Railway's Hobby plan blocks SMTP, which Supabase Auth normally uses for its emails | Supabase Auth calls a protected API route instead, and the API sends through Resend over HTTPS                                                              |
| 11  | Visitors have no account in which to see a reply                                   | Visitors get the reply by email; logged-in clients also see it in the app                                                                                   |

**One rule to be aware of.** Clients can book 2 h ahead but can only cancel 24 h ahead. A booking made for later the same day therefore can never be cancelled online, even while it is pending. The build follows the documents and tells the client to call the clinic.

## 4. Architecture

```
apps/web          Next.js: public, client, staff and admin pages
apps/api          NestJS: one module per feature, plus the email worker
packages/shared   Types, Zod schemas and error codes used by both apps
supabase          SQL migrations, seed data, local config
```

```
Vercel:   web ──────────┬──> Railway: api ───> Postgres (private network)
                        └──> Railway: auth ──> Postgres (private network)
```

- **Login:** the browser logs in with Supabase Auth. The API verifies the token with `jose` and reads the role from `profiles` on every request.
- **Data:** the browser never queries tables. Row-Level Security is on with no public policies, so the public key reads nothing. Only the API and the login service can reach the production database.
- **Email:** each status change writes to `notification_outbox` in the same transaction. A worker sends with retries, then marks the row failed. Locally, mail goes to the Supabase test inbox. Live, it goes through Resend.
- **Versions:** current stable releases, except TypeScript, which stays below 7 because `ts-jest` does not support 7 yet. The Supabase CLI is a project dependency because the copy installed on this Mac does not start.

### Appointment status changes

| From               | To                 | Who    | Condition                        |
| ------------------ | ------------------ | ------ | -------------------------------- |
| pending            | confirmed          | staff  |                                  |
| pending            | rejected           | staff  | reason required                  |
| pending, confirmed | cancelled          | client | own booking, 24 h or more before |
| pending, confirmed | cancelled          | staff  | reason required                  |
| confirmed          | completed, no_show | staff  | after the start time             |

A missing reason returns 400. Any other change returns 422.

### Double-booking protection

1. An exclusion constraint stops slots from overlapping.
2. A partial unique index allows one pending or confirmed appointment per slot.
3. The booking transaction locks the client row and the slot row, so the limit of 3 also holds under parallel requests.

## 5. Build order

Each phase ends with its check passing before the next one starts.

| Phase                      | Tasks                           | Done when                                                                                                     |
| -------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| 1. Base                    | PLAN-02, 03, 04 (local and CI)  | Both apps start; lint, sample tests and build pass                                                            |
| 2. Database                | DB-01 to DB-04                  | Migrations run on an empty database; overlap and second active booking are rejected; public key reads nothing |
| 3. API base and login      | BACK-01, 02                     | `/health` 200; no token 401; client on a staff route 403                                                      |
| 4. Booking API             | BACK-03 to 09                   | TC-02 to TC-08 pass, including 20 parallel bookings giving exactly 1 success                                  |
| 5. Communication API       | BACK-10 to 13                   | TC-10 to TC-14 pass at API level                                                                              |
| 6. Public and client pages | FRONT-01 to 06, INT-02          | A client can register, book, cancel and send a question on the real API                                       |
| 7. Staff and admin pages   | FRONT-07 to 10, INT-03          | Confirm takes 2 clicks; every admin action works                                                              |
| 8. Quality                 | FRONT-11, TEST-01 to 05, INT-04 | UC-01 to UC-06 work in a browser; all High tests pass; rule files have at least 90% coverage                  |
| 9. Docs                    | DOC-01, user and admin guide    | A fresh clone runs by following the README                                                                    |
| 10. Go live                | DEPLOY-01 to 04, INT-01         | Smoke tests pass on the live URLs                                                                             |

Tests are written with each feature, not at the end. A small Playwright suite covers the six use cases. The documents mark it optional, but Jest cannot check real browser journeys.

Wireframes (PLAN-05) are replaced by building the pages directly.

## 6. Git

- First commit on `main`, then work on `develop`, with commits per task such as `feat(api): add booking endpoint [BACK-07]`.
- `develop` is pushed at the end of each phase so CI runs.
- One pull request from `develop` to `main` at the end, left for a team member to approve and merge.
- This is simpler than the documents' one branch per task, because a single build has no parallel authors.

## 7. Going live

**Order**

1. Stop `lockedin project`: remove the running `api` and `Postgres` deployments. The services, settings, variables, both volumes and the backup bucket stay.
2. Create a new Railway project with `Postgres`, `auth` and `api`.
3. Run the migrations, create the first admin and load the demo content.
4. Deploy the API and check `/api/v1/health`.
5. Deploy the frontend to Vercel, then allow only its address in CORS.
6. Run the smoke tests.

**About `lockedin project`**

- Its API and database are offline while it is stopped, and so is anything that depends on them.
- A push to `main` in `arkia1/lockedin` can start its API again, because Railway deploys from that branch.
- To bring it back, redeploy `Postgres` first, then `api`.

**Demo mode for email**

- New accounts work immediately, without email verification. Verification stays on locally, where it is tested.
- Booking and reply emails are all redirected to your own address, with the intended recipient shown in the subject.
- Password reset emails only arrive for the account that uses your Resend address. They are never redirected, because a reset link gives access to the account.
- Because addresses are not verified, the live site is for demo data only, not real patients.
- With a verified domain, all of this changes through environment variables.

**One live environment.** The documents describe staging and production. This build has local and one live environment, to stay within the Hobby plan.

## 8. Needed from you

| When            | What                                                              |
| --------------- | ----------------------------------------------------------------- |
| Before phase 10 | Approve Vercel access through the link I send                     |
| Before phase 10 | Create a Resend account and put its API key into Railway yourself |
| Phase 10        | Choose the email address of the first admin                       |

## 9. Not in this build

- A separate staging environment
- The final report and presentation (part of DOC-02)
- A test restore of a database backup, unless the Railway plan allows it
