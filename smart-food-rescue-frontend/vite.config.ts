import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// الفرونت والـ API على نفس الأصل في التطوير، عشان كوكيز الجلسة
// تبقى SameSite=Lax من غير مشاكل CORS
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:3650",
        changeOrigin: false,
      },
      "/uploads": {
        target: "http://localhost:3650",
        changeOrigin: false,
      },
      // شات الطلبات: socket.io على نفس الباك إند (websocket)
      "/socket.io": {
        target: "http://localhost:3650",
        changeOrigin: false,
        ws: true,
      },
    },
  },
});
