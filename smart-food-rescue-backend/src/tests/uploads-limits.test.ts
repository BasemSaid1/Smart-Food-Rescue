import { test, after } from "node:test";
import assert from "node:assert/strict";
import express, { Express, Request, Response } from "express";
import { rm } from "node:fs/promises";
import { resolve } from "node:path";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import {
  localFileUpload,
  uploadErrorHandler,
  uploadLimits,
} from "../Utils/multer/local.multer";
import {
  cleanupUploadsOnFailure,
  verifyUploadedImages,
} from "../Utils/multer/image-signature";
import { globalErrorHandler } from "../Utils/response/error.response";

// نفس سلسلة الرفع اللي على مسار إنشاء التبرع بالظبط
const FOLDER = "round8-test";
const uploadDir = resolve("./uploads", FOLDER);

const app: Express = express();

app.post(
  "/upload",
  cleanupUploadsOnFailure,
  localFileUpload({
    validation: uploadLimits.donationImages.mimetypes,
    maxSizeMB: uploadLimits.donationImages.maxSizeMB,
    maxFiles: uploadLimits.donationImages.maxFiles,
    folder: FOLDER,
  }).array("images", uploadLimits.donationImages.maxFiles),
  uploadErrorHandler,
  verifyUploadedImages,
  (req: Request, res: Response) => {
    const files = (req.files ?? []) as Express.Multer.File[];
    res.status(200).json({
      count: files.length,
      files: files.map((file) => file.finalPath),
    });
  },
);

app.use(globalErrorHandler);

const png = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0,
]);

let server: Server | null = null;
const created: string[] = [];

const baseUrl = async (): Promise<string> => {
  if (!server) {
    server = app.listen(0);
    await new Promise<void>((done) => server?.once("listening", () => done()));
  }

  const { port } = server.address() as AddressInfo;
  return `http://127.0.0.1:${port}`;
};

const post = async (
  files: Array<{ name: string; type: string; bytes: Buffer }>,
): Promise<{ status: number; body: { message?: string; count?: number; files?: string[] } }> => {
  const form = new FormData();

  for (const file of files) {
    const bytes = new Uint8Array(file.bytes);
    form.append("images", new File([bytes], file.name, { type: file.type }));
  }

  const response = await fetch(`${await baseUrl()}/upload`, {
    method: "POST",
    body: form,
  });

  const body = (await response.json()) as {
    message?: string;
    count?: number;
    files?: string[];
  };

  for (const path of body.files ?? []) created.push(path);

  return { status: response.status, body };
};

after(async () => {
  // closeAllConnections قبل close: الـ fetch بيسيب socket مفتوح (keep-alive)،
  // وserver.close لوحده بيستنى لحد ما يقفل
  server?.closeAllConnections();
  await new Promise<void>((done) => (server ? server.close(() => done()) : done()));
  await rm(uploadDir, { recursive: true, force: true });
});

test("three valid images are accepted", async () => {
  const { status, body } = await post(
    Array.from({ length: 3 }, (_, index) => ({
      name: `photo-${index}.png`,
      type: "image/png",
      bytes: png,
    })),
  );

  assert.equal(status, 200);
  assert.equal(body.count, 3);
});

test("a fourth image is refused on the server, not only in the browser", async () => {
  const { status, body } = await post(
    Array.from({ length: 4 }, (_, index) => ({
      name: `photo-${index}.png`,
      type: "image/png",
      bytes: png,
    })),
  );

  assert.equal(status, 400);
  assert.match(body.message ?? "", /at most 3 images/);
});

test("a file type outside PNG/JPG/WEBP is refused", async () => {
  const { status, body } = await post([
    { name: "notes.html", type: "text/html", bytes: Buffer.from("<html></html>") },
  ]);

  assert.equal(status, 400);
  assert.match(body.message ?? "", /Invalid file format/);
});

test("a file that claims to be an image but is not is refused", async () => {
  const { status, body } = await post([
    {
      name: "fake.png",
      type: "image/png",
      bytes: Buffer.from("<html><script>alert(1)</script></html>"),
    },
  ]);

  assert.equal(status, 400);
  assert.match(body.message ?? "", /not a valid PNG, JPG or WEBP image/);
});

test("an image over 5 MB is refused with a clear message", async () => {
  const tooBig = Buffer.alloc(6 * 1024 * 1024, 1);
  png.copy(tooBig);

  const { status, body } = await post([
    { name: "big.png", type: "image/png", bytes: tooBig },
  ]);

  assert.equal(status, 400);
  assert.match(body.message ?? "", /5 MB or smaller/);
});

test("an empty image is refused", async () => {
  const { status, body } = await post([
    { name: "empty.png", type: "image/png", bytes: Buffer.alloc(0) },
  ]);

  assert.equal(status, 400);
  assert.match(body.message ?? "", /not a valid PNG, JPG or WEBP image/);
});

test("an upload error carries no file path from the server", async () => {
  const { body } = await post([
    { name: "notes.html", type: "text/html", bytes: Buffer.from("<html></html>") },
  ]);

  assert.equal(JSON.stringify(body).includes("uploads/"), false);
});
