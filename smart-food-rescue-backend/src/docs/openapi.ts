// OpenAPI 3.0 وصف للـ API كله. بيتقدم من /api-docs (واجهة Swagger)
// و /api-docs.json (الملف نفسه) عشان أي حد يقدر يجرّب الـ endpoints.
// الأمان: كوكيز HttpOnly (جلسة) أو Bearer token.

const errorResponse = {
  description: "Error",
  content: {
    "application/json": {
      schema: {
        type: "object",
        properties: {
          status: { type: "string", example: "fail" },
          message: { type: "string" },
        },
      },
    },
  },
};

const jsonBody = (schema: Record<string, unknown>) => ({
  required: true,
  content: { "application/json": { schema } },
});

const jsonAnswer = (description: string) => ({
  description,
  content: {
    "application/json": {
      schema: {
        type: "object",
        properties: {
          status: { type: "string", example: "success" },
          message: { type: "string" },
          data: { type: "object" },
        },
      },
    },
  },
});

const point = {
  type: "object",
  required: ["lat", "lng"],
  properties: {
    lat: { type: "number", example: 30.0511 },
    lng: { type: "number", example: 31.3656 },
  },
};

const error = { 400: errorResponse, 401: errorResponse, 403: errorResponse };

export const openApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "Smart Food Rescue API",
    version: "1.1.0",
    description:
      "Surplus food donations, charity matching, pickups and impact numbers. " +
      "Auth is a session cookie (HttpOnly) set by /auth/login; scripts can send " +
      "`Authorization: Bearer <accessToken>` instead.",
  },
  servers: [{ url: "/api/v1", description: "Same origin (Vite proxy in dev)" }],
  tags: [
    { name: "Auth" },
    { name: "Users" },
    { name: "Donations" },
    { name: "Requests" },
    { name: "Notifications" },
    { name: "AI" },
    { name: "Impact" },
    { name: "Admin" },
    { name: "Chat" },
  ],
  components: {
    securitySchemes: {
      cookieAuth: { type: "apiKey", in: "cookie", name: "sfr_access" },
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
    schemas: {
      Point: point,
      Error: {
        type: "object",
        properties: { status: { type: "string" }, message: { type: "string" } },
      },
      User: {
        type: "object",
        properties: {
          _id: { type: "string" },
          firstName: { type: "string" },
          lastName: { type: "string" },
          email: { type: "string", format: "email" },
          role: { type: "string", enum: ["Donor", "Charity", "Admin"] },
          phone: { type: "string" },
          address: { type: "string" },
          organizationName: { type: "string" },
          capacityKg: { type: "number" },
          acceptedCategories: {
            type: "array",
            items: {
              type: "string",
              enum: ["Cooked", "Bakery", "Produce", "Dairy", "Canned", "Other"],
            },
          },
          verificationStatus: {
            type: "string",
            enum: ["Pending", "Approved", "Rejected"],
          },
          location: point,
          confirmedAt: { type: "string", format: "date-time" },
        },
      },
      Donation: {
        type: "object",
        properties: {
          _id: { type: "string" },
          title: { type: "string" },
          description: { type: "string" },
          category: {
            type: "string",
            enum: ["Cooked", "Bakery", "Produce", "Dairy", "Canned", "Other"],
          },
          categorySource: { type: "string", enum: ["Donor", "Gemini"] },
          tags: { type: "array", items: { type: "string" } },
          quantityKg: { type: "number" },
          meals: { type: "number", readOnly: true },
          pickupAddress: { type: "string" },
          location: point,
          preparedAt: { type: "string", format: "date-time" },
          availableFrom: { type: "string", format: "date-time" },
          expiresAt: { type: "string", format: "date-time" },
          storageType: { type: "string", enum: ["Ambient", "Chilled", "Frozen"] },
          images: { type: "array", items: { type: "string" } },
          status: {
            type: "string",
            enum: ["Available", "Reserved", "Completed", "Expired", "Cancelled"],
          },
          distanceKm: { type: "number", readOnly: true },
        },
      },
      Request: {
        type: "object",
        properties: {
          _id: { type: "string" },
          donationId: { type: "string" },
          charityId: { type: "string" },
          donorId: { type: "string" },
          status: {
            type: "string",
            enum: [
              "Pending",
              "Accepted",
              "Rejected",
              "PickedUp",
              "Delivered",
              "Cancelled",
            ],
          },
          note: { type: "string" },
          pickupCode: {
            type: "string",
            readOnly: true,
            description: "Returned to the donor only",
          },
          pickupConfirmedAt: { type: "string", format: "date-time" },
          rating: {
            type: "object",
            properties: {
              stars: { type: "integer", minimum: 1, maximum: 5 },
              comment: { type: "string" },
              at: { type: "string", format: "date-time" },
            },
          },
          distanceKm: { type: "number", readOnly: true },
          timeline: {
            type: "array",
            items: {
              type: "object",
              properties: {
                status: { type: "string" },
                at: { type: "string", format: "date-time" },
              },
            },
          },
        },
      },
      Notification: {
        type: "object",
        properties: {
          _id: { type: "string" },
          type: { type: "string" },
          title: { type: "string" },
          body: { type: "string" },
          readAt: { type: "string", format: "date-time" },
          createdAt: { type: "string", format: "date-time" },
        },
      },
    },
  },
  security: [{ cookieAuth: [] }, { bearerAuth: [] }],
  paths: {
    "/auth/signup": {
      post: {
        tags: ["Auth"],
        summary: "Create a donor or charity account",
        security: [],
        requestBody: jsonBody({
          type: "object",
          required: [
            "firstName",
            "lastName",
            "email",
            "password",
            "confirmPassword",
            "role",
          ],
          properties: {
            firstName: { type: "string" },
            lastName: { type: "string" },
            email: { type: "string", format: "email" },
            password: { type: "string", minLength: 8 },
            confirmPassword: { type: "string", minLength: 8 },
            role: { type: "string", enum: ["Donor", "Charity"] },
            phone: { type: "string" },
            address: { type: "string" },
            organizationName: { type: "string" },
            registrationNumber: { type: "string" },
            capacityKg: { type: "number" },
            acceptedCategories: {
              type: "array",
              items: { type: "string" },
            },
            location: point,
          },
        }),
        responses: {
          201: jsonAnswer(
            "Account created. `data.verification.code` is present in DEVELOPMENT when SMTP is not configured",
          ),
          409: errorResponse,
        },
      },
    },
    "/auth/verify-email": {
      post: {
        tags: ["Auth"],
        summary: "Confirm an email with the 6-digit code",
        security: [],
        requestBody: jsonBody({
          type: "object",
          required: ["email", "code"],
          properties: {
            email: { type: "string", format: "email" },
            code: { type: "string", example: "123456" },
          },
        }),
        responses: { 200: jsonAnswer("Email verified"), 400: errorResponse },
      },
    },
    "/auth/resend-verification": {
      post: {
        tags: ["Auth"],
        summary: "Send a new confirmation code to the signed-in account",
        responses: { 200: jsonAnswer("Code sent"), 401: errorResponse },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Sign in and set the session cookies",
        security: [],
        requestBody: jsonBody({
          type: "object",
          required: ["email", "password"],
          properties: {
            email: { type: "string", format: "email" },
            password: { type: "string" },
          },
        }),
        responses: { 200: jsonAnswer("Signed in"), 401: errorResponse },
      },
    },
    "/auth/refresh-token": {
      post: {
        tags: ["Auth"],
        summary: "Rotate the refresh token",
        responses: { 200: jsonAnswer("Rotated"), 401: errorResponse },
      },
    },
    "/auth/logout": {
      post: {
        tags: ["Auth"],
        summary: "Revoke the session and clear cookies",
        responses: { 200: jsonAnswer("Signed out") },
      },
    },
    "/auth/forgot-password": {
      post: {
        tags: ["Auth"],
        summary: "Start a password reset",
        security: [],
        requestBody: jsonBody({
          type: "object",
          required: ["email"],
          properties: { email: { type: "string", format: "email" } },
        }),
        responses: { 200: jsonAnswer("Reset link generated") },
      },
    },
    "/auth/reset-password": {
      post: {
        tags: ["Auth"],
        summary: "Finish a password reset with the token",
        security: [],
        requestBody: jsonBody({
          type: "object",
          required: ["token", "password", "confirmPassword"],
          properties: {
            token: { type: "string" },
            password: { type: "string" },
            confirmPassword: { type: "string" },
          },
        }),
        responses: { 200: jsonAnswer("Password reset"), 400: errorResponse },
      },
    },
    "/users/profile": {
      get: {
        tags: ["Users"],
        summary: "Current account",
        responses: { 200: jsonAnswer("Profile"), ...error },
      },
      patch: {
        tags: ["Users"],
        summary: "Update profile, location, capacity and accepted categories",
        requestBody: jsonBody({
          type: "object",
          properties: {
            firstName: { type: "string" },
            lastName: { type: "string" },
            phone: { type: "string" },
            address: { type: "string" },
            organizationName: { type: "string" },
            registrationNumber: { type: "string" },
            capacityKg: { type: "number" },
            acceptedCategories: { type: "array", items: { type: "string" } },
            location: point,
          },
        }),
        responses: { 200: jsonAnswer("Profile updated"), ...error },
      },
    },
    "/users/charities": {
      get: {
        tags: ["Users"],
        summary: "List charities",
        parameters: [
          { in: "query", name: "q", schema: { type: "string" } },
          { in: "query", name: "page", schema: { type: "integer" } },
          { in: "query", name: "limit", schema: { type: "integer" } },
        ],
        responses: { 200: jsonAnswer("Charities"), ...error },
      },
    },
    "/donations": {
      get: {
        tags: ["Donations"],
        summary: "Available donations (distance + eligibility for charities)",
        parameters: [
          { in: "query", name: "q", schema: { type: "string" } },
          { in: "query", name: "category", schema: { type: "string" } },
          { in: "query", name: "storageType", schema: { type: "string" } },
          { in: "query", name: "lat", schema: { type: "number" } },
          { in: "query", name: "lng", schema: { type: "number" } },
          { in: "query", name: "radiusKm", schema: { type: "number" } },
          { in: "query", name: "page", schema: { type: "integer" } },
          { in: "query", name: "limit", schema: { type: "integer" } },
        ],
        responses: { 200: jsonAnswer("Donations"), ...error },
      },
      post: {
        tags: ["Donations"],
        summary: "Publish a donation (donor)",
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                required: [
                  "title",
                  "category",
                  "quantityKg",
                  "pickupAddress",
                  "lat",
                  "lng",
                  "preparedAt",
                  "availableFrom",
                  "expiresAt",
                ],
                properties: {
                  title: { type: "string" },
                  description: { type: "string" },
                  category: { type: "string" },
                  tags: { type: "string", description: "comma separated" },
                  quantityKg: { type: "number" },
                  pickupAddress: { type: "string" },
                  lat: { type: "number" },
                  lng: { type: "number" },
                  preparedAt: { type: "string", format: "date-time" },
                  storageType: { type: "string" },
                  availableFrom: { type: "string", format: "date-time" },
                  expiresAt: { type: "string", format: "date-time" },
                  images: {
                    type: "array",
                    items: { type: "string", format: "binary" },
                    description: "Up to 3 photos (PNG/JPG/WEBP, 5 MB each)",
                  },
                },
              },
            },
          },
        },
        responses: { 201: jsonAnswer("Donation created"), ...error },
      },
    },
    "/donations/my": {
      get: {
        tags: ["Donations"],
        summary: "My donations (donor)",
        responses: { 200: jsonAnswer("Donations"), ...error },
      },
    },
    "/donations/{donationId}/cancel": {
      patch: {
        tags: ["Donations"],
        summary: "Cancel an available donation with a reason (donor)",
        parameters: [
          {
            in: "path",
            name: "donationId",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: jsonBody({
          type: "object",
          required: ["reason"],
          properties: {
            reason: { type: "string", minLength: 3, maxLength: 300 },
          },
        }),
        responses: { 200: jsonAnswer("Donation cancelled"), ...error },
      },
    },
    "/donations/{donationId}": {
      get: {
        tags: ["Donations"],
        summary: "One donation (with eligibility and distance for a charity)",
        parameters: [
          {
            in: "path",
            name: "donationId",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { 200: jsonAnswer("Donation"), 404: errorResponse },
      },
      patch: {
        tags: ["Donations"],
        summary: "Update a donation (owner, while available)",
        parameters: [
          {
            in: "path",
            name: "donationId",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { 200: jsonAnswer("Updated"), ...error },
      },
      delete: {
        tags: ["Donations"],
        summary: "Cancel a donation (owner)",
        parameters: [
          {
            in: "path",
            name: "donationId",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { 200: jsonAnswer("Cancelled"), ...error },
      },
    },
    "/requests": {
      post: {
        tags: ["Requests"],
        summary: "Request a donation (approved charity)",
        requestBody: jsonBody({
          type: "object",
          required: ["donationId"],
          properties: {
            donationId: { type: "string" },
            note: { type: "string" },
          },
        }),
        responses: { 201: jsonAnswer("Request created"), ...error },
      },
    },
    "/requests/my": {
      get: {
        tags: ["Requests"],
        summary: "My requests (charity), with distance",
        responses: { 200: jsonAnswer("Requests"), ...error },
      },
    },
    "/requests/incoming": {
      get: {
        tags: ["Requests"],
        summary: "Incoming requests (donor), with the pickup code",
        responses: { 200: jsonAnswer("Requests"), ...error },
      },
    },
    "/requests/{requestId}": {
      get: {
        tags: ["Requests"],
        summary: "One request",
        parameters: [
          {
            in: "path",
            name: "requestId",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { 200: jsonAnswer("Request"), 404: errorResponse },
      },
    },
    "/requests/{requestId}/accept": {
      patch: {
        tags: ["Requests"],
        summary: "Accept a request (donor) and get the 4-digit pickup code",
        parameters: [
          {
            in: "path",
            name: "requestId",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { 200: jsonAnswer("Accepted + pickupCode"), ...error },
      },
    },
    "/requests/{requestId}/reject": {
      patch: {
        tags: ["Requests"],
        summary: "Reject a request (donor)",
        parameters: [
          {
            in: "path",
            name: "requestId",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { 200: jsonAnswer("Rejected"), ...error },
      },
    },
    "/requests/{requestId}/pickup": {
      patch: {
        tags: ["Requests"],
        summary: "Confirm the pickup with the code from the donor (charity)",
        parameters: [
          {
            in: "path",
            name: "requestId",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: jsonBody({
          type: "object",
          required: ["code"],
          properties: { code: { type: "string", example: "4821" } },
        }),
        responses: {
          ...error,
          200: jsonAnswer("Picked up"),
          400: jsonAnswer("Wrong code"),
        },
      },
    },
    "/requests/{requestId}/deliver": {
      patch: {
        tags: ["Requests"],
        summary: "Mark delivered (charity)",
        parameters: [
          {
            in: "path",
            name: "requestId",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { 200: jsonAnswer("Delivered"), ...error },
      },
    },
    "/requests/{requestId}/rate": {
      patch: {
        tags: ["Requests"],
        summary: "Rate the charity after delivery (donor, once)",
        parameters: [
          {
            in: "path",
            name: "requestId",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: jsonBody({
          type: "object",
          required: ["stars"],
          properties: {
            stars: { type: "integer", minimum: 1, maximum: 5 },
            comment: { type: "string", maxLength: 300 },
          },
        }),
        responses: { 200: jsonAnswer("Rated"), ...error },
      },
    },
    "/requests/{requestId}/cancel": {
      patch: {
        tags: ["Requests"],
        summary: "Cancel a pending or accepted request with a reason",
        parameters: [
          {
            in: "path",
            name: "requestId",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: jsonBody({
          type: "object",
          required: ["reason"],
          properties: {
            reason: { type: "string", minLength: 3, maxLength: 300 },
          },
        }),
        responses: { 200: jsonAnswer("Cancelled"), ...error },
      },
    },
    "/requests/{requestId}/schedule": {
      patch: {
        tags: ["Requests"],
        summary: "Charity schedules the pickup time for an accepted request",
        parameters: [
          {
            in: "path",
            name: "requestId",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: jsonBody({
          type: "object",
          required: ["scheduledAt", "windowMinutes"],
          properties: {
            scheduledAt: { type: "string", format: "date-time" },
            windowMinutes: { type: "integer", minimum: 15, maximum: 240 },
            note: { type: "string", maxLength: 300 },
          },
        }),
        responses: { 200: jsonAnswer("Pickup scheduled"), ...error },
      },
    },
    "/requests/{requestId}/schedule/confirm": {
      patch: {
        tags: ["Requests"],
        summary: "Donor confirms the pickup time the charity proposed",
        parameters: [
          {
            in: "path",
            name: "requestId",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { 200: jsonAnswer("Pickup confirmed"), ...error },
      },
    },
    "/requests/{requestId}/proof": {
      post: {
        tags: ["Requests"],
        summary: "Upload proof of delivery photos (charity)",
        parameters: [
          {
            in: "path",
            name: "requestId",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                required: ["photos"],
                properties: {
                  photos: {
                    type: "array",
                    items: { type: "string", format: "binary" },
                  },
                  note: { type: "string", maxLength: 300 },
                },
              },
            },
          },
        },
        responses: { 200: jsonAnswer("Proof saved"), ...error },
      },
    },

    "/notifications": {
      get: {
        tags: ["Notifications"],
        summary: "Notifications, newest first",
        responses: { 200: jsonAnswer("Notifications"), ...error },
      },
    },
    "/notifications/unread": {
      get: {
        tags: ["Notifications"],
        summary: "Unread count",
        responses: { 200: jsonAnswer("{ unread }"), ...error },
      },
    },
    "/notifications/stream": {
      get: {
        tags: ["Notifications"],
        summary: "Server-Sent Events stream of new notifications",
        description:
          "`text/event-stream`. Emits `event: notification` with the notification JSON, " +
          "and a comment ping every 25 seconds. The browser falls back to polling if it drops.",
        responses: {
          200: { description: "Event stream (text/event-stream)" },
          401: errorResponse,
        },
      },
    },
    "/notifications/mark-all-as-read": {
      patch: {
        tags: ["Notifications"],
        summary: "Mark everything as read",
        responses: { 200: jsonAnswer("Done"), ...error },
      },
    },
    "/notifications/mark-as-read/{notificationId}": {
      patch: {
        tags: ["Notifications"],
        summary: "Mark one as read",
        parameters: [
          {
            in: "path",
            name: "notificationId",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { 200: jsonAnswer("Done"), ...error },
      },
    },
    "/ai/classify": {
      post: {
        tags: ["AI"],
        summary: "Read a donation description and suggest a category + tags",
        requestBody: jsonBody({
          type: "object",
          required: ["description"],
          properties: {
            title: { type: "string" },
            description: { type: "string", minLength: 10 },
          },
        }),
        responses: { 200: jsonAnswer("Classification or source: unavailable") },
      },
    },
    "/ai/recommendations": {
      post: {
        tags: ["AI"],
        summary: "Rank charities for one donation (donor)",
        requestBody: jsonBody({
          type: "object",
          required: ["donationId"],
          properties: { donationId: { type: "string" } },
        }),
        responses: { 200: jsonAnswer("Ranked charities"), ...error },
      },
    },
    "/ai/donations": {
      get: {
        tags: ["AI"],
        summary: "Rank donations for the signed-in charity",
        responses: {
          200: jsonAnswer(
            "Ranked donations; `needsLocation: true` when the charity has no location",
          ),
          ...error,
        },
      },
    },
    "/impact/summary": {
      get: {
        tags: ["Impact"],
        summary: "Impact numbers from delivered donations",
        responses: {
          200: jsonAnswer(
            "totals, monthly series, per-category kg, top charities, average rating",
          ),
          ...error,
        },
      },
    },
    "/admin/stats": {
      get: {
        tags: ["Admin"],
        summary: "Dashboard stats",
        responses: { 200: jsonAnswer("Stats"), ...error },
      },
    },
    "/admin/users": {
      get: {
        tags: ["Admin"],
        summary: "Users with filters",
        parameters: [
          { in: "query", name: "role", schema: { type: "string" } },
          { in: "query", name: "q", schema: { type: "string" } },
          {
            in: "query",
            name: "verificationStatus",
            schema: { type: "string" },
          },
        ],
        responses: { 200: jsonAnswer("Users"), ...error },
      },
    },
    "/admin/users/{userId}/verification": {
      patch: {
        tags: ["Admin"],
        summary: "Approve or reject a charity",
        parameters: [
          {
            in: "path",
            name: "userId",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: jsonBody({
          type: "object",
          required: ["status"],
          properties: {
            status: { type: "string", enum: ["Approved", "Rejected"] },
            note: { type: "string" },
          },
        }),
        responses: { 200: jsonAnswer("Updated"), ...error },
      },
    },
    "/admin/users/{userId}/block": {
      patch: {
        tags: ["Admin"],
        summary: "Block a user",
        parameters: [
          {
            in: "path",
            name: "userId",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { 200: jsonAnswer("Blocked"), ...error },
      },
    },
    "/admin/users/{userId}/unblock": {
      patch: {
        tags: ["Admin"],
        summary: "Unblock a user",
        parameters: [
          {
            in: "path",
            name: "userId",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { 200: jsonAnswer("Unblocked"), ...error },
      },
    },
    "/admin/donations": {
      get: {
        tags: ["Admin"],
        summary: "All donations",
        responses: { 200: jsonAnswer("Donations"), ...error },
      },
    },
    "/admin/requests": {
      get: {
        tags: ["Admin"],
        summary: "All requests",
        responses: { 200: jsonAnswer("Requests"), ...error },
      },
    },
    "/admin/audit": {
      get: {
        tags: ["Admin"],
        summary: "Audit log of sensitive actions, newest first",
        parameters: [
          {
            in: "query",
            name: "action",
            schema: { type: "string" },
          },
          {
            in: "query",
            name: "entityType",
            schema: { type: "string", enum: ["User", "Donation", "Request", "CharityNeed"] },
          },
          { in: "query", name: "page", schema: { type: "integer", minimum: 1 } },
          {
            in: "query",
            name: "limit",
            schema: { type: "integer", minimum: 1, maximum: 100 },
          },
        ],
        responses: { 200: jsonAnswer("Audit logs"), ...error },
      },
    },
    "/chats/{requestId}": {
      get: {
        tags: ["Chat"],
        summary: "Messages of one request, oldest first",
        parameters: [
          {
            in: "path",
            name: "requestId",
            required: true,
            schema: { type: "string" },
          },
          {
            in: "query",
            name: "before",
            schema: { type: "string", format: "date-time" },
          },
          {
            in: "query",
            name: "limit",
            schema: { type: "integer", minimum: 1, maximum: 50 },
          },
        ],
        responses: { 200: jsonAnswer("Messages and the unread count"), ...error },
      },
      post: {
        tags: ["Chat"],
        summary: "Send a message on the request (donor or charity only)",
        parameters: [
          {
            in: "path",
            name: "requestId",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: jsonBody({
          type: "object",
          required: ["body"],
          properties: {
            body: { type: "string", minLength: 1, maxLength: 1000 },
          },
        }),
        responses: { 201: jsonAnswer("Message sent"), ...error },
      },
    },
    "/chats/{requestId}/read": {
      patch: {
        tags: ["Chat"],
        summary: "Mark the other side's messages on this request as read",
        parameters: [
          {
            in: "path",
            name: "requestId",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { 200: jsonAnswer("Marked as read"), ...error },
      },
    },
    "/chats/unread": {
      get: {
        tags: ["Chat"],
        summary: "Unread message count for every request of the user",
        responses: { 200: jsonAnswer("Unread count per request"), ...error },
      },
    },
    "/needs": {
      get: {
        tags: ["Needs"],
        summary: "The signed-in charity need profile",
        responses: { 200: jsonAnswer("Need profile"), ...error },
      },
      put: {
        tags: ["Needs"],
        summary: "Create or update the charity need profile used in matching",
        requestBody: jsonBody({
          type: "object",
          properties: {
            foodTypes: {
              type: "array",
              items: {
                type: "string",
                enum: ["Cooked", "Bakery", "Produce", "Dairy", "Canned", "Other"],
              },
            },
            targetKgPerWeek: { type: "number", minimum: 0 },
            areas: { type: "array", items: { type: "string" } },
            dailyCapacityKg: { type: "number", minimum: 0 },
            notes: { type: "string", maxLength: 300 },
            isActive: { type: "boolean" },
          },
        }),
        responses: { 200: jsonAnswer("Need profile saved"), ...error },
      },
    },
  },
} as const;
