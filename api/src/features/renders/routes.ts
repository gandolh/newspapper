import type { FastifyPluginAsyncZod } from "@fastify/type-provider-zod";
import { basename, join, resolve, sep } from "node:path";
import { existsSync, readdirSync } from "node:fs";
import {
  latestRender,
  latestRenders,
  outputRoot as outputRootDir,
  THUMB_FILE,
  type LatestRender,
} from "@newspapper/core";
import { db } from "../../lib/db.js";
import { renderQuerySchema, renderSummaryListSchema } from "./schemas.js";

const outputRoot = outputRootDir();

const SLIDE_FILE = /^slide-\d+\.jpg$/i;

interface RenderSummary {
  id: number;
  postId: number;
  slideCount: number;
  optimized: boolean;
  current: boolean;
  createdAt: string;
  files: string[];
  thumb: string | null;
}

function slideFiles(outputDir: string): string[] {
  const dir = resolve(outputDir);
  if (dir !== outputRoot && !dir.startsWith(outputRoot + sep)) return [];
  if (!existsSync(dir)) return [];
  const name = basename(dir);
  return readdirSync(dir)
    .filter((f) => SLIDE_FILE.test(f))
    .sort()
    .map((f) => `/output/${name}/${f}`);
}

function thumbFile(outputDir: string): string | null {
  const dir = resolve(outputDir);
  if (dir !== outputRoot && !dir.startsWith(outputRoot + sep)) return null;
  return existsSync(join(dir, THUMB_FILE)) ? `/output/${basename(dir)}/${THUMB_FILE}` : null;
}

function toSummary(render: LatestRender): RenderSummary {
  const files = slideFiles(render.outputDir);
  return {
    id: render.id,
    postId: render.postId,
    slideCount: render.slideCount,
    optimized: render.optimized,
    current: render.current,
    createdAt: render.createdAt,
    files,
    thumb: thumbFile(render.outputDir) ?? files[0] ?? null,
  };
}

export const rendersRoutes: FastifyPluginAsyncZod = async (fastify) => {
  fastify.get(
    "/api/renders",
    { schema: { querystring: renderQuerySchema, response: { 200: renderSummaryListSchema } } },
    async (req, reply) => {
      const { postId } = req.query;

      if (postId !== undefined) {
        const render = latestRender(db(), postId);
        return reply.send(render ? [toSummary(render)] : []);
      }

      return reply.send(latestRenders(db()).map(toSummary));
    },
  );
};
