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
`POST /api/v1/auth/signup`. Signup sends a 6-digit confirmation code to the
address, and the account is only opened after that code is entered: the confirm
screen comes right after the form and there is no way into the app from there
without it. Accounts created before this step existed still get a banner at the
top of the app with a "send verification code" button until they confirm.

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
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USERNAME`, `EMAIL_PASSWORD`, `EMAIL_FROM` | optional SMTP. Used for the email confirmation code and the password reset link. Leave them empty and both are printed in the backend terminal instead (development only) |
| `REDIS_URL`                                                    | optional; set it to share notifications and chat rooms between several instances. Leave it empty and everything runs in one process |
| `TEST_MONGO_URI`                                               | optional; the test database (`smart_food_rescue_test` by default)                                                   |

`Config/dev.env.example` has every key with a safe placeholder: copy it to
`Config/dev.env` and fill in your own values.

### Turning on real emails

The email confirmation code and the password reset link both go through the same
SMTP settings, and they are the only way to deliver them: with nothing filled in
the confirmation screen says it could not send the code and the backend log holds
the reason. Fill these in for a working demo of signup and password reset.

To send real email, add these five keys to `Config/dev.env`:

```
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USERNAME=your.address@gmail.com
EMAIL_PASSWORD=the-16-character-app-password
EMAIL_FROM=Smart Food Rescue <your.address@gmail.com>
```

`EMAIL_PASSWORD` is an app password, not the normal Gmail password: Google
account -> Security -> 2-Step Verification -> App passwords. Any SMTP provider
works the same way (Brevo, Mailgun, Zoho, the university mail server). Port `587`
uses STARTTLS and `465` uses direct TLS; the mailer picks the mode from the port.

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
- `http proxy error: /api/v1/notifications/stream ... ECONNREFUSED`.
  `npm run dev` restarts the API on every save, so for a second or two nothing
  listens on port 3650. The browser keeps one live connection for notifications
  (SSE) and also asks for the unread count as a safety net; a request that lands
  in that gap reconnects by itself, and the polling drops back to its slower
  pace while the connection is down.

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

Two checks sit on that flow:

- **Pickup code.** Accepting a request generates a 4-digit `pickupCode` and
  returns it to the donor. The donor shows it at collection and the charity
  types it in to move the request to `PickedUp`; a wrong code is rejected with
  `400`. The code is stored with `select: false`, so it only comes back on the
  donor's own requests.
- **Rating.** Once a request is `Delivered`, the donor can rate the charity 1 to
  5 stars with an optional comment, one rating per request. Ratings feed the
  average on the Impact page.

## Email verification and password reset

Both flows use email only. The code or link never appears on screen and is never
printed in the terminal.

**Signup.** `POST /api/v1/auth/signup` creates the account, generates a 6-digit
code, stores only its hash with a 30 minute expiry, and emails it. The confirm
screen comes right after the form and the app only opens once `POST
/api/v1/auth/verify-email` accepts the code. `POST
/api/v1/auth/resend-verification` issues a new code for a signed-in account.
Accounts created before this step existed are the only ones that can sign in
without confirming: they get a banner inside the app with the same code flow.

**Forgot password.** `POST /api/v1/auth/forgot-password` answers the same way for
every address (so nobody can probe which emails have accounts), and when the
account exists it emails a link to `/reset-password?token=...`. `POST
/api/v1/auth/reset-password` consumes that token once, checks the 30 minute
expiry, saves the new password and signs out every other session of that user.

**When sending fails** (no SMTP, wrong app password, connection refused,
timeout), the user sees a plain message ("We could not send the code right now,
please try again") and the reason goes to the backend log for whoever is running
it:

```
[verifyEmail] Email send failed: connect ECONNREFUSED 127.0.0.1:2525
[resetPassword] Email send failed: Invalid login: 535-5.7.8 Username and Password not accepted
```

The API answers `{ sent: false, failed: true }` so the screen can say so. Neither
the code nor the reset token is ever put in the response or in the log, in any
mode.

### The email templates

`Utils/email/mailer.ts` holds one HTML layout modelled on the template in the
Social-Media-App-Backend repo: a 600px white card on a grey page, a green header
band with the title and the project name, "Hello {name},", the block in the middle
(the 6-digit code in a green pill, or a "Choose a new password" button), the
expiry line, "If you did not ask for this...", "Best regards, Smart Food Rescue
Team", and a grey footer with the copyright line.

`renderVerificationEmail` and `renderResetPasswordEmail` both return the subject,
an HTML body and a plain-text body (for clients that block HTML). Tests read the
outbox instead of sending mail, so the code and the link in a test come from the
same template a user receives.

If an email does not arrive: check the backend terminal for the failure line,
then the SMTP password (Gmail needs a 16-character app password, not the account
password), then the port (`587` STARTTLS, `465` direct TLS), then spam.

## Live notifications

`GET /api/v1/notifications/stream` is a Server-Sent Events stream. Every
notification is written to MongoDB first and then published on an in-process
event bus (`Utils/notifications/bus.ts`), which pushes it to any open tab for
that user. The bell listens to the stream and keeps a slow unread-count poll as a
safety net, so a dropped connection falls back to the old behaviour instead of
losing notifications.

## Chat between the donor and the charity

Every request has its own short chat, so the two sides can confirm the pickup
time and the arrival without exchanging phone numbers.

- **REST**: `GET /api/v1/chats/:requestId` (oldest first, `before` + `limit` for
  older pages), `POST /api/v1/chats/:requestId`, `PATCH
  /api/v1/chats/:requestId/read`, and `GET /api/v1/chats/unread` for the badge.
- **Socket.io** on the same server and port (`/socket.io`). The client sends the
  session cookie, and the handshake is checked with the same JWT and session
  record the API uses. Each connection joins `user:<id>`, and `chat:join` adds
  `request:<id>` after the server checks that the user is one of the two sides of
  that request.
- **Events**: client sends `chat:join`, `chat:message`, `chat:read`,
  `chat:typing`; server pushes `chat:message`, `chat:unread`, `chat:read`,
  `chat:typing` and `chat:error`. A socket message gets an ack with `ok` and the
  saved message.
- **Storage**: `ChatMessage` in MongoDB (request, both sides, sender, body,
  `readAt`). Unread is `senderId != me` and no `readAt`, counted per request and
  returned with the request lists as `unreadMessages`.
- **When it is open**: messaging works while the request is `Pending`,
  `Accepted` or `PickedUp`. After `Delivered`, `Cancelled` or `Rejected` the
  history stays readable but no new messages are accepted.

### One instance or several

Without Redis the socket rooms and the notification bus live in the process
memory, which is enough for the local demo: one backend, one instance.

With `REDIS_URL` set, the app uses Redis pub/sub for notifications and the
`@socket.io/redis-adapter` for socket rooms, so a message sent to an instance
reaches a user connected to another one.

Redis is optional, and nothing about it can stop the server:

- **Subscribing** (`Utils/notifications/bus.ts`) calls
  `subscriber.subscribe(channel, listener)` with a real listener function, once,
  the way `node-redis` v4 expects. The older `subscribe(channel)` plus an
  `on("message")` handler is what crashed the process with
  `listener is not a function`.
- **Connecting** (`Utils/redis/redis.ts`) gives the first connection 5 seconds.
  If Redis is not there, the clients are closed and the app starts in memory
  mode. Later attempts are spaced 30 seconds apart, and the notification bridge
  retries on its own, so a Redis that comes up later is picked up without a
  restart.
- **Losing Redis** at runtime only prints one warning per problem. The
  `error`/`reconnecting` events on both clients have handlers, so nothing is
  unhandled, and the socket rooms and notifications continue in memory.
- **Process guards** (`Utils/process-guards.ts`) turn a Redis error that escapes
  as an `unhandledRejection` or `uncaughtException` into a warning, so the
  server keeps running. Errors from the app's own code keep their normal
  behaviour.

## Security notes

- **CORS** (`Utils/cors/cors.ts`) allows only the origins in `WHITELIST`, with
  `credentials: true` so the session cookies travel, `X-CSRF-Token` and
  `Accept-Language` in the preflight, and a 10 minute preflight cache. There is
  no `*` origin, because browsers reject credentials with a wildcard.
- **CSRF** (`Middlewares/csrf.middleware.ts`) is double submit: the `sfr_csrf`
  cookie must match the `x-csrf-token` header. Only the paths that work before a
  session exists skip it (`signup`, `login`, `forgot-password`,
  `reset-password`, `verify-email`). `refresh-token`, `logout` and
  `resend-verification` use cookies, so they are checked like every other write.
  Bearer requests (scripts, curl) skip it because they do not use cookies.
- **Gemini** sends the key in the `x-goog-api-key` header, not in the URL, so it
  does not end up in request logs or proxy logs.
- **Expiring donations** is the maintenance job's job (every 5 minutes), not
  something the list endpoints write on every read.

## Impact numbers

`GET /api/v1/impact/summary` (any signed-in role) builds every number from the
database: donations with `status: Completed` and a `completedAt`, grouped by
month, by food category and by charity, plus the average rating from delivered
requests. The frontend **Impact** page renders it directly, so nothing on that
screen is typed by hand.

## Cancellation reasons in the admin stats

`GET /api/v1/admin/stats` returns `cancellationReasons` as stable codes, not as
whatever the user typed:

```json
[{ "code": "DONOR_COULD_NOT_KEEP", "count": 7, "reason": "Donor could not keep it" },
 { "code": "OTHER", "count": 2, "reason": "asdf", "sample": "asdf" }]
