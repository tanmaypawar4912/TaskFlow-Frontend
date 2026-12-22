self.addEventListener("install", (e) => e.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let p = {};
  try {
    p = e.data.json();
  } catch {}
  const path = [
    "/tasks",
    "/settings",
    "/planner",
    "/analytics",
    "/focus",
  ].includes(p?.path)
    ? p.path
    : "/dashboard";
  e.waitUntil(
    self.registration.showNotification("TaskFlow AI", {
      body: p?.body || "Open TaskFlow to review your reminders.",
      icon: "/tf-192.png",
      tag: p?.tag,
      data: path,
    }),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const u = new URL(e.notification.data, self.location.origin);
  if (u.origin === self.location.origin)
    e.waitUntil(self.clients.openWindow(u.href));
});
