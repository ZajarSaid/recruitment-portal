"use client";

import { useFeedbackAction } from "@/components/action-feedback";
import { PasswordInput } from "@/components/auth/password-input";
import { SubmitButton } from "@/components/submit-button";
import { Alert, Field, TextInput } from "@/components/ui";
import { loginAction } from "@/lib/actions/auth";

export function ResendActivationForm() {
  const [state, action] = useFeedbackAction(loginAction, undefined);

  return (
    <form id="resend" action={action} className="space-y-4">
      <input type="hidden" name="intent" value="resend-activation" />
      <Field label="Email" htmlFor="resend-email" error={state?.errors?.email}>
        <TextInput id="resend-email" name="email" type="email" autoComplete="username" required />
      </Field>
      <Field label="Password" htmlFor="resend-password" error={state?.errors?.password}>
        <PasswordInput id="resend-password" name="password" autoComplete="current-password" required />
      </Field>
      {state?.message && <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert>}
      <SubmitButton pendingLabel="Sending…">Resend activation email</SubmitButton>
    </form>
  );
}
