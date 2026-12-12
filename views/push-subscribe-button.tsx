"use client";

import { useState, useTransition } from "react";
import { savePushSubscriptionAction } from "@/controllers/notification-preferences";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) output[i] = raw.charCodeAt(i);
  return output;
}

export function PushSubscribeButton({ vapidPublicKey }: { vapidPublicKey: string }) {
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();

  if (!vapidPublicKey) {
    return <p className="text-sm text-secondary">Push is not configured (missing VAPID_PUBLIC_KEY).</p>;
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        className="btn btn-primary btn-sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setMessage("");
            try {
              if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
                setMessage("This browser does not support web push.");
                return;
              }
              const permission = await Notification.requestPermission();
              if (permission !== "granted") {
                setMessage("Push permission was denied.");
                return;
              }
              const registration = await navigator.serviceWorker.register("/sw.js");
              const subscription = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
              });
              const json = subscription.toJSON();
              const result = await savePushSubscriptionAction({
                endpoint: json.endpoint!,
                keys: { p256dh: json.keys!.p256dh!, auth: json.keys!.auth! },
              });
              setMessage(result.ok ? "This device will receive push reminders." : result.error);
            } catch (error) {
              setMessage(error instanceof Error ? error.message : "Could not enable push.");
            }
          })
        }
      >
        Enable push on this device
      </button>
      {message && <p className="text-sm text-secondary">{message}</p>}
    </div>
  );
}
