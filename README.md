# Sweety · Glucose journal

A small, responsive full-stack web app for recording up to four blood glucose values per day and reviewing personal daily and monthly reports. Built using **React + Vite**, **Node.js + Express**, and **PostgreSQL**. The project uses synthetic demo data only; it is a personal record-keeping demonstration, not medical software or a source of medical advice.

## Features

- Register and log in with a name, email and password. Passwords are hashed using bcrypt and signed expiring JWTs identify authenticated requests.
- Add, view, edit and delete readings in four slots: Morning (fasting), After breakfast, After lunch, After dinner.
- Clear API and UI validation for required whole-number readings from 40–600 mg/dl, valid non-future dates, unique slots per day, and the four-readings/day limit.
- Daily (chosen date), month-to-date (first day of chosen month through the chosen date), and monthly (entire preceding calendar month) reports, with min, max, average to one decimal and count; daily report lists slots. Empty results are distinguished from zero readings.
- Bonus: paginated reading history, a line chart of daily recorded averages, a Docker Compose PostgreSQL service, and React Testing Library form tests.
- Every reading query is scoped to the authenticated user. PostgreSQL constraints enforce the allowed slots, unique `(user_id, reading_date, slot)` and numeric range even during concurrent writes.

## Quick start

Requirements: Node.js 20.19+ (Node 22/24 recommended), npm, and PostgreSQL 15+ (either local or Docker). The repository contains a lockfile; install once from the root.

```sh
npm ci
cp .env.example .env
```

Replace `JWT_SECRET` in `.env` with a random secret (at least 32 characters); e.g. `openssl rand -hex 32`. Never commit your `.env` file.

### Database

Option A, Docker:

```sh
docker compose up -d db
docker compose ps
```

The supplied development settings use PostgreSQL user/database `sweety` on local port `5432`, with the Docker development password specified in `.env.example`. These are deliberately local-only sample credentials, not secrets. The service binds only to localhost.

Option B, local PostgreSQL: create a dedicated role/database as an administrator or use an existing empty development database and update `DATABASE_URL` accordingly:

```sql
CREATE ROLE sweety LOGIN PASSWORD 'choose-a-local-password';
CREATE DATABASE sweety OWNER sweety;
```

Use a URL-encoded password if it contains special characters. On first API startup (and seed), `server/src/schema.sql` creates the tables with `CREATE TABLE IF NOT EXISTS`.

### Run

```sh
npm run seed  # optional: load synthetic demo data
npm run dev   # start both API and Vite
```

Open **http://localhost:5173**. The API runs on **http://localhost:4000/api**; Vite proxies `/api` locally. You can also run the services independently:

```sh
npm run dev -w server
npm run dev -w client
npm run build
```

The seeded account (local development only):

- Email: `demo@sweety.example`
- Password: `SweetyDemo123!` (or override `DEMO_PASSWORD` in `.env`)

The seed hashes that password and inserts illustrative readings relative to the current date in the configured IANA timezone, including the previous month. Re-running it does not duplicate existing slots, but resets the *demo account* password to the configured value. Never run it against a production database or use real patient information in this demo.

## API

