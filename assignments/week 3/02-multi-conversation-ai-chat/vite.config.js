import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const { TUTOR_API_URL = "http://127.0.0.1:8084" } = loadEnv(mode, process.cwd(), "TUTOR_API_URL");
  const proxy = { "/api": TUTOR_API_URL };

  return {
    plugins: [react()],
    server: { port: 5176, proxy },
    preview: { port: 4176, proxy },
  };
});
