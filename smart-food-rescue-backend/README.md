# Smart Food Rescue

Graduation project: a platform that connects food donors (restaurants, bakeries,
hotels, individuals) with charities that collect surplus food and deliver it to
beneficiaries.

Two folders in the repo:

```
smart-food-rescue-backend/    Node + TypeScript + Express + MongoDB API
smart-food-rescue-frontend/   React + TypeScript + Vite + Tailwind app
```

## Roles

| Role    | Can do                                                                                                                                                                 |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Donor   | create / update / delete own donations, see incoming requests, accept or reject, get AI charity matches, ask Gemini to read a donation description                     |
| Charity | browse available food (list + map + filters), request a donation, mark picked up / delivered, get AI donation picks. Requesting and AI picks need admin approval first |
| Admin   | platform stats, users list, block / unblock, approve or reject charity accounts, all donations, all requests                                                           |

A new charity account starts as `Pending`. Until an admin approves it, it can
browse but cannot request food or use the AI picks.

## Run it

### 1. MongoDB

Local MongoDB must be running on `mongodb://127.0.0.1:27017` (standalone is
enough, no transactions are used).

### 2. Backend

```bash
cd smart-food-rescue-backend
npm install
cp Config/dev.env   # then fill in the values
npm run build
npm run create-admin                       # see below
npm run dev                                # http://localhost:3650
```

`npm run create-admin` creates the first admin account. It reads the details
from the environment, so pass them on the command line:

```bash
ADMIN_EMAIL=admin@sfr.local ADMIN_PASSWORD='pick-a-long-password' \
ADMIN_FIRST_NAME=Basem ADMIN_LAST_NAME=Said npm run create-admin
```

The password must be at least 12 characters. The script refuses an email that
already belongs to a non-admin account, and in production it also needs
`CONFIRM_ADMIN_CREATION=true`.

Every other account (donor or charity) is created from the signup screen or
`POST /api/v1/auth/signup`, and can sign in immediately: there is no email
confirmation step.

### 3. Frontend

```bash
cd smart-food-rescue-frontend
npm install
npm run dev     # http://localhost:5173
```

`smart-food-rescue-frontend/.env` holds `VITE_API_URL=/api/v1`. The Vite dev
server proxies `/api` and `/uploads` to the backend on port 3650, so the browser
talks to one origin (localhost:5173) and the auth cookies work without CORS
tricks. If you change the backend port, change the proxy target in
`smart-food-rescue-frontend/vite.config.ts` too.

## Environment keys

All keys live in `Config/dev.env` (gitignored). lists
them with safe placeholders.

