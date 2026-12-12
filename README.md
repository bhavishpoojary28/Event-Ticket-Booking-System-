# Doorline

## Demo Access

**[Open Doorline](https://client-beige-xi-94.vercel.app) · [Sign in](https://client-beige-xi-94.vercel.app/login)**

| Account | How to access |
| --- | --- |
| Administrator | Sign in as `doorline-admin@example.com`. Request the demo password directly from the candidate through the private Incubyte assessment channel. |
| Customer | [Create a customer account](https://client-beige-xi-94.vercel.app/register) to browse events, book tickets and cancel eligible bookings. |

After signing in as an administrator, select **Admin** to manage events and seats. Please keep the demo password out of public issues, comments and screenshots.

## About Doorline

Doorline is a full-stack event ticketing application built for the Incubyte Software Craftsperson Apprentice assessment. Customers can discover upcoming events, book seats, receive a digital admission ticket, and cancel eligible bookings. Administrators manage events and inventory through a protected dashboard.

## Screenshots

These captures use the production frontend build and real API responses from an isolated demo database.

![Desktop event discovery](docs/screenshots/discovery.png)
![Confirmed admission ticket](docs/screenshots/confirmation.png)
[Authentication](docs/screenshots/authentication.png) · [Booking history](docs/screenshots/booking-history.png) · [Administrator dashboard](docs/screenshots/admin.png) · [Mobile events](docs/screenshots/mobile.png) · [Mobile authentication](docs/screenshots/mobile-authentication.png) · [Mobile ticket](docs/screenshots/mobile-confirmation.png).

The bundled photos are fictional event illustrations generated for Doorline. See the [image credits and generation prompts](docs/image-credits.md).

## Local setup

Use Node.js 24, npm, and a MongoDB replica set or Atlas project for normal application runs. The integration suite uses a temporary MongoDB replica set on loopback with a separate data directory. Its first run may download MongoDB 8.0.12.

```sh
npm ci
npm ci --prefix client
npm run build
```

Copy `.env.example` to `.env` at the repository root. Set `MONGODB_URI` to a transaction-capable connection string and generate a random JWT signing secret, for example with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Keep the resulting secret in your local environment or hosting secret store.

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB replica-set or Atlas connection string |
| `JWT_SECRET` | Private signing secret of at least 32 bytes |
| `PORT` | API listener port, defaults to 3001 |
| `CLIENT_ORIGIN` | Plain browser origin, defaults to `http://localhost:5173` |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Used only by the administrator provisioning command |
| `VITE_API_URL` | Backend origin for separately hosted deployments. Local Vite proxies API requests to port 3001. |

Run `npm start` for the API and `npm run dev --prefix client` in another terminal for the frontend. Open the local URL printed by Vite.

### Administrator login

Open [Doorline sign-in](https://client-beige-xi-94.vercel.app/login) or [local sign-in](http://localhost:5173/login). Administrators and customers use the same form. Only administrators see **Admin** in the navigation.

| Sign-in field | What to enter |
| --- | --- |
| Email address | The `ADMIN_EMAIL` used during setup, such as `admin@example.test` for a local demo |
| Password | The password chosen for `ADMIN_PASSWORD` when the account was created |

There is no default administrator password. Keep the password private and share reviewer credentials separately.

![Doorline sign-in form](docs/screenshots/authentication.png)

#### Create the first administrator

1. After building the backend, set `MONGODB_URI` in the ignored root `.env` to the same database the target API uses. For the hosted website, use the production Atlas database.
2. Set `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` in that file. Choose a dedicated email and a unique password of at least 12 characters and at most 72 UTF-8 bytes.
3. Run `npm run seed:admin` from the repository root. Remove `ADMIN_PASSWORD` from the file afterward.
4. Sign out of any customer session, sign in with the administrator credentials and open **Admin**.

Running the command again keeps the existing administrator password. It cannot reset a password or promote a customer account.

![Administrator dashboard showing event management and seat controls](docs/screenshots/admin.png)

### Add an event with an image

Choose **Admin → Create event**, enter the event details and a future start time, then select **Save**. Open **Events** to see the card. An empty database shows no cards, even when all image files are available.

Leave **Image URL (optional)** blank to use a built-in image, or supply a direct HTTPS image URL. If the custom image fails to load, Doorline tries the category image and then the default.

#### Optional demo events on Atlas

After building the backend, run `.\scripts\seed-events.ps1` from the repository root in PowerShell. Enter the Atlas URI for the `doorline` database at the hidden prompt. The script requires a unique index on event codes. It adds up to eight upcoming Bengaluru events in one transaction and skips existing codes or names, including archived events. It leaves customers, bookings and existing seat counts unchanged. Refresh **Events** after the import.

| Concert | Exhibition | Technology Conference | Comedy |
| --- | --- | --- | --- |
| ![Live percussion](client/public/event-photos/concert.webp) | ![Gallery](client/public/event-photos/exhibition.webp) | ![Conference stage](client/public/event-photos/conference.webp) | ![Comedy stage](client/public/event-photos/comedy.webp) |
| **Theatre** | **Sports** | **Workshop** | **Community (default)** |
| ![Theatre performance](client/public/event-photos/culture.webp) | ![Football match](client/public/event-photos/sports.webp) | ![Printmaking](client/public/event-photos/workshop.webp) | ![Community gathering](client/public/event-photos/default.webp) |

## REST API

Protected endpoints accept `Authorization: Bearer <token>`. Failures use `{ "error": { "code": "...", "message": "..." } }`.

| Method and path | Access | Request or result |
| --- | --- | --- |
| POST /api/auth/register | Public | `name`, `email`, `password`. Creates a customer. |
| POST /api/auth/login | Public | `email`, `password`. Returns a user and token. |
| POST /api/events | Admin | `code`, `name`, `venue`, `category`, `startsAt`, `priceMinor`, `availableSeats`, optional `imageUrl`. |
| GET /api/events | Signed in | Active upcoming events, sorted by start time. |
| GET /api/events/search | Signed in | `q`, `name`, `venue`, `category`, `from`, `to`, `minPriceMinor`, `maxPriceMinor`. |
| PUT /api/events/:id | Admin | Partial event details. Change inventory through seat additions. Use an HTTPS `imageUrl` or `null` to clear it. |
| DELETE /api/events/:id | Admin | Archives an event, subject to the active-booking rule. |
| POST /api/events/:id/book | Signed in | `{ "tickets": 2 }`. Returns a persisted booking. |
| POST /api/events/:id/add-seats | Admin | `{ "seats": 50 }`. Returns updated availability. |
| GET /api/bookings/me | Signed in | Bookings owned by the authenticated account. |
| POST /api/bookings/:id/cancel | Owner | Cancels a confirmed booking before event start and returns its seats. |

Use ISO 8601 timestamps with an offset or UTC suffix. Prices are integer paise. Search filters are inclusive at the requested bounds and restricted to upcoming events. Email addresses and event codes are normalized before storage and have unique indexes.

## Architecture and database

- `client/src` contains React routes, the fetch client, the customer screens, the admin UI and Tailwind-backed styles.
- `server/src` contains the Express app factory, HTTP startup, auth, events and booking modules, and Mongoose models.
- `server/tests` contains Jest checks and the Supertest replica-set integration scenario.
- `scripts/browser-smoke.cjs` runs the production frontend, API and temporary database together.
- `docs` contains evidence, screenshots, traceability and interview notes.

A **User** stores a normalized email, name, bcrypt hash, role and timestamps. An **Event** stores a unique code, event metadata, start time, unit price, seat availability and archival time. A **Booking** references the owner and event and records quantity, unit price at purchase, total, timestamps and status.

Booking uses a conditional database write to reserve available seats only for upcoming, active events. The booking insert shares the transaction, so a failed insert rolls back the seat change. Cancellation changes a confirmed booking to cancelled and restores seats in one transaction. Concurrent attempts use MongoDB's transaction retry behavior and the status condition. Archiving updates the event in a transaction and rejects an upcoming event with confirmed bookings. The event record remains readable from historical bookings. Seat additions check available seats plus confirmed tickets against the one-million-seat capacity limit. The event write and confirmed-ticket count share a transaction.

### Security and trade-offs

JWTs expire after one hour. The server verifies signature, issuer, audience and account identity. Admin permissions come from the stored user role on each request. Passwords are bcrypt-hashed, public registration always creates customers, and responses omit password hashes. The API uses field validation, literal search expressions, Helmet, origin-specific CORS, JSON body limits and an authentication rate limit. The rate limiter is process-local. The SPA persists its bearer token in tab-scoped storage, so preventing script injection remains important.

Availability and time are rechecked by the API when the user submits. Event metadata can change after purchase, while price and quantity are preserved in the booking. An event code stays reserved even after archival. The API does not process payments.

## Tests and delivery

```sh
npm run lint
npm run typecheck
npm test
npm run test:coverage
npm run build --prefix client
npm run test:browser
```

The browser suite requires local Chrome and uses an isolated replica set. It captures demo screenshots and closes all resources after completion.

The latest complete backend run passed **18 tests in six suites**. Combined native V8 coverage measured **73.66% lines** and **76.00% branches**. Browser flows passed on desktop and a 390px mobile viewport. See the [executed test report](docs/test-report.md) and [official requirement traceability](docs/assessment.md).

The Git history records separate verified changes for Red and Green, with refactoring commits when warranted. Red entries record a missing route or behavior first, followed by the implementation and the passing result. The test report records setup failures separately from expected behavior failures.

The [live frontend](https://client-beige-xi-94.vercel.app) uses Vercel's Vite preset with `client` as its root and `VITE_API_URL=https://doorline-backend.vercel.app`. The backend uses the Express preset, repository root, Node 24 and the default build and output settings. The root `index.ts` exports the Express app. Set `MONGODB_URI`, `JWT_SECRET` and the exact `CLIENT_ORIGIN` privately in the backend project. The workflow in `.github/workflows/verify.yml` runs checks and uploads coverage.

## My AI Usage

I used ChatGPT to understand the assessment requirements, plan the development process, prepare prompts for Codex, review implementation progress and identify potential improvements.

I used Codex to interpret the assessment, write the initial tests and application code, run checks, debug environment and integration issues, capture screenshots and draft documentation. Each AI-assisted commit includes a Codex co-author trailer.

I used the built-in OpenAI image generation tool to create fictional event images for Sports and Workshop, along with general fallback images. The image credits list the saved filenames and exact prompts.

Tests for registration, login, event access and concurrent booking failed before the corresponding features were implemented. The first startup test had too short a timeout. The startup tests were rerun against both the original and corrected code. The MongoDB driver also failed to complete its handshake inside Jest's VM, even though it connected from native Node. The integration check now runs in a child process with a time limit.

During development, I reviewed the website and identified missing event images for the Sports and Workshop categories. I provided feedback and requested corrections. This helped me understand that AI-generated output still requires human review and verification.

AI helped me explore the UI and backend structure more quickly and accelerated development and troubleshooting. However, its output was not always correct on the first attempt. I learned the importance of validating functionality, checking edge cases and reviewing the results before accepting changes.
"# Event-Ticket-Booking-System-" 
