// تجربة كاملة على السيرفر الشغال: تسجيل، موافقة الأدمن، تبرع بصورة، ترشيحات، طلب، قبول، استلام، تسليم
// التشغيل (والسيرفر شغال والأدمن موجود):
//   $env:ADMIN_EMAIL="..."; $env:ADMIN_PASSWORD="..."; node smoke.mjs
// اختياري: BASE=http://127.0.0.1:3650
const BASE = process.env.BASE ?? "http://127.0.0.1:3650";
const API = `${BASE}/api/v1`;
const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error("ADMIN_EMAIL و ADMIN_PASSWORD لازم يتحطوا");
  process.exit(1);
}

let passed = 0;
let failed = 0;

const check = (name, condition, detail = "") => {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${name} ${detail}`);
  }
};

// عميل بسيط بيحتفظ بالكوكيز زي المتصفح ويبعت CSRF
class Client {
  constructor(label) {
    this.label = label;
    this.cookies = new Map();
  }

  async call(method, path, { json, form } = {}) {
    const headers = {};
    if (this.cookies.size) {
      headers.cookie = [...this.cookies]
        .map(([k, v]) => `${k}=${v}`)
        .join("; ");
    }
    const csrf = this.cookies.get("sfr_csrf");
    if (csrf) headers["x-csrf-token"] = csrf;
    if (json !== undefined) headers["content-type"] = "application/json";

    const response = await fetch(`${API}${path}`, {
      method,
      headers,
      body: form ?? (json !== undefined ? JSON.stringify(json) : undefined),
    });

    for (const line of response.headers.getSetCookie?.() ?? []) {
      const [pair] = line.split(";");
      const index = pair.indexOf("=");
      const name = pair.slice(0, index).trim();
      const value = pair.slice(index + 1).trim();
      if (!value || /max-age=0|expires=thu, 01 jan 1970/i.test(line))
        this.cookies.delete(name);
      else this.cookies.set(name, value);
    }

    let body = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    return { status: response.status, body, data: body?.data };
  }
}

const stamp = Date.now();
const password = "Test@12345";
const donorEmail = `smoke.donor.${stamp}@example.com`;
const charityEmail = `smoke.charity.${stamp}@example.com`;

// صورة PNG حقيقية 1x1
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

const donationForm = (images) => {
  const now = Date.now();
  const form = new FormData();
  form.append("title", "Smoke test rice and chicken");
  form.append("description", "Cooked rice and grilled chicken from a buffet");
  form.append("category", "Cooked");
  form.append("tags", "rice,chicken");
  form.append("quantityKg", "5");
  form.append("pickupAddress", "Zagazig, Sharqia");
  form.append("lat", "30.5877");
  form.append("lng", "31.502");
  form.append("preparedAt", new Date(now - 2 * 3600e3).toISOString());
  form.append("storageType", "Frozen");
  form.append("availableFrom", new Date(now - 60e3).toISOString());
  form.append("expiresAt", new Date(now + 3 * 3600e3).toISOString());
  for (const [content, name, type] of images)
    form.append("images", new Blob([content], { type }), name);
  return form;
};

const run = async () => {
  const donor = new Client("donor");
  const charity = new Client("charity");
  const admin = new Client("admin");

  console.log("\n1) التسجيل");
  const s1 = await donor.call("POST", "/auth/signup", {
    json: {
      firstName: "Smoke",
      lastName: "Donor",
      email: donorEmail,
      password,
      confirmPassword: password,
      role: "Donor",
    },
  });
  check(
    "donor signs up",
    s1.status === 201,
    `status ${s1.status} ${JSON.stringify(s1.body)}`,
  );

  const s2 = await charity.call("POST", "/auth/signup", {
    json: {
      firstName: "Smoke",
      lastName: "Charity",
      email: charityEmail,
      password,
      confirmPassword: password,
      role: "Charity",
      organizationName: "Smoke Charity Org",
      capacityKg: 100,
      acceptedCategories: ["Cooked", "Bakery"],
      location: { lat: 30.5877, lng: 31.502 },
    },
  });
  check(
    "charity signs up",
    s2.status === 201,
    `status ${s2.status} ${JSON.stringify(s2.body)}`,
  );

  const dup = await donor.call("POST", "/auth/signup", {
    json: {
      firstName: "Smoke",
      lastName: "Donor",
      email: donorEmail,
      password,
      confirmPassword: password,
      role: "Donor",
    },
  });
  check("duplicate email is refused", dup.status >= 400 && dup.status < 500);

  console.log("\n2) تسجيل الدخول والجلسة");
  const bad = await donor.call("POST", "/auth/login", {
    json: { email: donorEmail, password: "wrong-password-1" },
  });
  check("wrong password gives 401", bad.status === 401, `status ${bad.status}`);

  const login = await donor.call("POST", "/auth/login", {
    json: { email: donorEmail, password },
  });
  check("donor logs in", login.status === 200);
  check(
    "tokens are NOT in the JSON",
    !JSON.stringify(login.body).includes("accessToken") &&
      !JSON.stringify(login.body).includes("refreshToken"),
  );
  check(
    "session cookies are set",
    ["sfr_access", "sfr_refresh", "sfr_csrf"].every((n) =>
      donor.cookies.has(n),
    ),
  );

  const profile = await donor.call("GET", "/users/profile");
  check("profile works with the cookie", profile.status === 200);

  console.log("\n3) الأدمن يوافق على الجمعية");
  const adminLogin = await admin.call("POST", "/auth/login", {
    json: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  check(
    "admin logs in",
    adminLogin.status === 200,
    `status ${adminLogin.status}`,
  );

  const users = await admin.call(
    "GET",
    `/admin/users?role=Charity&q=${encodeURIComponent(charityEmail)}`,
  );
  const charityUser = JSON.parse(JSON.stringify(users.data ?? {}));
  const found = (charityUser.users ?? []).find((u) => u.email === charityEmail);
  check(
    "admin finds the pending charity",
    Boolean(found),
    JSON.stringify(users.body)?.slice(0, 200),
  );

  const charityId = found?._id;
  const approve = await admin.call(
    "PATCH",
    `/admin/users/${charityId}/verification`,
    {
      json: { status: "Approved" },
    },
  );
  check(
    "admin approves the charity",
    approve.status === 200,
    `status ${approve.status}`,
  );

  console.log("\n4) التبرع والصور");
  const fake = await donor.call("POST", "/donations", {
    form: donationForm([
      ["<script>alert(1)</script>", "evil.html", "image/png"],
    ]),
  });
  check(
    "html disguised as png is refused",
    fake.status === 400,
    `status ${fake.status}`,
  );

  const created = await donor.call("POST", "/donations", {
    form: donationForm([[PNG, "photo.html", "image/png"]]),
  });
  check(
    "donation with a real image is created",
    created.status === 201,
    `status ${created.status} ${JSON.stringify(created.body)?.slice(0, 300)}`,
  );
  const donation = created.data?.donation;
  const donationId = donation?._id;
  const imagePath = donation?.images?.[0];
  check(
    "stored image has a .png extension, not .html",
    /\.png$/.test(imagePath ?? ""),
    imagePath,
  );

  if (imagePath) {
    const img = await fetch(`${BASE}/${imagePath}`);
    check("image is served", img.status === 200);
    check(
      "nosniff header is present",
      img.headers.get("x-content-type-options") === "nosniff",
    );
  }

  console.log("\n5) الترشيحات");
  const recs = await donor.call("POST", "/ai/recommendations", {
    json: { donationId },
  });
  check(
    "donor gets recommendations",
    recs.status === 200,
    `status ${recs.status}`,
  );
  check(
    "the approved charity is among them",
    JSON.stringify(recs.data ?? {}).includes(charityId ?? "no-id"),
  );

  await charity.call("POST", "/auth/login", {
    json: { email: charityEmail, password },
  });
  const browse = await charity.call("GET", "/ai/donations");
  check(
    "charity sees the donation in AI picks",
    browse.status === 200 &&
      JSON.stringify(browse.data ?? {}).includes(donationId ?? "no-id"),
    `status ${browse.status}`,
  );

  const detail = await charity.call("GET", `/donations/${donationId}`);
  check(
    "charity sees the donation images",
    detail.status === 200 && (detail.data?.donation?.images?.length ?? 0) === 1,
  );

  console.log("\n6) الطلب ودورة التسليم");
  const request = await charity.call("POST", "/requests", {
    json: { donationId, note: "smoke" },
  });
  check(
    "charity creates a request",
    request.status === 201,
    `status ${request.status} ${JSON.stringify(request.body)?.slice(0, 200)}`,
  );
  const requestId = request.data?.request?._id;

  const again = await charity.call("POST", "/requests", {
    json: { donationId },
  });
  check(
    "a duplicate request is refused",
    again.status >= 400 && again.status < 500,
    `status ${again.status}`,
  );

  // الإشعار بيتبعت في الخلفية، فنستنى لحظة
  await new Promise((resolve) => setTimeout(resolve, 800));
  const unread = await donor.call("GET", "/notifications/unread");
  check(
    "donor got a notification",
    unread.status === 200 && unread.data?.unread >= 1,
    JSON.stringify(unread.body),
  );

  const wrongRole = await charity.call(
    "PATCH",
    `/requests/${requestId}/accept`,
  );
  check(
    "a charity cannot accept its own request",
    wrongRole.status === 403 || wrongRole.status === 401,
    `status ${wrongRole.status}`,
  );

  const accept = await donor.call("PATCH", `/requests/${requestId}/accept`, {
    json: {},
  });
  check(
    "donor accepts",
    accept.status === 200,
    `status ${accept.status} ${JSON.stringify(accept.body)?.slice(0, 200)}`,
  );

  const pickup = await charity.call("PATCH", `/requests/${requestId}/pickup`, {
    json: {},
  });
  check(
    "charity marks pickup",
    pickup.status === 200,
    `status ${pickup.status}`,
  );

  const deliver = await charity.call(
    "PATCH",
    `/requests/${requestId}/deliver`,
    { json: {} },
  );
  check(
    "charity marks delivered",
    deliver.status === 200,
    `status ${deliver.status}`,
  );
  check("request is Delivered", deliver.data?.request?.status === "Delivered");

  const final = await donor.call("GET", `/donations/${donationId}`);
  check(
    "donation is Completed",
    final.data?.donation?.status === "Completed",
    final.data?.donation?.status,
  );

  console.log("\n7) تسجيل الخروج");
  const out = await donor.call("POST", "/auth/logout", { json: {} });
  check("logout works", out.status === 200);
  const after = await donor.call("GET", "/users/profile");
  check(
    "the session is closed after logout",
    after.status === 401,
    `status ${after.status}`,
  );
};

run()
  .catch((error) => {
    failed += 1;
    console.error("\nالسكريبت وقع:", error);
  })
  .finally(() => {
    console.log(`\nالنتيجة: ${passed} نجح، ${failed} فشل`);
    process.exit(failed ? 1 : 0);
  });
