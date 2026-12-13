import { saveNotificationPreferenceAction } from "@/controllers/notification-preferences";

type Pref = {
  pushEnabled: boolean;
  timezone: string;
  sendHour: number;
  quietStartMinute: number | null;
  quietEndMinute: number | null;
  emailExpiryFallback: boolean;
};

export function AccountNotificationSettings({ preference }: { preference: Pref }) {
  return (
    <section id="notifications" className="panel scroll-mt-24 p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-heading">Notifications</h2>
      <p className="mt-1 text-sm text-secondary">
        Updates appear in the bell and inbox while you are signed in. Major events (approved applications,
        payments, appointment confirmations) can also email you. Use the settings below for document-deadline
        reminders.
      </p>
      <form action={saveNotificationPreferenceAction} className="mt-5 grid gap-3 sm:grid-cols-2">
        <input type="hidden" name="pushEnabled" value={preference.pushEnabled ? "on" : ""} />
        <label className="flex items-center gap-2 text-sm font-semibold text-ink sm:col-span-2">
          <input type="checkbox" name="emailExpiryFallback" defaultChecked={preference.emailExpiryFallback} />
          Also email document expiry reminders
        </label>
        <label className="field-label">
          Timezone
          <input name="timezone" className="field-input" defaultValue={preference.timezone} required />
        </label>
        <label className="field-label">
          Expiry reminder hour (0–23)
          <input
            name="sendHour"
            type="number"
            min={0}
            max={23}
            className="field-input"
            defaultValue={preference.sendHour}
            required
          />
        </label>
        <div className="sm:col-span-2">
          <button type="submit" className="btn btn-primary">
            Save notification settings
          </button>
        </div>
      </form>
      <p className="mt-4 text-sm text-secondary">
        Open the bell next to Log out, or{" "}
        <a href="/notifications" className="font-semibold text-primary underline underline-offset-4">
          view all notifications
        </a>
        .
      </p>
    </section>
  );
}