```

- The cancellation reason itself is free text (3-300 characters), so
  `Utils/cancel-reasons.ts` groups it into eight codes: `DONOR_COULD_NOT_KEEP`,
  `FOOD_NO_LONGER_SAFE`, `PICKUP_TIME_MISMATCH`, `CHARITY_COULD_NOT_COLLECT`,
  `NO_LONGER_NEEDED`, `DUPLICATE_REQUEST`, `CHARITY_SELECTED`, `OTHER`.
- English and Arabic text is matched (Arabic is normalised first: tashkeel
  removed, alef/ya/ta-marbuta unified), so `الأكل اتلِف` and `الأكل اتلف` land on
  the same code.
- `reason` is the most common raw text inside that code, kept so an old client
  still renders something. `sample` is only on `OTHER` and shows what the user
  actually wrote (cut at 120 characters), so nothing is lost.
- The frontend translates the code; the backend never sends a sentence the UI
  has to display as-is.

## API docs

With the backend running:

- `http://localhost:3650/api-docs` - Swagger UI (served from a CDN, with a plain
  HTML fallback when the CDN is blocked)
- `http://localhost:3650/api-docs.json` - the OpenAPI 3 document

The document covers auth, users, donations, requests (including the pickup code
and rating), notifications, impact, admin and AI, with request bodies and the
error shape.

