import { HUserDocument } from "../DB/Models/user.model";
import { ITokenPayload } from "../Utils/security/token";
import { Lang } from "../Utils/i18n/messages";

declare global {
  namespace Express {
    interface Request {
      user?: HUserDocument;
      decoded?: ITokenPayload;
      // التوكن جه من كوكي ولا من هيدر Authorization
      authSource?: "cookie" | "bearer" | "none";
      // لغة الواجهة اللي الطلب جاي بيها (Accept-Language)
      lang?: Lang;
    }

    namespace Multer {
      interface File {
        finalPath: string;
      }
    }
  }
}

export {};
