# How it works

```mermaid
flowchart LR
  B[Browser] -->|pages| W[Website<br>Next.js on Vercel]
  B -->|log in| L[Supabase Auth<br>Railway]
  B -->|requests with token| A[API<br>NestJS on Railway]
  W -->|public information| A
  A --> D[(PostgreSQL<br>Railway)]
  L --> D
  L -->|login emails, signed| A
  A -->|emails over HTTPS| R[Resend]
```

The browser logs in at Supabase Auth and gets a token that is valid for one hour. It sends this token
with every request to the API. The API is the only part that reads and writes clinic data.

**Difference from the proposal.** The proposal puts the database and the login on supabase.com. The
team decided to run both on Railway. The same Supabase Auth software is used, so the code and the
login work the same way. The architecture section of the report should say this.

## Database

| Table                 | Contents                                                         |
| --------------------- | ---------------------------------------------------------------- |
| `profiles`            | Name, phone and role; made automatically when an account is made |
| `clinic_settings`     | One row: clinic information, time zone and booking rules         |
| `opening_hours`       | One row per weekday                                              |
| `clinic_services`     | What a visit can be for                                          |
| `availability_slots`  | Slots of 30 minutes, free or blocked                             |
| `appointments`        | A client, a slot, a service and a status                         |
| `appointment_events`  | History: who changed which status, when and why                  |
| `announcements`       | News: draft, published or archived                               |
| `inquiries`           | Questions and answers                                            |
| `notification_outbox` | Emails that wait, were sent or failed                            |

Changes to the tables are always a new file in `supabase/migrations`. Never edit an old one.

## Booking

| Rule | Standard value                                                                 |
| ---- | ------------------------------------------------------------------------------ |
| BR-1 | One slot has at most one pending or confirmed booking                          |
| BR-2 | Book at least 2 hours ahead                                                    |
| BR-3 | Book at most 60 days ahead                                                     |
| BR-4 | At most 3 upcoming bookings per client                                         |
| BR-5 | Clients cancel online until 24 hours before                                    |
| BR-6 | Only the status changes below; rejecting and cancelling by staff need a reason |

Admins can change the values of BR-2 to BR-5 in the settings.

```mermaid
stateDiagram-v2
  [*] --> pending: client books
  pending --> confirmed: staff
  pending --> rejected: staff, with reason
  pending --> cancelled: client or staff
  confirmed --> cancelled: client or staff
  confirmed --> completed: staff, after the start
  confirmed --> no_show: staff, after the start
```

Two people can never get the same slot. The API locks the client and the slot while it checks the
rules, and a unique index in the database refuses a second active booking even if the API had a
mistake. A test sends 20 bookings for one slot at the same moment: exactly one succeeds.

All times are saved in UTC and shown in the clinic's time zone.

## Emails

A booking and its email are saved in one transaction, so there is never a booking without its email
or the other way round. A worker inside the API sends waiting emails every few seconds. When that
fails it tries again after 1, 2, 4 and 8 minutes and then marks the email as failed. A booking never
fails because the email service is down.

## Security

- The API checks the token's signature, issuer, audience and age, then reads the role from the
  database. A changed role counts immediately.
- Every route needs a login unless it is marked as public in the code. A test lists all routes and
  fails when a new one is missing from the access table.
- Clients get "not found" for bookings of other people, so they cannot find out what exists.
- Row-Level Security is on for all tables without any policy, and the public Supabase roles have no
  rights. Only the API can reach the data.
- Unknown fields are refused, so nobody can send `role: "admin"`. All SQL uses parameters.
- One address can send 300 requests per minute and 5 questions per hour.
- Logs contain no tokens, email addresses or notes.
- The booking form asks people to leave out medical details, and there is no field for them.

## Errors

Every error looks the same. The website turns `code` into a sentence
(`apps/web/src/lib/messages.ts`), and `requestId` finds the request in the logs.

```json
{
  "code": "SLOT_UNAVAILABLE",
  "message": "This time is no longer available.",
  "requestId": "0010716c-dec3-4249-a173-47c867b67d6f"
}
```

| Status | When                                                |
| ------ | --------------------------------------------------- |
| 400    | A field is wrong; `fields` says which one           |
| 401    | Not logged in, or the login has ended               |
| 403    | This role may not do this                           |
| 404    | Does not exist, or belongs to somebody else         |
| 409    | Conflict: time taken, slots overlap, name exists    |
| 422    | A booking rule or status rule says no               |
| 429    | Too many requests                                   |
| 503    | The database or the login service cannot be reached |
