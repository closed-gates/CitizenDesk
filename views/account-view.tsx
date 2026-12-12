"use client";
// VIEW: account details and identity settings. Server actions enforce ownership and role.
import Link from "next/link";
import { useState } from "react";
import { changeAccountPassword, syncVerifiedAccountEmail, updateAccount } from "@/controllers/account";
import type { OfficeVisitCard } from "@/models/appointment";
import type { Profile } from "@/models/profile";
import { AppHeader, ROLE_LABEL } from "./app-header";
import { AccountNotificationSettings } from "./account-notification-settings";

function officeVisitLabel(visit: { status: string; reschedulePending: boolean }) {
  if (visit.reschedulePending) return "Pending reschedule";
  if (visit.status === "SCHEDULED") return "Appointment request";
  if (visit.status === "CONFIRMED") return "Confirmed";
  return "Declined";
}

export function AccountView({
  profile,
  officeVisits,
  showOfficeVisits,
  notificationSettings,
}: {
  profile: Profile;
  officeVisits: OfficeVisitCard[];
  showOfficeVisits: boolean;
  notificationSettings: {
    preference: {
      pushEnabled: boolean;
      timezone: string;
      sendHour: number;
      quietStartMinute: number | null;
      quietEndMinute: number | null;
      emailExpiryFallback: boolean;
    };
    subscriptions: { id: string; endpoint: string; userAgent: string | null; createdAt: Date }[];
    vapidPublicKey: string;
  } | null;
}) {
  const [details, setDetails] = useState("");
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [emailAddress, setEmailAddress] = useState(profile.email);
  const [otp, setOtp] = useState("");
  const [sending, setSending] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [emailSent, setEmailSent] = useState(false);

  async function saveDetails(formData: FormData) {
    const result = await updateAccount(formData);
    setDetails(result.error ?? result.success ?? "");
  }
  async function savePassword(formData: FormData) {
    const result = await changeAccountPassword(formData);
    setPassword(result.error ?? result.success ?? "");
  }
  async function requestEmailCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true); setEmailError("");
    const newEmail = emailAddress.trim().toLowerCase();
    try {
      const response = await fetch("/api/auth/email-otp/request-email-change", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ newEmail }),
      });
      const result = await response.json();
      if (!response.ok || result.error) throw new Error(result.message ?? result.error?.message ?? "Could not send a verification code.");
      setEmailSent(true);
    } catch (error) { setEmailError(error instanceof Error ? error.message : "Could not send a verification code."); }
    finally { setSending(false); }
  }
  async function confirmEmail(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSending(true); setEmailError("");
    try {
      const response = await fetch("/api/auth/email-otp/change-email", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ newEmail: emailAddress.trim().toLowerCase(), otp: otp.trim() }),
      });
      const result = await response.json();
      if (!response.ok || result.error) throw new Error(result.message ?? result.error?.message ?? "That code could not be verified.");
      const synced = await syncVerifiedAccountEmail();
      setEmail(synced.success ?? "Email address updated."); setEmailSent(false); setOtp("");
    } catch (error) { setEmailError(error instanceof Error ? error.message : "That code could not be verified."); }
    finally { setSending(false); }
  }

  return <div className="page-shell">
    <AppHeader name={profile.name} role={profile.role} />
    <main className="page-main">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Account details</h1>
        <p className="mt-2 text-secondary">Manage the personal information connected to your CitizenDesk account.</p>
      </div>
      <div className="mt-8 grid max-w-3xl gap-5">
        {profile.role === "ADMIN" && profile.status === "ACTIVE" && (
          <section className="panel p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-heading">Admin content management</h2>
            <p className="mt-1 text-sm text-secondary">
              Create, edit, publish, and withdraw Form Guides and Help Center FAQs.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href="/form-guides/manage" className="btn btn-secondary btn-sm">
                Manage form guides
              </Link>
              <Link href="/help/manage" className="btn btn-secondary btn-sm">
                Manage Help Center
              </Link>
            </div>
          </section>
        )}
        {showOfficeVisits && (
          <section className="panel p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-heading">Office visits</h2>
            {officeVisits.length === 0 ? (
              <p className="mt-3 text-sm text-secondary">No appointment requests yet. One appears here when a citizen submits a form for your department.</p>
            ) : (
              <ul className="mt-3">
                {officeVisits.map((visit) => (
                  <li key={visit.id} className="border-b border-line-item py-2.5 text-sm last:border-0">
                    <Link href={`/appointments/${visit.id}`} className="font-medium text-primary underline underline-offset-4">
                      {officeVisitLabel(visit)} · {visit.service}
                    </Link>
                    <p className="text-secondary">{visit.citizen ? `${visit.citizen} · ` : ""}{visit.office} · {visit.when}</p>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/appointments" className="mt-3 inline-block text-sm font-semibold text-primary underline underline-offset-4">Manage all visits</Link>
          </section>
        )}
        <section className="panel p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-heading">Personal information</h2>
          <form action={saveDetails} className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="field-label">Full name<input className="field-input mt-1" name="name" defaultValue={profile.name} required minLength={2} maxLength={100} /></label>
            <label className="field-label">Phone number<input className="field-input mt-1" name="phone" defaultValue={profile.phone ?? ""} /></label>
            <div className="text-sm text-secondary sm:col-span-2">{ROLE_LABEL[profile.role]}{profile.department ? ` · ${profile.department}` : ""}</div>
            <button className="btn btn-primary sm:col-span-2 sm:justify-self-start" type="submit">Save personal information</button>
            {details && <p aria-live="polite" className="text-sm text-secondary sm:col-span-2">{details}</p>}
          </form>
        </section>

        <section className="panel p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-heading">Email address</h2>
          {!emailSent ? <form onSubmit={requestEmailCode} className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <label className="field-label">New email address<input className="field-input mt-1" type="email" value={emailAddress} onChange={e => setEmailAddress(e.target.value)} required /></label>
            <button className="btn btn-secondary" disabled={sending || emailAddress.toLowerCase() === profile.email.toLowerCase()}>{sending ? "Sending…" : "Send verification code"}</button>
          </form> : <form onSubmit={confirmEmail} className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <label className="field-label">Code sent to <span data-no-translate>{emailAddress}</span><input className="field-input mt-1" inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={e => setOtp(e.target.value)} required /></label>
            <button className="btn btn-primary" disabled={sending}>{sending ? "Verifying…" : "Verify email"}</button>
          </form>}
          {emailError && <p role="alert" className="mt-3 text-sm text-danger">{emailError}</p>}{email && <p aria-live="polite" className="mt-3 text-sm text-secondary">{email}</p>}
        </section>

        {notificationSettings && (
          <AccountNotificationSettings
            preference={notificationSettings.preference}
            subscriptions={notificationSettings.subscriptions}
            vapidPublicKey={notificationSettings.vapidPublicKey}
          />
        )}
        <section className="panel p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-heading">Password</h2>
          <form action={savePassword} className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="field-label sm:col-span-2">Current password<input className="field-input mt-1" type="password" name="currentPassword" autoComplete="current-password" required /></label>
            <label className="field-label">New password<input className="field-input mt-1" type="password" name="newPassword" autoComplete="new-password" minLength={8} required /></label>
            <p className="self-end pb-2 text-sm text-secondary">Use at least 8 characters. Other signed-in sessions will be ended.</p>
            <button className="btn btn-primary sm:col-span-2 sm:justify-self-start" type="submit">Change password</button>
            {password && <p aria-live="polite" className="text-sm text-secondary sm:col-span-2">{password}</p>}
          </form>
        </section>
      </div>
    </main>
  </div>;
}