## Rate limits

`Utils/rate-limit/limiters.ts` holds one limiter per sensitive route: login 10
per 15 minutes, signup 10 per hour, token refresh 120 per 15 minutes, password
reset 5 per hour, email verification 15 per 15 minutes, AI 30 per minute. Every
limit answers `429` with a short message the frontend shows as-is.

## API

```
POST   /api/v1/auth/signup
POST   /api/v1/auth/login
POST   /api/v1/auth/refresh-token
POST   /api/v1/auth/verify-email               body: { email, code }
POST   /api/v1/auth/resend-verification        (signed in)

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
PATCH  /api/v1/requests/:requestId/pickup    (charity) body: { code }
PATCH  /api/v1/requests/:requestId/deliver   (charity)
PATCH  /api/v1/requests/:requestId/rate      (donor) body: { stars, comment? }
PATCH  /api/v1/requests/:requestId/cancel

GET    /api/v1/notifications
GET    /api/v1/notifications/unread
GET    /api/v1/notifications/stream           live Server-Sent Events stream
PATCH  /api/v1/notifications/mark-as-read/:notificationId
PATCH  /api/v1/notifications/mark-all-as-read
DELETE /api/v1/notifications/delete/:notificationId

GET    /api/v1/impact/summary                 meals, kg, charities, ratings

GET    /api-docs                              Swagger UI
GET    /api-docs.json                         OpenAPI document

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
  Modules/                     Auth, User, Donation, Request, Notifications, Impact, Admin, Ai
  docs/openapi.ts              OpenAPI 3 document, served at /api-docs
  Types/express.d.ts           req.user / req.decoded
  Utils/
    response/error.response.ts typed exceptions + global error handler
    security/                  hash.ts, token.ts (access + refresh per role), session.ts, email-verification.ts
    rate-limit/limiters.ts     one limiter per sensitive route
    notifications/             bus.ts (in-process event bus), send.notification.ts
    email/mailer.ts            SMTP: confirmation code + password reset link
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
npm test        # unit tests: rules, eligibility, request service, Gemini retry, geo,
                # pickup code, ratings, impact summary, email verification
npm run eval    # 30 labelled donations + 4 scenario cases against a distance baseline
```

`npm test` runs 101 tests and needs MongoDB on `127.0.0.1:27017`, using a
separate database (`smart_food_rescue_test`), so it never touches the demo data.

`npm run eval` prints the top-1 and top-3 hit rate of the rules engine next to a
distance-only baseline, the four scenario cases, and the matching time against
the 2-minute posting target.

## Numbers that are estimates

`Utils/constants/impact.ts` converts kg to meals with `MEALS_PER_KG = 2.5`. That
ratio is an educational estimate, not an official nutrition figure, and it is the
only place it is defined: the Impact page, the API and the admin dashboard all
read it from there. The platform does not certify food safety; expiry times are
set by the donor.
