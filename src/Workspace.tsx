import { chime, enableCue } from "./cues";
import { isAxiosError } from "axios";
import {
  useState,
  useRef,
  useEffect,
  createContext,
  useContext,
  type ReactNode,
} from "react";
import { useLocation } from "react-router-dom";
import { Bell } from "lucide-react";
import { useAuth } from "./context/AuthContext";
import { useTheme } from "./context/ThemeContext";
import { getPreferences, updatePreferences } from "./services/authService";
import api from "./services/api";
import type { Task } from "./types";
export type Draft = {
  draftKey?: string;
  edits?: Record<string, string>;
  id?: string;
  title: string;
  priority: string;
  start: string;
  minutes: number;
  dueDate?: string;
  reason?: string;
  description?: string;
  tags?: string[];
  steps?: string[];
  category?: string;
};
export const work = "/workspace";
export type Pref = {
  zone: string;
  from: number;
  to: number;
  quiet: number;
  wake: number;
  gap: number;
  focus: number;
  short: number;
  long: number;
  ai: boolean;
  browser: boolean;
};
type Data = {
  p: Pref;
  today: string;
  ai: boolean;
  tasks: Task[];
  sessions: { end: string; task?: string; minutes: number }[];
  stats: {
    week: { date: string; done: number; minutes: number }[];
    focus: number;
    finished: number;
    previous: number;
    best: string | null;
    onTime: number | null;
    overdue: number;
    categories: [string, number][];
  };
};
type Note = { _id: string; text: string; created: string; read: boolean };
type Timer = {
  kind: "focus" | "short" | "long";
  task: string;
  minutes: number;
  left: number;
  end: number;
  token: string;
};
function useStore() {
  const { user } = useAuth(),
    { pathname } = useLocation(),
    { theme, setTheme } = useTheme();
  const [data, set] = useState<Data>(),
    [notes, setNotes] = useState<Note[]>([]),
    [error, fail] = useState(""),
    [ready, init] = useState(false);
  const draftStorage = "tf-previews:" + user!.id;
  const [drafts, setDrafts] = useState<Draft[]>(() => {
    try {
      const items = JSON.parse(sessionStorage.getItem(draftStorage) || "[]");
      return Array.isArray(items)
        ? items.filter(
            (d) =>
              d &&
              typeof d.draftKey === "string" &&
              !d.id &&
              typeof d.title === "string",
          )
        : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      if (drafts.length)
        sessionStorage.setItem(draftStorage, JSON.stringify(drafts));
      else sessionStorage.removeItem(draftStorage);
    } catch {
      fail("Draft storage unavailable. Review before refreshing.");
    }
  }, [drafts, draftStorage]);
  const [taskVersion, touch] = useState(0);
  const latest = useRef(0);
  const key = "tf-clock-" + user!.id;
  const [saved, last] = useState(theme);
  const [timer, update] = useState<Timer | null>(() =>
    JSON.parse(localStorage.getItem(key) || "null"),
  );
  const [cue, announce] = useState("");
  const [sound, toggleSound] = useState(
    () => localStorage.getItem("tf-chime") !== "off",
  );
  function audioChoice(value: boolean) {
    localStorage.setItem("tf-chime", value ? "on" : "off");
    toggleSound(value);
    if (value) enableCue();
  }
  const save = (t: Timer | null) => {
    if (t?.end) {
      announce("");
      if (sound) enableCue();
    }
    localStorage.setItem(key, JSON.stringify(t));
    update(t);
  };
  async function refresh() {
    const request = ++latest.current;
    try {
      const result = await api.get(work);
      if (request !== latest.current) return;
      set(result.data);
      fail("");
    } catch (err) {
      if (request !== latest.current) return;
      if (isAxiosError(err) && err.response?.status === 429) {
        fail(
          "Workspace rate limit. Wait " +
            (err.response.headers["retry-after"] || 60) +
            " seconds, then retry.",
        );
        return;
      }
      fail("Workspace sync failed. Check your connection.");
    }
  }
  async function inbox() {
    try {
      const items: Note[] = (await api.get(work + "/inbox")).data;
      setNotes(items);
      const last = items[0],
        seen = "tf-seen-" + user!.id;
      if (
        last &&
        data?.p.browser &&
        !last.read &&
        "Notification" in window &&
        Notification.permission === "granted" &&
        localStorage.getItem(seen) !== last._id &&
        Date.now() - Date.parse(last.created) < 120000
      ) {
        localStorage.setItem(seen, last._id);
        try {
          new Notification("TaskFlow", { body: "You have a new reminder. Open your inbox." });
        } catch {}
      }
    } catch {
      fail("Unable to sync inbox.");
    }
  }
  useEffect(() => {
    getPreferences()
      .then((p) => {
        last(p.theme);
        setTheme(p.theme);
        init(true);
      })
      .catch(() => fail("Preferences unavailable."));
  }, []);
  useEffect(() => {
    if (ready && theme !== saved)
      void updatePreferences({ theme })
        .then(() => last(theme))
        .catch(() => fail("Theme could not sync."));
  }, [theme, ready, saved]);
  useEffect(() => {
    const id = setTimeout(() => void refresh(), 100);
    return () => clearTimeout(id);
  }, [pathname]);
  useEffect(() => {
    const poll = () => {
      if (!document.hidden) void inbox();
    };
    const first = setTimeout(poll, 250);
    const id = setInterval(poll, 60000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [data?.p.browser]);
  useEffect(() => {
    if (!timer?.end) return;
    let stopped = false;
    async function finish() {
      if (!timer || stopped) return;
      try {
        if (timer.kind === "focus")
          await api.post(work + "/focus", {
            ...timer,
            task: timer.task || undefined,
          });
        if (stopped) return;
        save(null);
        announce(
          timer.kind === "focus"
            ? "Focus complete · " + timer.minutes + " min saved. Take a break."
            : "Break complete. Ready to focus?",
        );
        if (localStorage.getItem("tf-chime") !== "off")
          try {
            chime();
          } catch {}
        void refresh();
        void inbox();
      } catch {
        fail("Session could not sync. Retrying in one minute.");
        id = setTimeout(finish, 60000);
      }
    }
    let id = setTimeout(finish, Math.max(0, timer.end - Date.now()));
    return () => {
      stopped = true;
      clearTimeout(id);
    };
  }, [timer]);
  return {
    cue,
    announce,
    sound,
    audioChoice,
    drafts,
    setDrafts,
    taskVersion,
    taskSaved: () => touch((n) => n + 1),
    data,
    refresh,
    notes,
    inbox,
    timer,
    save,
    error,
  };
}
const C = createContext<ReturnType<typeof useStore> | null>(null);
export const useWork = () => useContext(C)!;
export function Workspace({ children }: { children: ReactNode }) {
  const s = useStore();
  return (
    <C.Provider value={s}>
      {s.error && (
        <button className="error-banner" onClick={s.refresh}>
          {s.error} Retry
        </button>
      )}
      {s.cue && (
        <div role="status" className="cueTF">
          <strong>{s.cue}</strong>
          <button className="chipTF" onClick={() => s.announce("")}>
            Dismiss
          </button>
        </div>
      )}
      {children}
    </C.Provider>
  );
}
export function Alerts() {
  const n = useWork().notes.filter((x) => !x.read).length;
  return (
    <>
      <Bell size={18} />
      {n > 0 && <b className="badgeTF">{n}</b>}
    </>
  );
}
