import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin, type ProxyOptions } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const proofEntry = fileURLToPath(new URL("./src/proof/KitchenSink.tsx", import.meta.url));

function proofSheet(): Plugin {
  const virtualId = "virtual:proof-sheet";
  const resolvedId = "\0" + virtualId;
  let serving = false;

  return {
    name: "newspapper:proof-sheet",
    config(_config, { command }) {
      serving = command === "serve";
    },
    resolveId(id) {
      return id === virtualId ? resolvedId : null;
    },
    load(id) {
      if (id !== resolvedId) return null;
      return serving ? `export { default } from ${JSON.stringify(proofEntry)};` : "export default null;\n";
    },
  };
}

const base = process.env.NEWSPAPPER_BASE ?? "/";

function devProxy(): Record<string, ProxyOptions> {
  const api = `http://localhost:${process.env.PORT ?? 3001}`;
  const prefix = base.replace(/\/+$/, "");
  const proxy: Record<string, ProxyOptions> = {};
  for (const path of ["/api", "/output", "/uploads", "/assets"]) {
    proxy[`${prefix}${path}`] = {
      target: api,
      rewrite: (url) => url.slice(prefix.length),
    };
  }
  return proxy;
}

export default defineConfig({
  base,
  plugins: [react(), tailwindcss(), proofSheet()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  build: {
    assetsDir: "_bundle",
  },
  server: {
    port: 4321,
    strictPort: true,
    proxy: devProxy(),
  },
});
