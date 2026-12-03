import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

import { candidateRequestAllowed } from "@/lib/candidate-rate-limit";
import { prisma } from "@/lib/db";
import { createTestUser } from "../harness/fixtures";

describe("candidate verification rollout", () => {
  it("backfills legacy candidates, including disabled accounts, and preserves pending and deleted records", async () => {
    const users = await Promise.all([
      createTestUser(),
      createTestUser({ isActive: false }),
      createTestUser(),
      createTestUser(),
      createTestUser(),
      createTestUser({ role: "RECRUITER" }),
    ]);
    const [legacy, inactive, pending, inconsistent, deleted, recruiter] = users;
    await prisma.user.updateMany({
      where: { id: { in: users.map(({ id }) => id) } },
      data: { emailVerifiedAt: null },
    });
    await prisma.user.update({
      where: { id: pending.id },
      data: { activationTokenHash: randomBytes(32).toString("hex"), activationExpiresAt: new Date(0) },
    });
    await prisma.user.update({
      where: { id: inconsistent.id },
      data: { activationTokenHash: randomBytes(32).toString("hex") },
    });
    await prisma.user.update({ where: { id: deleted.id }, data: { deletedAt: new Date() } });

    const script = readFileSync("scripts/backfill-candidate-verification.sql", "utf8");
    const backfill = script.match(/UPDATE [^;]+/)?.[0];
    expect(backfill).toBeDefined();
    await prisma.$executeRawUnsafe(backfill!);

    const accounts = await prisma.user.findMany({ where: { id: { in: users.map(({ id }) => id) } } });
    const verified = accounts.filter(({ emailVerifiedAt }) => emailVerifiedAt).map(({ id }) => id);
    expect(verified.sort()).toEqual([legacy.id, inactive.id].sort());
    expect(accounts.find(({ id }) => id === pending.id)?.activationTokenHash).toBeTruthy();
    expect(accounts.find(({ id }) => id === recruiter.id)?.emailVerifiedAt).toBeNull();
  });

  it("enforces the production database limit across concurrent requests", async () => {
    vi.stubEnv("NODE_ENV", "production");
    try {
      const key = randomBytes(16).toString("hex");
      const results = await Promise.all(
        Array.from({ length: 4 }, () => candidateRequestAllowed("confirm-test", key, 2)),
      );
      expect(results.filter(Boolean)).toHaveLength(2);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
