import Link from "next/link";

import { Card } from "@/components/ui";

export const metadata = { title: "Activation link unavailable", referrer: "no-referrer" as const };

export default function ActivationInvalidPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Activation link unavailable</h1>
      <Card><p className="text-sm">This activation link is invalid or has already been used.</p></Card>
      <div className="flex gap-4 text-sm">
        <Link href="/check-email#resend" className="underline">Request a new link</Link>
        <Link href="/login" className="underline">Sign in</Link>
      </div>
    </div>
  );
}
