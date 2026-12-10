import { Server as HttpServer } from "node:http";
import { Server as SocketServer, Socket } from "socket.io";
import { corsOptions } from "../Utils/cors/cors";
import { ACCESS_COOKIE, parseCookies } from "../Utils/security/cookies";
import { decodeTokenValue } from "../Utils/security/token";
import { RoleEnum } from "../Utils/enums/user.enum";
import {
  getRedisClients,
  loadOptionalModule,
  messageOf,
  warnOnce,
} from "../Utils/redis/redis";
import { IChatSocketData, registerChatSocket } from "./chat.socket";
import { setIO } from "./io.registry";

interface IRedisAdapterModule {
  createAdapter: (pub: unknown, sub: unknown) => unknown;
}

// التوكن: من auth.token في الهاندشيك (سكربتات)، أو Bearer، أو كوكي الجلسة
const tokenFromHandshake = (socket: Socket): string | undefined => {
  const auth = socket.handshake.auth as { token?: unknown } | undefined;

  if (typeof auth?.token === "string" && auth.token)
    return auth.token.replace(/^Bearer\s+/i, "");

  const header = socket.handshake.headers.authorization;

  if (typeof header === "string") {
    const [bearer, token] = header.split(" ");
    if (bearer === "Bearer" && token) return token;
  }

  return parseCookies(socket.handshake.headers.cookie)[ACCESS_COOKIE];
};

// اتصال جديد أو اتصال رجع بعد انقطاع لحظي.
// مع connectionStateRecovery السوكيت بيرجع بنفس الغرف والرسايل اللي فاتته،
// بس io.use مش بيتنفذ تاني و socket.data بيفضل فاضي. لو سيبناها كده أي
// chat:message بعد الرجوع بيرمي خطأ. بنقفل الاتصال عشان العميل يعمل
// handshake جديد بالتوكن، بدل ما الشات يفضل بايظ لحد ما يقفل الصفحة.
export const handleConnection = (
  io: SocketServer,
  socket: Socket,
): void => {
  const data = socket.data as Partial<IChatSocketData>;

  if (!data?.userId || !data?.role) {
    socket.disconnect(true);
    return;
  }

  registerChatSocket(io, socket);
};

export const createSocketServer = async (
  server: HttpServer,
): Promise<SocketServer> => {
  const io = new SocketServer(server, {
    path: "/socket.io",
    // نفس أصول الـ CORS وقائمة الأصول المسموحة، والكوكيز مطلوبة
    cors: corsOptions,
    maxHttpBufferSize: 1e5,
    // لو الاتصال قطع لحظة، العميل بيرجع يلاقي غرفه زي ما هي
    connectionStateRecovery: {},
  });

  // Redis adapter بيخلي الرسايل توصل للغرف على كل الـ instances.
  // من غيره الغرف في الذاكرة، وده كفاية على instance واحدة.
  try {
    const clients = await getRedisClients();

    if (clients) {
      const adapter = loadOptionalModule<IRedisAdapterModule>(
        "@socket.io/redis-adapter",
      );

      if (adapter?.createAdapter) {
        io.adapter(
          adapter.createAdapter(clients.pub, clients.sub) as Parameters<
            SocketServer["adapter"]
          >[0],
        );
        console.log("[socket] redis adapter is on");
      } else {
        warnOnce(
          "adapter-missing",
          "[socket] REDIS_URL is set but @socket.io/redis-adapter is not installed, single instance only",
        );
      }
    }
  } catch (error) {
    // الأداپتر اختياري: لو فشل بنكمل بغرف في الذاكرة على instance واحدة
    warnOnce(
      "adapter",
      "[socket] redis adapter could not start, staying on one instance:",
      messageOf(error),
    );
  }

  // المصادقة بنفس توكن الجلسة الحالي (JWT + session في الداتابيز)
  io.use(async (socket, next) => {
    try {
      const { user } = await decodeTokenValue({
        token: tokenFromHandshake(socket),
      });

      socket.data.userId = user._id.toString();
      socket.data.role = user.role as RoleEnum;

      next();
    } catch (error) {
      next(new Error(error instanceof Error ? error.message : "Not authorized"));
    }
  });

  io.on("connection", (socket) => {
    handleConnection(io, socket);
  });

  setIO(io);

  return io;
};
