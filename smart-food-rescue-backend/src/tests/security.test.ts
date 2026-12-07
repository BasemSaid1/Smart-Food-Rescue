import { test } from "node:test";
import assert from "node:assert/strict";
import { escapeRegex } from "../Utils/security/escape-regex";
import { isWeakSecret } from "../Utils/security/weak-secret";
import { parseCookies } from "../Utils/security/cookies";

test("escapeRegex turns regex symbols into plain text", () => {
  const pattern = new RegExp(escapeRegex("rice (cooked) + chicken.*"), "i");

  assert.equal(pattern.test("Rice (Cooked) + Chicken.*"), true);
  assert.equal(pattern.test("rice cooked chicken"), false);
});

test("escapeRegex does not throw on a lone parenthesis or bracket", () => {
  assert.doesNotThrow(() => new RegExp(escapeRegex("(")));
  assert.doesNotThrow(() => new RegExp(escapeRegex("[a-")));
});

test("weak JWT secrets are detected", () => {
  assert.equal(isWeakSecret(undefined), true);
  assert.equal(isWeakSecret("short"), true);
  assert.equal(
    isWeakSecret("change_me_access_donor_secret_aaaaaaaaaaaaaaaa"),
    true,
  );
  assert.equal(isWeakSecret("k9Fq2LxR7vTn4YbH8sWc1ZpD6mJe3UaG5oQi0NtV"), false);
});

test("parseCookies survives a malformed percent value", () => {
  const cookies = parseCookies("a=1; bad=%E0%A4%A; sfr_access=token123");

  assert.equal(cookies.a, "1");
  assert.equal(cookies.bad, "%E0%A4%A");
  assert.equal(cookies.sfr_access, "token123");
});
