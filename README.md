# Clinic Management System

A website for one small clinic. Clients see the free times in the clinic's diary and book, view and
cancel visits. Staff confirm bookings, manage time slots, publish news and answer questions. Admins
also manage services, opening hours, booking rules and roles.

Course project for SWE488, Near East University.

| Part                 | Technology                                      | Where it runs |
| -------------------- | ----------------------------------------------- | ------------- |
| Website              | Next.js, React, Tailwind CSS                    | Vercel        |
| API and email worker | NestJS                                          | Railway       |
| Login                | Supabase Auth                                   | Railway       |
| Database             | PostgreSQL                                      | Railway       |
| Tests                | Jest, Supertest, Testing Library and Playwright | GitHub        |

## Run it on your computer

You need [Node.js 24 or newer](https://nodejs.org), [Docker](https://www.docker.com) (running) and
pnpm 12:

```bash
npm install --global pnpm@12
```

Then, in this folder:

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
pnpm db:start
pnpm dev
```

The first `pnpm db:start` downloads the local Supabase stack, which takes a few minutes.

| Address                          | What                                    |
| -------------------------------- | --------------------------------------- |
| <http://localhost:3000>          | Website                                 |
| <http://localhost:4000/api/docs> | API documentation, made from the code   |
| <http://127.0.0.1:54324>         | Inbox with every email the system sends |

Test accounts are in [supabase/seeds/02_local_users.sql](supabase/seeds/02_local_users.sql): two
clients, one staff member and one admin. They exist only on your computer.

## Commands

| Command                 | What it does                                                   |
| ----------------------- | -------------------------------------------------------------- |
| `pnpm dev`              | Starts the API and the website and reloads on changes          |
| `pnpm test:unit`        | Booking rules, status rules, slots, guards                     |
| `pnpm test:integration` | Every endpoint against a real database (needs `pnpm db:start`) |
| `pnpm test:web`         | Every form and page state                                      |
| `pnpm test:e2e`         | All use cases in Google Chrome (needs `pnpm db:start`)         |
| `pnpm lint`             | Looks for mistakes in the code                                 |
| `pnpm format`           | Formats all files                                              |
| `pnpm db:reset`         | Empties the local database and fills it with test data again   |
| `pnpm db:stop`          | Stops the local database and login service                     |

## Folders

```
apps/api         NestJS: one folder per feature, rules in *-rules.ts files
apps/web         Next.js: pages in src/app, building blocks in src/components
packages/shared  Types, error codes and form rules used by both
supabase         Database migrations, demo content and local settings
docs             Everything below
```

## Documentation

- [How it works](docs/ARCHITECTURE.md): parts, database, booking rules, security, errors
- [Going live](docs/DEPLOYMENT.md): Railway and Vercel, step by step
- [User guide](docs/USER_GUIDE.md): for clients, staff and admins
- [Tests](docs/TESTING.md): each test case and where it is
- [Build plan](docs/BUILD_PLAN.md): what was agreed before the build

## Working together

`main` is the released version. Work happens on `develop` or on a branch from it, and gets to `main`
through a pull request that a teammate approves. Commits name the task from the implementation plan,
for example `feat(api): add free times [BACK-05]`.