All endpoints are under `/api`. After login or register, use `Authorization: Bearer <token>` for protected endpoints.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/health` | Database health and current date/timezone |
| POST | `/auth/register` | Register `{name,email,password}`; return `user` and `token` |
| POST | `/auth/login` | Log in `{email,password}` |
| GET | `/auth/me` | Authenticated user and current calendar date |
| GET | `/readings?page=1&limit=20` | Paginated history, optionally `&date=YYYY-MM-DD` |
| POST | `/readings` | Add reading `{date,slot,value}` |
| PUT | `/readings/:id` | Edit reading with same three fields |
| DELETE | `/readings/:id` | Delete one's own reading |
| GET | `/reports/daily?date=YYYY-MM-DD` | Selected-day statistics and readings |
| GET | `/reports/mtd?date=YYYY-MM-DD` | Month-to-date statistics and readings |
| GET | `/reports/monthly?date=YYYY-MM-DD` | Complete previous calendar month |

Slots in requests: `morning`, `breakfast`, `lunch`, `dinner`. The `value` is a JSON integer measured in mg/dl. Validation errors have a consistent `{error:{message,code}}` structure. `400` invalid input, `401` authentication failure, `404` missing or inaccessible reading, `409` duplicate account/slot. The four valid slots and unique DB constraint make a fifth entry impossible; duplicate errors at capacity also explain the daily maximum.

## Tests

```sh
npm test
```

The backend integration suite uses an isolated ephemeral PostgreSQL engine (PGlite, PostgreSQL compiled to WebAssembly) by default, running the same schema and SQL as production. To test against an actual running PostgreSQL server, provide a **disposable local test database** whose user can create schemas. The test suite creates and drops only its uniquely named schema.

```sh
# Example: create sweety_test locally, then
TEST_DATABASE_URL=postgresql://sweety:sweety_local@localhost:5432/sweety_test npm test
```

Tests verify authentication/password hashing, invalid credentials, required/bounds/integer/future-date checks, database uniqueness and concurrent duplicate requests, CRUD, ownership isolation, pagination, report ranges/aggregates, empty results, leap-year/year rollover and frontend form behavior. The real PostgreSQL TCP integration suite and the PGlite suite were both run successfully during development.

Browser smoke test (against a seeded **disposable local development stack**, not a real patient's data):

```sh
npx playwright install chromium
npm run test:smoke
# Alternatively, use a locally installed compatible Chromium:
CHROMIUM_PATH=/usr/bin/chromium npm run test:smoke
```

This exercises real UI registration, login, validation, duplicate rejection, edit/delete, reports and mobile layout. It also captures screenshots at `docs/screenshots/`. It creates a synthetic test account and modifies only that account's readings.

## Screenshots

- [Login](docs/screenshots/01-login.png)
- [Empty report](docs/screenshots/02-empty-state.png)
- [Daily dashboard](docs/screenshots/03-daily-dashboard.png)
- [Month-to-date and chart](docs/screenshots/04-month-to-date.png)
- [Previous-month report](docs/screenshots/05-previous-month.png)
- [Responsive mobile layout](docs/screenshots/06-mobile.png)

## Project layout

```
client/src/              React UI, API client, form and chart
server/src/app.js        Express routes and middleware
server/src/validation.js Calendar, validation and report-range helpers
server/src/schema.sql    PostgreSQL tables and constraints
server/src/seed.js       Synthetic demo seed
server/test/            API integration tests
scripts/smoke.mjs       Browser smoke test and screenshot generation
docs/screenshots/      Working app screenshots
```

## Notes and assumptions

- The assignment title references MERN + PostgreSQL; the explicit technology requirements are Express/Node, React and PostgreSQL, so there is no additional MongoDB database.
- A reading is a date + categorical slot, not a timestamp. `APP_TIME_ZONE` controls the meaning of “today” for both UI and API (default `Asia/Kolkata`). Date range arithmetic is calendar-based; the previous-month report is **relative to the chosen date**, not the date on which the request is made.
- Reports display recorded values (no medical bands, diagnoses or recommendations), and the trend chart plots daily average of available values. Missing days are not treated as zero and the line connects observed days only.
- Authentication uses a short-lived JWT kept in tab session storage, sent only to the application API. For real deployment, use TLS, secure HttpOnly cookie sessions or an explicitly threat-modelled access/refresh design, rate limiting, database least privilege, migrations, backups, audit logging, privacy/accessibility review, and thorough clinical/regulatory review if applicable. Example credentials are for isolated demo use only.
- With more time: add password reset, email verification, session revocation/refresh, per-user timezone choices, more accessibility/keyboard tests (including focus trapping), larger data performance testing, structured migration history, and a second user-role design with explicit consent. No clinician access or medical decisions are implemented.
- **AI assistance disclosure:** This project was created using an AI coding assistant (OpenAI Codex) at the applicant’s request. The implementation, tests, README and screenshots are AI-assisted; any claims about the applicant’s independent work or understanding must be made by the applicant after review. The submission should be assessed with that disclosure in mind.
