import { defineConfig } from "vite";
const api = "http://" + (process.env.API_HOST || "127.0.0.1") + ":18081";
const proxy = {
  "/api": api,
  "/stream": {
    target: api,
    ws: true,
    changeOrigin: true,
    rewriteWsOrigin: true,
  },
  "/lab": {
    target: "http://" + (process.env.ML_HOST || "127.0.0.1") + ":18083",
    rewrite: (p) => p.slice(4),
  },
};
export default defineConfig({ server: { proxy }, preview: { proxy } });
