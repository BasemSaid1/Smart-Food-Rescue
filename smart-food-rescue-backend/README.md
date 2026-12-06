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
| Donor | create / update / delete own donations, see incoming requests, accept or reject, get AI charity matches |
| Charity | browse available food (list + map + filters), request a donation, mark picked up / delivered, get AI donation picks |
| Admin | platform stats, users list, block / unblock, all donations, all requests |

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
| charity1@sfr.local | Charity |
| charity2@sfr.local | Charity |

Password for all seeded accounts: `Passw0rd!23`.

## Email confirmation

Signup sends a 6 digit OTP. If `EMAIL_USERNAME` / `EMAIL_PASSWORD` are empty in `Config/dev.env`, nothing is sent and the OTP is printed in the backend terminal:

```
[confirmEmail] SMTP not configured - OTP for you@mail.com: 123456
```

To send real mail, fill the Gmail address and an app password in `Config/dev.env`.

## AI recommendations

`POST /api/v1/ai/recommendations` (donor, for one donation) and `GET /api/v1/ai/donations` (charity) rank matches and return a score plus a short reason.

* If `GEMINI_API_KEY` is set, the ranking comes from Gemini and `source` is `"gemini"`.
* If it is empty or the call fails, the built-in rule engine is used and `source` is `"rules"`.

The rule engine scores distance, expiry urgency and capacity. The response also carries `baseline`, the plain distance-based ranking, so the two can be compared.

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
GET    /api/v1/admin/users
PATCH  /api/v1/admin/users/:userId/block
PATCH  /api/v1/admin/users/:userId/unblock
GET    /api/v1/admin/donations
GET    /api/v1/admin/requests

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

## Numbers that are estimates

`Utils/constants/impact.ts` converts kg to meals with `MEALS_PER_KG = 2.5`. That ratio is an educational estimate, not an official nutrition figure, and it is the only place it is defined. The platform does not certify food safety; expiry times are set by the donor.