| Key                                                            | Meaning                                                                                                             |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `PORT`                                                         | API port, 3650 by default                                                                                           |
| `MODE`                                                         | `DEVELOPMENT` or `PRODUCTION`                                                                                       |
| `APPLICATION_NAME`                                             | used in responses                                                                                                   |
| `SALT`                                                         | bcrypt rounds                                                                                                       |
| `MONGO_URI`                                                    | MongoDB connection string                                                                                           |
| `ACCESS_*_SIGNATURE`, `REFRESH_*_SIGNATURE`                    | JWT signatures, one pair per role                                                                                   |
| `ACCESS_TOKEN_EXPIRES_IN`, `REFRESH_TOKEN_EXPIRES_IN`          | token lifetimes in seconds                                                                                          |
| `WHITELIST`                                                    | comma separated CORS origins                                                                                        |
| `GEMINI_API_KEY`                                               | optional; without it the rules engine answers everything                                                            |
| `GEMINI_MODEL`                                                 | Gemini model id, defaults to `gemini-3.8-flash`                                                                     |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USERNAME`, `EMAIL_PASSWORD` | optional SMTP for the password reset link. Leave them empty and the link is printed in the backend terminal instead |
| `TEST_MONGO_URI`                                               | optional; the test database (`smart_food_rescue_test` by default)                                                   |

Admin bootstrap: `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_FIRST_NAME`,
`ADMIN_LAST_NAME` are read once by `npm run create-admin`, not at runtime.

## Eligibility and the rules engine

Every donation carries `preparedAt` (when the food was cooked or packed),
`availableFrom` (when it can be collected), `expiresAt` and `storageType`
(`Ambient`, `Chilled`, `Frozen`). Every charity carries `acceptedCategories`.

Before any ranking, and again when a request is created,
`Utils/ai/eligibility.ts` refuses a donation when it:

- has expired, or
- is not available for pickup yet, or
- has a pickup window (`preparedAt` to `expiresAt`) longer than the estimate for
  its storage type, or
- is a food category the charity does not accept.

The remaining candidates are scored out of 100: distance 45, capacity 20,
urgency 15, category fit 20 (`Utils/ai/rules.ts`). Recommendations keep the
refused donations in `rejected`, with the reason for each one.

The storage limits (`Utils/constants/safety.ts`: Ambient 4h, Chilled 24h,
Frozen 72h) are **educational estimates for the project, not a food safety
certificate**. The donor still sets the expiry time, and the UI says so on every
screen that shows a limit.

## AI recommendations

`POST /api/v1/ai/recommendations` (donor, for one donation) and
`GET /api/v1/ai/donations` (charity) rank matches and return a score plus a
short reason.

- The rules engine always produces the score and the order. Gemini never adds or
  removes a candidate and never changes the score.
- When `GEMINI_API_KEY` is set, Gemini gets the real factors (distance,
  capacity, remaining time, accepted categories, eligibility result) and returns
  a written reason per candidate plus the donation category and tags. Then
  `source` is `"gemini"`.
- Each Gemini call has a 15 second timeout and is retried once on a temporary
  failure (network, 5xx, 429); a rejected request (400) is not retried. After
  that the rules reasons are returned and `source` is `"rules"`.

`POST /api/v1/ai/classify` (donor) reads a free-text description and returns a
category and tags for the donor to review before publishing. Without a working
Gemini key it returns `source: "unavailable"` and the form keeps the donor's own
category.

## Geospatial lookup

Donations carry a GeoJSON point (`geo`) next to `location`, with a `2dsphere`
index. `GET /api/v1/ai/donations` finds the nearest candidates with `$geoNear`
and then ranks them with the rules engine; `distanceInKm` (Haversine) is still
used for the score and for display.

## Reading the terminal while developing

Two lines look like errors and are not:

- `[gemini] unavailable (status 503) after 2 attempt(s), using the built-in rules`.
  `503` means Google's side is overloaded or the model is temporarily out of
  capacity. It is not the key and not the code: the call is retried once, then
  the rules engine answers and everything keeps working. If it happens often,
  put another `GEMINI_MODEL` in `Config/dev.env`.
- `http proxy error: /api/v1/notifications/unread ... ECONNREFUSED`.
  `npm run dev` restarts the API on every save, so for a second or two nothing
  listens on port 3650. The browser polls notifications every 20 seconds and one
  poll landed in that gap. The bell now backs off when the API is down instead
  of retrying every 20 seconds.

## Where a place is saved

Signup asks for the location on a map and saves that pin with the account: the
`location` pair plus the GeoJSON `geo` point used by `$geoNear`. The same picker
is on `PATCH /api/v1/users/profile`, so a charity can move its pin later from
the **My Profile** page. A charity with no location cannot be ranked: `GET
/api/v1/ai/donations` answers with `needsLocation: true` and the screen links to
the profile page. Every distance shown on a donation or a request is a Haversine
distance between those saved points.

## Request lifecycle

```
Pending -> Accepted -> PickedUp -> Delivered
   |           |
   +-----------+--> Rejected / Cancelled
```

Accepting one request sets the donation to `Reserved` and rejects the other
pending requests on the same donation, in one atomic update: two charities can
never take the same donation. Delivering sets the donation to `Completed` and
fills `completedAt`. Every step is appended to `request.timeline` with a
timestamp and the user who did it.

## API

```
POST   /api/v1/auth/signup
POST   /api/v1/auth/login
POST   /api/v1/auth/refresh-token

GET    /api/v1/users/profile
PATCH  /api/v1/users/profile
GET    /api/v1/users/charities
GET    /api/v1/users/:userId                 (admin)

