import { useEffect, useState } from "react";
import api from "./services/api";
type Device = {
  _id: string;
  lead: number;
  titles?: boolean;
  label: string;
  focus: boolean;
  reports: boolean;
  since: string;
};
const supported =
  window.isSecureContext &&
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;
async function manager() {
  await navigator.serviceWorker.register("/taskflow-sw.js");
  return (await navigator.serviceWorker.ready).pushManager;
}
export async function unlinkPush() {
  if (!supported) return;
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    const id = sub.toJSON().keys?.p256dh;
    await sub.unsubscribe();
    if (id) await api.delete("/push/" + id, { timeout: 3000 });
  }
}
export default function PushPanel({ enabled }: { enabled: boolean }) {
  const [key, setKey] = useState(""),
    [devices, list] = useState<Device[]>([]),
    [id, current] = useState(""),
    [msg, say] = useState(""),
    [busy, lock] = useState(false);
  const [titles,setTitles]=useState(false);
  const [lead, setLead] = useState(15),
    [focus, setFocus] = useState(true),
    [reports, setReports] = useState(false);
  async function load() {
    const { data } = await api.get("/push");
    const sub = supported ? await (await manager()).getSubscription() : null;
    const d = data.devices.find(
      (x: Device) => x._id === sub?.toJSON().keys?.p256dh,
    );
    setKey(data.key);
    list(data.devices);
    current(d ? d._id : "");
    if (d) {
      setTitles(!!d.titles);
      setFocus(d.focus);
      setLead(d.lead);
      setReports(d.reports);
    }
  }
  useEffect(() => {
    load().catch(() =>
      say("Push setup unavailable. Check the API and service worker."),
    );
  }, []);
  async function run(fn: () => Promise<void>) {
    lock(true);
    say("");
    try {
      await fn();
    } catch (e: any) {
      say(
        e.response?.status === 429
          ? "Please wait before testing again."
          : e.response?.status === 409
            ? "Check your devices and notification settings."
            : e.response?.data?.message ||
              "Unable to complete. Check browser permissions and try enabling again.",
      );
    } finally {
      lock(false);
    }
  }
  async function save() {
    if ((await Notification.requestPermission()) !== "granted") {
      say("Allow notifications in your browser site settings.");
      return;
    }
    const m = await manager();
    let sub = await m.getSubscription();
    if (sub && !id) {
      await sub.unsubscribe();
      sub = null;
    }
    sub ??= await m.subscribe({
      userVisibleOnly: true,
      applicationServerKey: key,
    });
    await api.post("/push", {
      sub: sub.toJSON(),
      lead,
      titles,
      focus,
      reports,
      label: /Android|iPhone|iPad/i.test(navigator.userAgent)
        ? "Mobile"
        : "Desktop",
    });
    await load();
    say("Push enabled. Send a test to check delivery.");
  }
  return (
    <section className="tfPush">
      <h3>Web push · {id ? (enabled ? "On" : "Paused") : "Off"}</h3>
      <p>
        Get task reminders on this device, even when the tab is closed. Quiet
        hours apply. Signing out disconnects this device.
      </p>
      {!supported ? (
        <p>
          Use HTTPS and a compatible browser. On iPhone, open TaskFlow from the
          Home Screen.
        </p>
      ) : (
        <>
          {!enabled && <p>Turn on TaskFlow notifications above first.</p>}
          <p>Get a confirmation when you complete a task. Open tasks trigger alerts 10 minutes before the deadline, at the deadline and once more 30 minutes later.</p>
          <label><input type="checkbox" checked={titles} onChange={e=>setTitles(e.target.checked)}/>Show task names in push notifications on this device</label>
          <small>Names may appear on the lock screen. Save alerts to apply changes.</small>
          <label>
            Before a task starts{" "}
            <select value={lead} onChange={(e) => setLead(+e.target.value)}>
              {[5, 10, 15, 30].map((v) => (
                <option key={v} value={v}>
                  {v} min
                </option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={focus}
              onChange={(e) => setFocus(e.target.checked)}
            />
            Focus completion
          </label>
          <label>
            <input
              type="checkbox"
              checked={reports}
              onChange={(e) => setReports(e.target.checked)}
            />
            Morning plan and evening review
          </label>
          <div>
            <button
              type="button"
              className="btn primary"
              disabled={busy || !enabled || !key}
              onClick={() => run(save)}
            >
              {id ? "Save alerts" : "Enable push"}
            </button>
            {id && (
              <button
                type="button"
                className="btn"
                disabled={busy || !enabled}
                onClick={() =>
                  run(async () => {
                    await api.post("/push/test", { id });
                    say(
                      "Test sent to the push service. Check your notifications.",
                    );
                  })
                }
              >
                Send test
              </button>
            )}
          </div>
        </>
      )}
      <span role="status">{msg}</span>
      {devices.map((d) => (
        <div key={d._id}>
          <span>
            {d._id === id ? "This device" : d.label} ·{" "}
            {new Date(d.since).toLocaleString()}
          </span>
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() =>
              run(async () => {
                if (d._id === id) await unlinkPush();
                else await api.delete("/push/" + d._id);
                await load();
                say("Device disconnected.");
              })
            }
          >
            Disconnect
          </button>
        </div>
      ))}
    </section>
  );
}
