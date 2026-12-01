import { constants } from "node:os";
import { closeBrowser } from "@newspapper/core";
import closeWithGrace from "close-with-grace";
import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";

let app: Awaited<ReturnType<typeof buildApp>>;
let port: number;
try {
  const config = loadConfig();
  port = config.port;
  app = await buildApp(config, {
    readerRefreshMinutes: config.readerRefreshMinutes,
    server: {
      logger: true,
      trustProxy: ["loopback", ...config.trustedProxies],
      connectionTimeout: 35_000,
      requestTimeout: 60_000,
      keepAliveTimeout: 125_000,
    },
  });
} catch (err) {
  console.error(`Startup failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}

closeWithGrace({ delay: 10_000, logger: app.log }, async ({ signal, err }) => {
  if (err) app.log.error({ err }, "closing after an uncaught error");
  else app.log.info(`closing on ${signal ?? "exit"}`);
  await app.close();
  await closeBrowser();
  if (signal !== undefined) process.exit(128 + (constants.signals[signal as NodeJS.Signals] ?? 0));
});

try {
  await app.listen({ port, host: "0.0.0.0" });
  console.log(`API server listening on http://localhost:${port}`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
