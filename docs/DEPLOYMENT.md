# Going live

One Railway project with three services, and one Vercel project.

| Railway service | Source                                          | Public address |
| --------------- | ----------------------------------------------- | -------------- |
| `Postgres`      | Railway's PostgreSQL                            | no             |
| `auth`          | Docker image `supabase/gotrue:v2.200.0`         | yes, port 9999 |
| `api`           | This repository; `railway.json` has the details | yes, port 4000 |

Never put a secret in this repository or in a variable that starts with `NEXT_PUBLIC_`.

## 1. Secrets

Make them once and paste them straight into Railway.

| Secret              | How                                                                 |
| ------------------- | ------------------------------------------------------------------- |
| `GOTRUE_JWT_SECRET` | `openssl rand -hex 32`                                              |
| `GOTRUE_JWT_KEYS`   | `node scripts/make-login-key.mjs`                                   |
| Hook secret         | `echo "v1,whsec_$(openssl rand -base64 32)"`                        |
| Web server key      | `openssl rand -hex 24`                                              |
| `RESEND_API_KEY`    | In your [Resend](https://resend.com) account, with "sending" access |

## 2. Variables of `auth`

| Variable                               | Value                                           |
| -------------------------------------- | ----------------------------------------------- |
| `GOTRUE_DB_DRIVER`                     | `postgres`                                      |
| `GOTRUE_DB_DATABASE_URL`               | `${{Postgres.DATABASE_URL}}?search_path=auth`   |
| `API_EXTERNAL_URL`                     | `https://<auth address>`                        |
| `GOTRUE_API_HOST`, `PORT`              | `::` and `9999`                                 |
| `GOTRUE_SITE_URL`                      | `https://<website address>`                     |
| `GOTRUE_URI_ALLOW_LIST`                | `https://<website address>/**`                  |
| `GOTRUE_JWT_SECRET`, `GOTRUE_JWT_KEYS` | from step 1                                     |
| `GOTRUE_JWT_ISSUER`                    | `https://<auth address>`                        |
| `GOTRUE_JWT_AUD`                       | `authenticated`                                 |
| `GOTRUE_JWT_DEFAULT_GROUP_NAME`        | `authenticated`                                 |
| `GOTRUE_JWT_VALID_METHODS`             | `ES256`                                         |
| `GOTRUE_JWT_EXP`                       | `3600`                                          |
| `GOTRUE_EXTERNAL_EMAIL_ENABLED`        | `true`                                          |
| `GOTRUE_PASSWORD_MIN_LENGTH`           | `8`                                             |
| `GOTRUE_MAILER_AUTOCONFIRM`            | `true` in demo mode, otherwise `false`          |
| `GOTRUE_HOOK_SEND_EMAIL_ENABLED`       | `true`                                          |
| `GOTRUE_HOOK_SEND_EMAIL_URI`           | `https://<api address>/api/v1/hooks/auth-email` |
| `GOTRUE_HOOK_SEND_EMAIL_SECRETS`       | the hook secret                                 |

## 3. Variables of `api`

| Variable                 | Value                                                      |
| ------------------------ | ---------------------------------------------------------- |
| `PORT`                   | `4000`                                                     |
| `DATABASE_URL`           | `${{Postgres.DATABASE_URL}}`                               |
| `AUTH_ISSUER`            | `https://<auth address>` (the same as `GOTRUE_JWT_ISSUER`) |
| `AUTH_JWKS_URL`          | `https://<auth address>/.well-known/jwks.json`             |
| `AUTH_PUBLIC_URL`        | `https://<auth address>`                                   |
| `AUTH_HOOK_SECRET`       | the hook secret                                            |
| `WEB_ORIGINS`, `WEB_URL` | `https://<website address>`                                |
| `WEB_SERVER_KEY`         | the web server key                                         |
| `MAIL_TRANSPORT`         | `resend`                                                   |
| `MAIL_FROM`              | `Clinic <onboarding@resend.dev>` in demo mode              |
| `MAIL_REDIRECT_TO`       | demo mode: the address of the Resend account               |
| `RESEND_API_KEY`         | from step 1                                                |
| `DEMO_CONTENT`           | `true` for example services, news and time slots           |

Before each new version starts, Railway runs `node dist/release/run.js`. It runs new migrations and
stops the release if one fails; the old version then keeps running.

The first start of `auth` fails a few times until this step has made the `auth` schema. That is
expected: Railway starts it again.

## 4. Website on Vercel

Import the repository, set the root folder to `apps/web`.
`apps/web/vercel.json` has the install and build commands. Add these variables:

| Variable               | Value                          |
| ---------------------- | ------------------------------ |
| `NEXT_PUBLIC_API_URL`  | `https://<api address>/api/v1` |
| `NEXT_PUBLIC_AUTH_URL` | `https://<auth address>`       |
| `API_SERVER_KEY`       | the web server key (secret)    |

## 5. First admin

Create an account on the live website. Then set `FIRST_ADMIN_EMAIL` on `api` to its address and
deploy again. The account becomes admin if there is no admin yet. Remove the variable afterwards and
give other people their role on the Users page.

## 6. Check

- `https://<api address>/api/v1/health` answers `{"status":"ok","database":"ok"}`
- Register, book, confirm as admin, and receive the email
- `/admin/settings` is closed for a client
- A request from another website gets no `Access-Control-Allow-Origin` header

## Demo mode

Without an own domain, Resend only delivers to the address of its own account. Until there is a
domain, the site runs in demo mode: booking emails for everybody go to that one inbox, and email
addresses are not confirmed. **Use demo data only.** Password emails are never redirected, because
their link opens the account; they arrive only for the address of the Resend account.

With a domain: verify it in Resend, set `MAIL_FROM` to it, remove `MAIL_REDIRECT_TO`, and set
`GOTRUE_MAILER_AUTOCONFIRM` to `false`.

## Later

- **Go back:** in Railway or Vercel, open an older deployment and choose "Redeploy" or "Rollback".
  Migrations are not undone, so a migration must also work with the version before it.
- **Backups:** turn on backups for the Postgres volume in Railway, and try a restore once.
- **Watch:** Railway shows logs and restarts; every error answer has a `requestId` that is in the
  logs. Emails with the status `failed` are in the table `notification_outbox`.
