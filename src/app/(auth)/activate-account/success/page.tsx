import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { Card } from "@/components/ui";

export const metadata = { title: "Account activated", referrer: "no-referrer" as const };

export default async function ActivationSuccessPage() {
  if ((await cookies()).get("candidate_activation_success")?.value !== "1") redirect("/login");
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Account activated</h1>
      <Card><p className="text-sm">Your email is verified. Sign in to access your candidate profile.</p></Card>
      <div className="flex gap-4 text-sm">
        <Link href="/login" className="underline">Sign in</Link>
      </div>
    </div>
  );
}
