# Smart Food Rescue

Graduation project: a platform that connects food donors (restaurants, bakeries, hotels, individuals) with charities that collect surplus food and deliver it to beneficiaries.

Two folders:

```
smart-food-rescue-backend/    Node + TypeScript + Express + MongoDB API
smart-food-rescue-frontend/   React + TypeScript + Vite + Tailwind app
```

The backend follows the same structure and code style as `Social-Media-App-Backend`.

## Backend structure

```
src/
  index.ts                     entry point -> bootstrap()
  app.controller.ts            express app, helmet/cors/rate limit, routes, error handler
  Config/config.service.ts     env object, reads Config/dev.env
  DB/connection.ts             mongoose connection
  DB/Models/                   user, donation, request, notification
  Middlewares/                 validation.middleware, authentication.middleware
  Modules/
    Auth/                      index, controller, service, dto, validation
    User/
    Donation/
    Request/
    Notifications/
    Admin/
    Ai/
  Types/express.d.ts           req.user / req.decoded
  Utils/
    response/error.response.ts typed exceptions + global error handler
    security/                  hash.ts, token.ts (access + refresh per role)
    enums/                     user.enum.ts, donation.enum.ts
    events/                    email.events.ts, notification.events.ts
    email/                     send.email.ts, verify.email.template.ts
    multer/local.multer.ts     image uploads to ./uploads
    geo/distance.ts            haversine distance
    ai/                        gemini.ts (optional), rules.ts (fallback)
    notifications/             send.notification.ts
    constants/impact.ts        kg -> meals estimate
  seed.ts                      demo accounts + sample donations
```

Every module follows the same five files: `index.ts`, `<name>.controller.ts`, `<name>.service.ts`, `<name>.dto.ts`, `<name>.validation.ts`. Controllers build a `Router`, attach `validation(...)` and the service handler. Services are classes with arrow-function handlers exported as `export default new XService()`. Responses are `{ status, message, data }` and errors are thrown as typed exceptions.

## Roles

| Role | Can do |
| --- | --- |
| Donor | create / update / delete own donations, see incoming requests, accept or reject, get AI charity matches, ask Gemini to read a donation description |
| Charity | browse available food (list + map + filters), request a donation, mark picked up / delivered, get AI donation picks. Requesting and AI picks need admin approval first |
| Admin | platform stats, users list, block / unblock, approve or reject charity accounts, all donations, all requests |

Tokens: access + refresh, each role has its own signature in `Config/dev.env`.

## Run it

### 1. MongoDB

Local MongoDB must be running on `mongodb://127.0.0.1:27017`.

### 2. Backend

```bash
cd smart-food-rescue-backend
npm install
npm run seed        # creates demo accounts + sample donations
npm run dev         # http://localhost:3650
```

`npm run seed` prints the demo accounts and the password (`Passw0rd!23` by default, override with `SEED_PASSWORD`).

### 3. Frontend

```bash
cd smart-food-rescue-frontend
npm install
npm run dev         # http://localhost:5173
```

`smart-food-rescue-frontend/.env` already points to `http://localhost:3650/api/v1`.

### 4. Sign in

| Email | Role |
| --- | --- |
| admin@sfr.local | Admin |
| donor1@sfr.local | Donor |
| donor2@sfr.local | Donor |
| charity1@sfr.local | Charity (approved, accepts Cooked / Bakery / Produce / Canned) |
| charity2@sfr.local | Charity (approved, accepts Bakery / Produce / Dairy / Canned) |
| charity3@sfr.local | Charity (waiting for admin approval, for the verification demo) |

Password for all seeded accounts: `Passw0rd!23`.

## Email confirmation

Signup sends a 6 digit OTP. If `EMAIL_USERNAME` / `EMAIL_PASSWORD` are empty in `Config/dev.env`, nothing is sent and the OTP is printed in the backend terminal:

```
[confirmEmail] SMTP not configured - OTP for you@mail.com: 123456
```

To send real mail, fill the Gmail address and an app password in `Config/dev.env`.

## Eligibility and the rules engine

Every donation carries `preparedAt` (when the food was cooked or packed) and
`storageType` (`Ambient`, `Chilled`, `Frozen`). Every charity carries
`acceptedCategories`.

Before any ranking, `Utils/ai/eligibility.ts` removes a donation when it:

* has expired, or
* has a pickup window (`preparedAt` to `expiresAt`) longer than the estimate for
  its storage type, or
* is a food category the charity does not accept.

The remaining candidates are scored out of 100: distance 45, capacity 20,
urgency 15, category fit 20 (`Utils/ai/rules.ts`). The response keeps the removed
donations in `rejected`, with the reason for each one.

The storage limits (`Utils/constants/safety.ts`: Ambient 4h, Chilled 24h,
Frozen 72h) are **educational estimates for the project, not a food safety
certificate**. The donor still sets the expiry time, and the UI says so on every
screen that shows a limit.

## AI recommendations

`POST /api/v1/ai/recommendations` (donor, for one donation) and
`GET /api/v1/ai/donations` (charity) rank matches and return a score plus a
short reason.

* The rules engine always produces the score and the order. Gemini never adds or
  removes a candidate and never changes the score.
* When `GEMINI_API_KEY` is set, Gemini gets the real factors (distance,
  capacity, remaining time, accepted categories, eligibility result) and returns
  a written reason per candidate plus the donation category and tags. Then
  `source` is `"gemini"`.
* When the key is empty or the call fails, the rules reasons are returned and
  `source` is `"rules"`.

`POST /api/v1/ai/classify` (donor) reads a free-text description and returns a
category and tags for the donor to review before publishing. Without a working
Gemini key it returns `source: "unavailable"` and the form keeps the donor's own
category.

## API

```
POST   /api/v1/auth/signup
PATCH  /api/v1/auth/confirmEmail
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

## Request lifecycle

```
Pending -> Accepted -> PickedUp -> Delivered
   |           |
   +-----------+--> Rejected / Cancelled
```

Accepting one request sets the donation to `Reserved` and rejects the other pending requests on the same donation. Delivering sets the donation to `Completed` and fills `completedAt`. Every step is appended to `request.timeline` with a timestamp and the user who did it.

## Tests and evaluation

```bash
npm test        # unit tests: rules, request service, Gemini retry, geo lookup
npm run eval    # 30 labelled donations + 4 scenario cases against a distance baseline
```

`npm test` needs MongoDB on `127.0.0.1:27017` and uses a separate database
(`smart_food_rescue_test`), so it never touches the demo data.

`npm run eval` prints the top-1 and top-3 hit rate of the rules engine next to a
distance-only baseline, the four scenario cases, and the matching time against
the 2-minute posting target.

## Geospatial lookup

Donations carry a GeoJSON point (`geo`) next to `location`, with a `2dsphere`
index. `GET /api/v1/ai/donations` finds the nearest candidates with `$geoNear`
and then ranks them with the rules engine; `distanceInKm` (Haversine) is still
used for the score and for display. `npm run seed` backfills `geo` for older
donations.

## Numbers that are estimates

`Utils/constants/impact.ts` converts kg to meals with `MEALS_PER_KG = 2.5`. That ratio is an educational estimate, not an official nutrition figure, and it is the only place it is defined. The platform does not certify food safety; expiry times are set by the donor.
