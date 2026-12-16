import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const { API_PORT = "8003" } = loadEnv(mode, process.cwd(), "API_PORT");
  return {
    plugins: [react()],
    server: {
      port: 5175,
      proxy: { "/api": `http://127.0.0.1:${API_PORT}` },
    },
  };
});
