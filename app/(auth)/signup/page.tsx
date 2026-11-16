import type { Metadata } from "next";
import Link from "next/link";
import { AccountTypeFields, PhoneField } from "@/components/account-fields";
import { AuthForm } from "@/components/auth-form";
import { signUp } from "../actions";

export const metadata: Metadata = { title: "Create an account" };

export default function SignupPage() {
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Create your account</h1>
      <p className="mt-2 text-lg text-muted">Save your progress and track every application in one place.</p>

      <AuthForm action={signUp} submitLabel="Create account" pendingLabel="Creating account…">
        <div className="signup-fields space-y-4">
          <AccountTypeFields />

          <div>
            <label htmlFor="name" className="field-label">
              Full name
            </label>
            <input id="name" name="name" autoComplete="name" required className="field-input" />
          </div>
          <div>
            <label htmlFor="email" className="field-label">
              Email
            </label>
            <input id="email" name="email" type="email" autoComplete="email" required className="field-input" />
          </div>
          <PhoneField />
          <div>
            <label htmlFor="password" className="field-label">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              aria-describedby="password-hint"
              className="field-input"
            />
            <p id="password-hint" className="field-hint">
              At least 8 characters
            </p>
          </div>
        </div>
      </AuthForm>

      <p className="mt-6 text-secondary">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-primary underline underline-offset-4">
          Log in
        </Link>
      </p>
    </>
  );
}
