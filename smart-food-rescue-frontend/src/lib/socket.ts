import { io, type Socket } from "socket.io-client";
import { API_ORIGIN } from "./api";

// اتصال واحد للصفحة كلها: الشات بيستخدمه للرسايل اللحظية
let socket: Socket | null = null;

export const getChatSocket = (): Socket => {
  if (!socket) {
    socket = io(API_ORIGIN || undefined, {
      path: "/socket.io",
      // المصادقة بكوكي الجلسة نفسه، مش بتوكن في الـ JS
      withCredentials: true,
      autoConnect: false,
      transports: ["websocket", "polling"],
    });
  }

  return socket;
};
