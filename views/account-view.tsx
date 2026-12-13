"use client";
// VIEW: account details and identity settings. Server actions enforce ownership and role.
import Link from "next/link";
import { useState } from "react";
import { changeAccountPassword, syncVerifiedAccountEmail, updateAccount } from "@/controllers/account";
import type { OfficeVisitCard } from "@/models/appointment";
import type { Profile } from "@/models/profile";
import { AppHeader, ROLE_LABEL } from "./app-header";
import { AccountNotificationSettings } from "./account-notification-settings";
import { useSiteLanguage } from "./language-provider";

function ProfileField({ field, initial }: { field: "name" | "phone"; initial: string }) {
  const { bangla } = useSiteLanguage();
  const [value, setValue] = useState(initial);
  const [editing, setEditing] = useState(false);
  const isName = field === "name";
  return (
    <label className="field-label">
      {isName ? "Full name" : "Phone number"}
      <span className="relative mt-1 block">
        <input className={`field-input peer ${bangla ? "text-transparent focus:text-ink" : ""}`}
          name={field} type={isName ? "text" : "tel"} value={value} onChange={event => setValue(event.target.value)}
          onFocus={() => setEditing(true)} onBlur={() => setEditing(false)}
          required={isName} minLength={isName ? 2 : undefined} maxLength={isName ? 100 : undefined} />
        {bangla && !editing && <span aria-hidden="true" data-person-name={isName || undefined}
          className="pointer-events-none absolute inset-0 flex items-center overflow-hidden px-3 whitespace-nowrap text-ink peer-focus:hidden">{value}</span>}
      </span>
    </label>
  );
}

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
                    <p className="text-secondary">{visit.citizen && <><span data-person-name>{visit.citizen}</span> · </>}{visit.office} · {visit.when}</p>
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
            <ProfileField field="name" initial={profile.name} />
            <ProfileField field="phone" initial={profile.phone ?? ""} />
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
            <label className="field-label">Code sent to <span>{emailAddress}</span><input className="field-input mt-1" inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={e => setOtp(e.target.value)} required /></label>
            <button className="btn btn-primary" disabled={sending}>{sending ? "Verifying…" : "Verify email"}</button>
          </form>}
          {emailError && <p role="alert" className="mt-3 text-sm text-danger">{emailError}</p>}{email && <p aria-live="polite" className="mt-3 text-sm text-secondary">{email}</p>}
        </section>

        {notificationSettings && (
          <AccountNotificationSettings preference={notificationSettings.preference} />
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
