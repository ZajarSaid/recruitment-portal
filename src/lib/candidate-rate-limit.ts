import "server-only";

import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { headers } from "next/headers";

import { prisma } from "./db";
import { env } from "./env";
import { rateLimit } from "./rate-limit";

const WINDOW_MS = 60_000;
let nextCleanup = 0;

async function allow(key: string, limit: number) {
  if (!env.isProduction) return rateLimit(key, limit, WINDOW_MS).ok;

  const now = Date.now();
  if (now >= nextCleanup) {
    nextCleanup = now + WINDOW_MS;
    await prisma.candidateRateLimit.deleteMany({ where: { expiresAt: { lte: new Date(now) } } });
  }

  const window = Math.floor(now / WINDOW_MS);
  const bucket = createHash("sha256").update(`${window}:${key}`).digest("hex");
  const expiresAt = new Date((window + 1) * WINDOW_MS);
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`
      INSERT INTO CandidateRateLimit (\`key\`, count, expiresAt) VALUES (${bucket}, 1, ${expiresAt})
      ON DUPLICATE KEY UPDATE count = LEAST(count + 1, ${limit + 1})
    `;
    const entry = await tx.candidateRateLimit.findUniqueOrThrow({ where: { key: bucket } });
    return entry.count <= limit;
  });
}

export async function candidateRequestAllowed(kind: string, key: string, limit: number) {
  const header = process.env.CANDIDATE_CLIENT_IP_HEADER;
  const raw = header ? (await headers()).get(header)?.trim() : undefined;
  const client = raw && isIP(raw) ? raw : "unknown";
  return await allow(`candidate:${kind}:client:${client}`, 120) &&
    await allow(`candidate:${kind}:key:${key}`, limit);
}
