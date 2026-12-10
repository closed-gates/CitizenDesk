"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { startTransition, Suspense, useActionState, useState } from "react";
import type { FormState } from "@/controllers/types";
import { authClient } from "@/lib/auth/client";

// The Neon browser client reports failures either as { error } or by throwing. Returns the
// message to show, or "" on success.
async function attempt(call: () => Promise<{ error?: { message?: string } | null }>, fallback: string) {
  try {
    const { error } = await call();
    return error ? error.message || fallback : "";
  } catch (thrown) {
    return (thrown instanceof Error && thrown.message) || fallback;
  }
}

type Action = (prev: FormState, formData: FormData) => Promise<FormState>;

// Shared shell for the log-in and sign-up forms: error message, pending state, Google sign-in,
// and the email-code step shown when the Neon branch requires verified emails.
export function AuthForm({
  action,
  submitLabel,
  pendingLabel,
  google = true,
  children,
}: {
  action: Action;
  submitLabel: string;
  pendingLabel: string;
  google?: boolean; // false where the user is already signed in (account setup)
  children: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [googleError, setGoogleError] = useState("");
  const error = state?.error || googleError;

  // Submitted by hand rather than through <form action>, which would clear every field
  // when the server returns an error.
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setGoogleError("");
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }

  async function continueWithGoogle() {
    setGoogleError("");
    setGoogleError(
      await attempt(
        () => authClient.signIn.social({ provider: "google", callbackURL: "/dashboard" }),
        "Google sign-in did not start. Try again.",
      ),
    );
  }

  if (state?.verifyEmail) return <VerifyEmail email={state.verifyEmail} />;

  return (
    <form onSubmit={submit} className="mt-7 space-y-4">
      {children}
      <Alert>{error}</Alert>
      {!error && (
        <Suspense fallback={null}>
          <RedirectError />
        </Suspense>
      )}

      <button type="submit" disabled={pending} className="btn btn-primary w-full">
        {pending ? pendingLabel : submitLabel}
      </button>
      {google && (
        <button type="button" onClick={continueWithGoogle} disabled={pending} className="btn btn-secondary w-full">
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"
            />
          </svg>
          Continue with Google
        </button>
      )}
    </form>
  );
}

// Google sign-in failures come back as /login?error=<code>. In its own component because
// reading the URL needs a Suspense boundary on these otherwise static pages.
function RedirectError() {
  const code = useSearchParams().get("error");
  if (!code) return null;
  return (
    <Alert>
      {code === "account_not_linked"
        ? "This email already has a CitizenDesk account that was created with a password. Log in with your email and password instead."
        : "Google sign-in did not finish. Try again, or log in with your email and password."}
    </Alert>
  );
}

// Always mounted so screen readers announce a new message.
function Alert({ children }: { children: string }) {
  return (
    <p
      role="alert"
      className={children ? "rounded-xl bg-danger-surface px-3.5 py-2.5 text-sm font-medium text-danger" : "sr-only"}
    >
      {children}
    </p>
  );
}

function VerifyEmail({ email }: { email: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);

  async function verify(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setPending(true);
    const otp = String(new FormData(event.currentTarget).get("otp") ?? "").trim();
    const failure = await attempt(
      () => authClient.emailOtp.verifyEmail({ email, otp }),
      "That code did not work. Check it and try again.",
    );
    if (failure) {
      setPending(false);
      setError(failure === "Invalid OTP" ? "That code is not right. Check the email and try again." : failure);
      return;
    }
    // If the branch does not sign users in after verifying, the dashboard sends them to /login.
    router.replace("/dashboard");
  }

  async function resend() {
    const failure = await attempt(
      () => authClient.emailOtp.sendVerificationOtp({ email, type: "email-verification" }),
      "We could not send a new code. Try again in a minute.",
    );
    setError(failure);
    setNotice(failure ? "" : "A new code is on its way.");
  }

  return (
    <form onSubmit={verify} className="mt-7 space-y-4">
      <p className="rounded-xl bg-notice px-3.5 py-2.5 text-sm text-notice-ink">
        We sent a code to <strong className="font-semibold" data-no-translate>{email}</strong>. Enter it to confirm the address is yours.
        Codes expire after 15 minutes.
      </p>
      <div>
        <label htmlFor="otp" className="field-label">
          Verification code
        </label>
        <input
          id="otp"
          name="otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          autoFocus
          className="field-input tabular-nums"
        />
      </div>
      <Alert>{error}</Alert>
      <p role="status" className={notice ? "text-sm text-notice-ink" : "sr-only"}>
        {notice}
      </p>
      <button type="submit" disabled={pending} className="btn btn-primary w-full">
        {pending ? "Checking…" : "Verify email"}
      </button>
      <button type="button" onClick={resend} disabled={pending} className="btn btn-secondary w-full">
        Send a new code
      </button>
    </form>
  );
}
