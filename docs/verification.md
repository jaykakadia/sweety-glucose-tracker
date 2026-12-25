# Verification

Development checks performed on December 25, 2026, using Node.js v24.24.0. Test output:

- `npm test`: 7 backend integration tests passed using the isolated PGlite PostgreSQL runtime, and 3 React Testing Library tests passed.
- `TEST_DATABASE_URL=... npm test`: 7 backend integration tests passed against a local real PostgreSQL 19 development server (temporary embedded PostgreSQL TCP instance), and 3 frontend tests passed.
- `npm run build`: Vite production bundle built successfully.

The Docker Compose database configuration is supplied for ordinary developer setup; Docker was not installed in the development environment, so the Compose command itself was not run. The PostgreSQL schema and Express API were verified against both genuine native PostgreSQL and PGlite.

- `npm run test:smoke` against Express/Vite with native PostgreSQL and a seeded disposable development database: passed in Chromium. Verified registration, login, empty state, required-field validation, duplicate slot rejection, create/update/delete, daily/month-to-date/previous-month reports, and mobile layout. All six screenshots were captured by the running application with synthetic data; no browser page errors were reported.
