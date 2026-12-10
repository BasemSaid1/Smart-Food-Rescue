import { test } from "node:test";
import assert from "node:assert/strict";
import { parseLang, translate } from "../Utils/i18n/messages";
import { localizeBody } from "../Middlewares/localize.middleware";

// لغة الواجهة بتيجي من الهيدر اللي الفرونت بيبعته
test("the language header picks Arabic only when it asks for it", () => {
  assert.equal(parseLang("ar"), "ar");
  assert.equal(parseLang("ar-EG,ar;q=0.9"), "ar");
  assert.equal(parseLang("en-US,en;q=0.9"), "en");
  assert.equal(parseLang(undefined), "en");
  assert.equal(parseLang(""), "en");
});

test("known messages are translated and unknown ones stay in English", () => {
  assert.equal(translate("Donation Not Found", "ar"), "التبرع غير موجود");
  assert.equal(translate("Donation Not Found", "en"), "Donation Not Found");
  assert.equal(
    translate("Something nobody translated yet", "ar"),
    "Something nobody translated yet",
  );
});

test("messages with values keep the value when translated", () => {
  const arabic = translate("We sent a 6-digit code to basem@test.local", "ar");

  assert.match(arabic, /basem@test\.local/);
  assert.notEqual(arabic, "We sent a 6-digit code to basem@test.local");
});

test("a response body is localized, including validation issues", () => {
  const body = localizeBody(
    {
      status: "fail",
      message: "Validation Error",
      cause: [
        {
          key: "body",
          issues: [{ message: "Invalid ID format", path: ["donationId"] }],
        },
      ],
    },
    "ar",
  ) as {
    message: string;
    cause: Array<{ issues: Array<{ message: string; path: string[] }> }>;
  };

  assert.equal(body.message, "بيانات غير صحيحة");
  assert.equal(body.cause[0]?.issues[0]?.message, "صيغة المعرّف غير صحيحة");
  assert.deepEqual(body.cause[0]?.issues[0]?.path, ["donationId"]);
});
