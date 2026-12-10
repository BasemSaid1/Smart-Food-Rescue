import type { Server as SocketServer } from "socket.io";

// مرجع السيرفر عشان مسارات REST تقدر تبعت تحديث مباشر
// للسوكيتس المفتوحة بعد ما تحفظ رسالة
let server: SocketServer | null = null;

export const setIO = (io: SocketServer): void => {
  server = io;
};

export const getIO = (): SocketServer | null => server;
