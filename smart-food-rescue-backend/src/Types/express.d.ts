import { HUserDocument } from "../DB/Models/user.model";
import { ITokenPayload } from "../Utils/security/token";

declare global {
  namespace Express {
    interface Request {
      user?: HUserDocument;
      decoded?: ITokenPayload;
      // التوكن جه من كوكي ولا من هيدر Authorization
      authSource?: "cookie" | "bearer" | "none";
    }

    namespace Multer {
      interface File {
        finalPath: string;
      }
    }
  }
}

export {};
