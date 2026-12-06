import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { askGemini } from "../Utils/ai/gemini";
import { env } from "../Config/config.service";

const realFetch = globalThis.fetch;
let calls = 0;
let responses: Array<() => Promise<Response>> = [];

const jsonResponse = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

beforeEach(() => {
  calls = 0;
  responses = [];
  (env as { GEMINI_API_KEY?: string }).GEMINI_API_KEY = "test-key";

  globalThis.fetch = (async () => {
    calls += 1;
    const next = responses.shift();
    if (!next) throw new Error("no more stubbed responses");
    return next();
  }) as unknown as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = realFetch;
});

test("a temporary 503 is retried once and the second answer is used", async () => {
  responses = [
    async () => jsonResponse(503, { error: "unavailable" }),
    async () =>
      jsonResponse(200, {
        candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }],
      }),
  ];

  const result = await askGemini("prompt");

  assert.equal(result, '{"ok":true}');
  assert.equal(calls, 2);
});

test("a 400 from a bad key is not retried", async () => {
  responses = [async () => jsonResponse(400, { error: "API key not valid" })];

  const result = await askGemini("prompt");

  assert.equal(result, null);
  assert.equal(calls, 1);
});

test("two network failures fall back after the second attempt", async () => {
  responses = [
    async () => {
      throw new Error("socket hang up");
    },
    async () => {
      throw new Error("socket hang up");
    },
  ];

  const result = await askGemini("prompt");

  assert.equal(result, null);
  assert.equal(calls, 2);
});

test("without a key nothing is called", async () => {
  (env as { GEMINI_API_KEY?: string }).GEMINI_API_KEY = "";

  const result = await askGemini("prompt");

  assert.equal(result, null);
  assert.equal(calls, 0);
});
