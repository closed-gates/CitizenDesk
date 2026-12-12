// VIEW: the log-in form.
import Link from "next/link";
import { logIn } from "@/controllers/auth";
import { AuthForm } from "./auth-form";

export function LoginView({ callbackURL }: { callbackURL?: string }) {
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Log in to CitizenDesk</h1>
      <p className="mt-2 text-lg text-muted">Pick up your applications where you left them.</p>

      <AuthForm action={logIn} submitLabel="Log in" pendingLabel="Logging in…">
        <>
          {callbackURL && <input type="hidden" name="callbackURL" value={callbackURL} />}
          <div>
            <label htmlFor="email" className="field-label">
              Email
            </label>
            <input id="email" name="email" type="email" autoComplete="email" required className="field-input" />
          </div>
          <div>
            <label htmlFor="password" className="field-label">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className="field-input"
            />
          </div>
        </>
      </AuthForm>

      <p className="mt-6 text-secondary">
        New to CitizenDesk?{" "}
        <Link href="/signup" className="font-semibold text-primary underline underline-offset-4">
          Create an account
        </Link>
      </p>
    </>
  );
}
