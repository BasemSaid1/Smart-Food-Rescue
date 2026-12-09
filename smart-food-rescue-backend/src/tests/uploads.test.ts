import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  writeFileSync,
  existsSync,
  utimesSync,
  mkdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  detectImageKind,
  extensionForMime,
  removeOrphanUploads,
  verifyUploadedImages,
} from "../Utils/multer/image-signature";
import type { Request, Response } from "express";

const png = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
]);
const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
const webp = Buffer.concat([
  Buffer.from("RIFF"),
  Buffer.from([0, 0, 0, 0]),
  Buffer.from("WEBP"),
]);

test("real PNG, JPG and WEBP signatures are recognised", () => {
  assert.equal(detectImageKind(png), "png");
  assert.equal(detectImageKind(jpg), "jpg");
  assert.equal(detectImageKind(webp), "webp");
});

test("html, svg and empty content are not images", () => {
  assert.equal(
    detectImageKind(Buffer.from("<html><script>alert(1)</script>")),
    null,
  );
  assert.equal(
    detectImageKind(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>")),
    null,
  );
  assert.equal(detectImageKind(Buffer.alloc(0)), null);
});

test("the extension comes from the mime type, never from the file name", () => {
  assert.equal(extensionForMime["image/jpeg"], "jpg");
  assert.equal(extensionForMime["text/html"], undefined);
});

test("a file whose bytes do not match its claimed type is refused", async () => {
  const dir = mkdtempSync(join(tmpdir(), "sfr-"));
  const fake = join(dir, "fake.png");
  const good = join(dir, "good.png");
  writeFileSync(fake, "<html><script>alert(1)</script></html>");
  writeFileSync(good, png);

  const run = (file: string) =>
    new Promise<unknown>((resolve) =>
      verifyUploadedImages(
        {
          files: [{ path: file, mimetype: "image/png", originalname: "x.png" }],
        } as unknown as Request,
        {} as Response,
        (error?: unknown) => resolve(error),
      ),
    );

  assert.ok(await run(fake));
  assert.equal(await run(good), undefined);
});

test("orphan uploads are removed, referenced and recent ones are kept", async () => {
  const cwd = process.cwd();
  const dir = mkdtempSync(join(tmpdir(), "sfr-orphan-"));
  process.chdir(dir);
  try {
    mkdirSync("uploads/donations", { recursive: true });
    const old = new Date(Date.now() - 3 * 60 * 60 * 1000);
    for (const name of ["orphan.png", "used.png"]) {
      writeFileSync(`uploads/donations/${name}`, png);
      utimesSync(`uploads/donations/${name}`, old, old);
    }
    writeFileSync("uploads/donations/new.png", png);

    const removed = await removeOrphanUploads("donations", async (path) =>
      path.endsWith("used.png"),
    );

    assert.equal(removed, 1);
    assert.equal(existsSync("uploads/donations/orphan.png"), false);
    assert.equal(existsSync("uploads/donations/used.png"), true);
    assert.equal(existsSync("uploads/donations/new.png"), true);
  } finally {
    process.chdir(cwd);
  }
});
