/* CitizenDesk web push service worker */
self.addEventListener("push", (event) => {
  let data = { title: "CitizenDesk", body: "You have an update.", data: { url: "/dashboard" } };
  try {
    if (event.data) data = { ...data, ...event.data.json() };
  } catch {
    /* ignore bad payload */
  }
  event.waitUntil(self.registration.showNotification(data.title || "CitizenDesk", {
    body: data.body || "",
    data: data.data || {},
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = event.notification.data?.url;
  const href = typeof target === "string" && target.startsWith("/") && !target.startsWith("//") ? target : "/dashboard";
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ("focus" in client && client.url.includes(self.location.origin)) {
          client.navigate(href);
          return client.focus();
        }
      }
      return clients.openWindow(href);
    }),
  );
});