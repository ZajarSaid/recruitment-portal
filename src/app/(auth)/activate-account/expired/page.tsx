import Link from "next/link";

import { Card } from "@/components/ui";

export const metadata = { title: "Activation link expired", referrer: "no-referrer" as const };

export default function ActivationExpiredPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Activation link expired</h1>
      <Card><p className="text-sm">Request a new activation link to confirm your email address.</p></Card>
      <div className="flex gap-4 text-sm">
        <Link href="/check-email#resend" className="underline">Request a new link</Link>
        <Link href="/login" className="underline">Sign in</Link>
      </div>
    </div>
  );
}
