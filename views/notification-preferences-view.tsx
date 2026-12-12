import {
  removePushSubscriptionAction,
  saveNotificationPreferenceAction,
} from "@/controllers/notification-preferences";
import { AppHeader } from "./app-header";
import { PushSubscribeButton } from "./push-subscribe-button";

type Pref = {
  pushEnabled: boolean;
  timezone: string;
  sendHour: number;
  quietStartMinute: number | null;
  quietEndMinute: number | null;
  emailExpiryFallback: boolean;
};

export function NotificationPreferencesView({
  name,
  preference,
  subscriptions,
  vapidPublicKey,
}: {
  name: string;
  preference: Pref;
  subscriptions: { id: string; endpoint: string; userAgent: string | null; createdAt: Date }[];
  vapidPublicKey: string;
}) {
  const quietOn = preference.quietStartMinute !== null && preference.quietEndMinute !== null;
  return (
    <div className="page-shell">
      <AppHeader name={name} role="CITIZEN" current="/notifications/preferences" />
      <main className="page-main space-y-6">
        <header>
          <span className="page-eyebrow">Notifications</span>
          <h1 className="text-3xl font-bold tracking-tight">Preferences</h1>
          <p className="page-lead">
            Quiet hours only pause document-expiry push digests. Event emails and appointment reminders still send.
          </p>
        </header>

        <section className="panel p-5">
          <form action={saveNotificationPreferenceAction} className="grid gap-3 sm:grid-cols-2">
            <label className="flex items-center gap-2 text-sm font-semibold text-ink sm:col-span-2">
              <input type="checkbox" name="pushEnabled" defaultChecked={preference.pushEnabled} />
              Enable push notifications
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold text-ink sm:col-span-2">
              <input type="checkbox" name="emailExpiryFallback" defaultChecked={preference.emailExpiryFallback} />
              Also email document expiry reminders
            </label>
            <label className="field-label">
              Timezone
              <input name="timezone" className="field-input" defaultValue={preference.timezone} required />
            </label>
            <label className="field-label">
              Expiry digest hour (0–23)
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
            <label className="flex items-center gap-2 text-sm font-semibold text-ink sm:col-span-2">
              <input type="checkbox" name="quietEnabled" defaultChecked={quietOn} />
              Quiet hours for expiry push
            </label>
            <label className="field-label">
              Quiet start hour
              <input
                name="quietStartHour"
                type="number"
                min={0}
                max={23}
                className="field-input"
                defaultValue={preference.quietStartMinute !== null ? Math.floor(preference.quietStartMinute / 60) : 22}
              />
            </label>
            <label className="field-label">
              Quiet end hour
              <input
                name="quietEndHour"
                type="number"
                min={0}
                max={23}
                className="field-input"
                defaultValue={preference.quietEndMinute !== null ? Math.floor(preference.quietEndMinute / 60) : 6}
              />
            </label>
            <div className="sm:col-span-2">
              <button type="submit" className="btn btn-primary">
                Save preferences
              </button>
            </div>
          </form>
        </section>

        <section className="panel space-y-3 p-5">
          <h2 className="text-lg font-bold text-heading">This device</h2>
          <PushSubscribeButton vapidPublicKey={vapidPublicKey} />
          {subscriptions.length === 0 ? (
            <p className="text-sm text-secondary">No devices registered yet.</p>
          ) : (
            <ul className="divide-y divide-line-item text-sm">
              {subscriptions.map((sub) => (
                <li key={sub.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="min-w-0 truncate text-secondary">{sub.endpoint}</span>
                  <form action={removePushSubscriptionAction}>
                    <input type="hidden" name="endpoint" value={sub.endpoint} />
                    <button type="submit" className="btn btn-secondary btn-sm">
                      Remove
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
