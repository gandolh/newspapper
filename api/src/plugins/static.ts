import { join } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import staticPlugin from "@fastify/static";
import { fontsDir, outputRoot, uiDistDir } from "@newspapper/core";
import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";

const serveFiles: FastifyPluginAsync = async (fastify) => {
  await fastify.register(staticPlugin, {
    root: fontsDir(),
    prefix: "/assets/fonts/",
    decorateReply: false,
  });

  await fastify.register(staticPlugin, {
    root: outputRoot(),
    prefix: "/output/",
    decorateReply: false,
  });

  const uiDist = uiDistDir();
  if (!existsSync(uiDist)) {
    fastify.setNotFoundHandler(async (_req, reply) => reply.status(404).send({ error: "Not found" }));
    return;
  }

  await fastify.register(staticPlugin, {
    root: uiDist,
    prefix: "/",
    decorateReply: false,
    wildcard: false,
  });

  fastify.setNotFoundHandler(async (req, reply) => {
    if (!req.url.startsWith("/api/")) {
      const urlPath = (req.url.split("?")[0] ?? "").replace(/\/$/, "") || "/";
      const routeFile = join(uiDist, urlPath, "index.html");
      if (existsSync(routeFile)) {
        const html = readFileSync(routeFile, "utf8");
        return reply.type("text/html").send(html);
      }
      const rootIndex = join(uiDist, "index.html");
      if (existsSync(rootIndex)) {
        const html = readFileSync(rootIndex, "utf8");
        return reply.type("text/html").send(html);
      }
      return reply.status(404).send({ error: "Not found" });
    }
    return reply.status(404).send({ error: "Not found" });
  });
};

export const staticFiles = fp(serveFiles, { name: "static" });
