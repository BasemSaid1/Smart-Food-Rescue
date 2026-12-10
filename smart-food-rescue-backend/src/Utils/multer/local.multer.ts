import { Request } from "express";
import multer, { FileFilterCallback, StorageEngine } from "multer";
import { existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { BadRequestsExceptions } from "../response/error.response";
import { extensionForMime } from "./image-signature";

export const fileValidation = {
  images: ["image/png", "image/jpg", "image/jpeg", "image/webp"],
  videos: ["video/mp4", "video/mpeg", "video/jpeg", "video/mj2"],
  audios: ["audio/3gpp2", "audio/aac", "audio/aacp", "audio/mp3"],
  documents: [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
} as const;

export const uploadDir = resolve("./uploads");

// حدود الرفع المستخدمة في المسارات، في مكان واحد عشان تتختبر وتتغير بأمان
export const uploadLimits = {
  donationImages: {
    mimetypes: fileValidation.images,
    maxSizeMB: 5,
    maxFiles: 3,
  },
  // صور إثبات الاستلام
  deliveryProof: {
    mimetypes: fileValidation.images,
    maxSizeMB: 5,
    maxFiles: 3,
  },
} as const;

export const localFileUpload = ({
  validation = fileValidation.images,
  maxSizeMB = 5,
  folder = "general",
}: {
  validation?: readonly string[];
  maxSizeMB?: number;
  folder?: string;
} = {}) => {
  const storage: StorageEngine = multer.diskStorage({
    destination: (_req: Request, _file: Express.Multer.File, cb): void => {
      const destPath = resolve(uploadDir, folder);

      if (!existsSync(destPath)) {
        mkdirSync(destPath, {
          recursive: true,
        });
      }

      cb(null, destPath);
    },

    filename: (_req: Request, file: Express.Multer.File, cb): void => {
      // الامتداد من نوع الملف المسموح، مش من originalname
      const ext = `.${extensionForMime[file.mimetype] ?? "bin"}`;
      const fileName = `${Date.now()}_${randomUUID()}${ext}`;

      file.finalPath = `uploads/${folder}/${fileName}`;

      cb(null, fileName);
    },
  });

  const fileFilter = (
    _req: Request,
    file: Express.Multer.File,
    cb: FileFilterCallback,
  ): void => {
    if (!validation.includes(file.mimetype)) {
      return cb(
        new BadRequestsExceptions(`Invalid file format: ${file.mimetype}`),
      );
    }

    cb(null, true);
  };

  return multer({
    storage,
    fileFilter,
    limits: {
      fileSize: maxSizeMB * 1024 * 1024,
      files: 5,
    },
  });
};