POST   /api/v1/donations                     (donor, multipart images optional)
GET    /api/v1/donations                     filters: q, category, status, minQuantity, maxQuantity, lat, lng, radiusKm
GET    /api/v1/donations/my                  (donor)
GET    /api/v1/donations/:donationId
PATCH  /api/v1/donations/:donationId         (donor, owner, only while Available)
DELETE /api/v1/donations/:donationId         (donor, owner)

POST   /api/v1/requests                      (charity)
GET    /api/v1/requests/my                   (charity)
GET    /api/v1/requests/incoming             (donor)
GET    /api/v1/requests/:requestId
PATCH  /api/v1/requests/:requestId/accept    (donor)
PATCH  /api/v1/requests/:requestId/reject    (donor)
PATCH  /api/v1/requests/:requestId/pickup    (charity)
PATCH  /api/v1/requests/:requestId/deliver   (charity)
PATCH  /api/v1/requests/:requestId/cancel

GET    /api/v1/notifications
GET    /api/v1/notifications/unread
PATCH  /api/v1/notifications/mark-as-read/:notificationId
PATCH  /api/v1/notifications/mark-all-as-read
DELETE /api/v1/notifications/delete/:notificationId

GET    /api/v1/admin/stats
GET    /api/v1/admin/users                    filters: role, q, blocked, verificationStatus
PATCH  /api/v1/admin/users/:userId/block
PATCH  /api/v1/admin/users/:userId/unblock
PATCH  /api/v1/admin/users/:userId/verification  body: { status: Approved | Rejected, note? }
GET    /api/v1/admin/donations
GET    /api/v1/admin/requests

POST   /api/v1/ai/classify                    body: { title?, description }
POST   /api/v1/ai/recommendations
GET    /api/v1/ai/donations
```

## Project structure

```
src/
  index.ts                     entry point -> bootstrap()
  app.controller.ts            express app, helmet/cors/rate limit, routes, error handler
  create-admin.ts              creates the first admin from env vars
  Config/config.service.ts     env object, reads Config/dev.env
  DB/connection.ts             mongoose connection
  DB/Models/                   user, donation, request, notification
  Middlewares/                 validation.middleware, authentication.middleware
  Modules/                     Auth, User, Donation, Request, Notifications, Admin, Ai
  Types/express.d.ts           req.user / req.decoded
  Utils/
    response/error.response.ts typed exceptions + global error handler
    security/                  hash.ts, token.ts (access + refresh per role)
    enums/                     user.enum.ts, donation.enum.ts
    events/                    notification.events.ts
    multer/local.multer.ts     image uploads to ./uploads
    geo/distance.ts            haversine distance
    geo/nearby.ts              $geoNear candidate lookup
    ai/                        gemini.ts, rules.ts, eligibility.ts
    constants/                 safety.ts, impact.ts
  eval/evaluate.ts             30 labelled cases + 4 scenarios + timing
  tests/                       unit tests (node:test)
```

Every module follows the same five files: `index.ts`, `<name>.controller.ts`,
`<name>.service.ts`, `<name>.dto.ts`, `<name>.validation.ts`. Controllers build a
`Router`, attach `validation(...)` and the service handler. Services are classes
with arrow-function handlers exported as `new XService()`. Responses are
`{ status, message, data }` and errors are thrown as typed exceptions.

## Tests and evaluation

```bash
npm test        # unit tests: rules, eligibility, request service, Gemini retry, geo
npm run eval    # 30 labelled donations + 4 scenario cases against a distance baseline
```

`npm test` needs MongoDB on `127.0.0.1:27017` and uses a separate database
(`smart_food_rescue_test`), so it never touches the demo data.

`npm run eval` prints the top-1 and top-3 hit rate of the rules engine next to a
distance-only baseline, the four scenario cases, and the matching time against
the 2-minute posting target.

## Numbers that are estimates

`Utils/constants/impact.ts` converts kg to meals with `MEALS_PER_KG = 2.5`. That
ratio is an educational estimate, not an official nutrition figure, and it is the
only place it is defined. The platform does not certify food safety; expiry times
are set by the donor.
