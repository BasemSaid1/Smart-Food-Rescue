import { open, unlink, readdir, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { Request, Response, NextFunction } from "express";
import { BadRequestsExceptions } from "../response/error.response";

export type ImageKind = "png" | "jpg" | "webp";

// الامتداد بيتحدد من نوع الملف، مش من اسم الملف اللي المستخدم بعته
export const extensionForMime: Record<string, ImageKind> = {
  "image/png": "png",
  "image/jpg": "jpg",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

// بيقرأ أول بايتات الملف ويرجّع نوع الصورة الحقيقي أو null
export const detectImageKind = (head: Buffer): ImageKind | null => {
  if (
    head.length >= 8 &&
    head
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  )
    return "png";

  if (
    head.length >= 3 &&
    head[0] === 0xff &&
    head[1] === 0xd8 &&
    head[2] === 0xff
  )
    return "jpg";

  if (
    head.length >= 12 &&
    head.subarray(0, 4).toString("ascii") === "RIFF" &&
    head.subarray(8, 12).toString("ascii") === "WEBP"
  )
    return "webp";

  return null;
};

const readHead = async (path: string): Promise<Buffer> => {
  const handle = await open(path, "r");
  try {
    const buffer = Buffer.alloc(16);
    const { bytesRead } = await handle.read(buffer, 0, 16, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
};

export const removeFiles = async (paths: string[]): Promise<void> => {
  await Promise.all(paths.map((path) => unlink(path).catch(() => undefined)));
};

const uploadedFiles = (req: Request): Express.Multer.File[] => {
  const files = req.files;
  return Array.isArray(files) ? files : [];
};

// 1) لو الطلب فشل لأي سبب (validation، إنشاء التبرع، ...) نمسح الصور اللي اترفعت
export const cleanupUploadsOnFailure = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  res.on("close", () => {
    if (res.statusCode < 400 && res.writableFinished) return;
    void removeFiles(uploadedFiles(req).map((file) => file.path));
  });
  next();
};

// 2) نتحقق من محتوى الملف الفعلي، ولو مش صورة حقيقية نرفض الطلب كله
// (الملف الفاضي كمان بيترفض: مفيش بصمة صورة في أول بايتات)
export const verifyUploadedImages = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    for (const file of uploadedFiles(req)) {
      const claimed = extensionForMime[file.mimetype];
      const actual = detectImageKind(await readHead(file.path));

      if (!actual || actual !== claimed) {
        throw new BadRequestsExceptions(
          `${file.originalname}: file content is not a valid PNG, JPG or WEBP image`,
        );
      }
    }
    next();
  } catch (error) {
    // الـ cleanup بيمسح الملفات لما الرد يتبعت
    next(error);
  }
};

// 3) مسح دوري للملفات اللي مفيش تبرع بيشاور عليها (مثلًا السيرفر وقع في النص)
export const removeOrphanUploads = async (
  folder: string,
  isReferenced: (publicPath: string) => Promise<boolean>,
  olderThanMs = 60 * 60 * 1000,
): Promise<number> => {
  const dir = resolve("./uploads", folder);
  let removed = 0;

  let names: string[];
  try {
    names = await readdir(dir);
  } catch {
    return 0;
  }

  for (const name of names) {
    const full = join(dir, name);
    const info = await stat(full).catch(() => null);
    if (!info?.isFile() || Date.now() - info.mtimeMs < olderThanMs) continue;

    if (!(await isReferenced(`uploads/${folder}/${name}`))) {
      await unlink(full).catch(() => undefined);
      removed += 1;
    }
  }

  return removed;
};
