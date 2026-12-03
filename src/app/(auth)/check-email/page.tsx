import Link from "next/link";

import { ResendActivationForm } from "@/components/auth/resend-activation-form";
import { Card } from "@/components/ui";

export const metadata = { title: "Check your email" };

export default function CheckEmailPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Check your email</h1>
      <p className="text-sm">If your registration is pending, look for an activation link in your inbox or spam folder. The link expires after 24 hours.</p>
      <Card><ResendActivationForm /></Card>
      <div className="flex gap-4 text-sm">
        <Link href="/login" className="underline">Sign in</Link>
        <Link href="/forgot-password" className="underline">Forgot password?</Link>
      </div>
    </div>
  );
}
