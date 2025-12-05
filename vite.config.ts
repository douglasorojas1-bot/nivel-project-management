import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path, { dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const replHost =
  process.env.REPLIT_DEV_DOMAIN ||
  (process.env.REPL_SLUG && process.env.REPL_OWNER
    ? `${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co`
    : undefined);

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "client", "src"),
      "@shared": path.resolve(__dirname, "shared"),
      "@assets": path.resolve(__dirname, "attached_assets"),
    },
  },
  root: path.resolve(__dirname, "client"),
  build: {
    outDir: path.resolve(__dirname, "dist/public"),
    emptyOutDir: true,
  },
  // ⬇️ THIS IS THE NEW PART THAT FIXES THE WHITE SCREEN
  server: {
    host: "0.0.0.0",
    port: 5000,
    hmr: {
      clientPort: 443, // Forces the browser to use the secure Replit Proxy
      protocol: "wss",
      host: replHost,
    },
    allowedHosts: true,
  },
});
