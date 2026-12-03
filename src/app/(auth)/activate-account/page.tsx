import type { Metadata } from "next";
import { createHash } from "node:crypto";
import { redirect } from "next/navigation";

import { SubmitButton } from "@/components/submit-button";
import { PasswordInput } from "@/components/auth/password-input";
import { prisma } from "@/lib/db";
import { Card, Field } from "@/components/ui";
import { activateCandidateAction } from "@/lib/actions/auth";

export const metadata: Metadata = {
  title: "Activate account",
  referrer: "no-referrer",
};

export default async function ActivateAccountPage({
  searchParams,
}: PageProps<"/activate-account">) {
  const { token } = await searchParams;
  if (typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)) {
    redirect("/activate-account/invalid");
  }

  const account = await prisma.user.findFirst({
    where: {
      activationTokenHash: createHash("sha256").update(token).digest("hex"),
      role: "CANDIDATE",
      isActive: true,
      deletedAt: null,
      emailVerifiedAt: null,
    },
    select: { activationExpiresAt: true },
  });
  if (!account?.activationExpiresAt) redirect("/activate-account/invalid");
  if (account.activationExpiresAt <= new Date()) redirect("/activate-account/expired");

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Activate your account</h1>
      <Card className="mt-6">
        <form action={activateCandidateAction} className="space-y-4">
          <input type="hidden" name="token" value={token} />
          <Field label="Registration password" htmlFor="activation-password">
            <PasswordInput id="activation-password" name="password" autoComplete="current-password" required />
          </Field>
          <SubmitButton className="w-full" pendingLabel="Activating…">Activate account</SubmitButton>
        </form>
      </Card>
    </div>
  );
}
