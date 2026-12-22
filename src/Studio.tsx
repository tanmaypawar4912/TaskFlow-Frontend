import { useRef, useEffect, useState, type CSSProperties } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Sparkles, ArrowUpRight } from "lucide-react";
import Logo from "./components/Logo";
import api from "./services/api";
import { useWork, work, type Pref } from "./Workspace";
import { useAuth } from "./context/AuthContext";
import type { Task } from "./types";

const message = (e: any) =>
  e.response?.data?.message || "Request failed. Review your details and retry.";
const local = (s?: string) =>
  s
    ? new Date(Date.parse(s) - new Date(s).getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    : "";
const iso = (s?: string) => (s ? new Date(s).toISOString() : undefined);
const device = Intl.DateTimeFormat().resolvedOptions().timeZone;
export function Welcome() {
  return (
    <main className="welcome">
      <div className="flexTF spread">
        <Logo />
        <Link className="chipTF" to="/login">
          Sign in
        </Link>
      </div>
      <div className="prism">
        <div className="flexTF">
          <Sparkles /> TASKFLOW AI
        </div>
        <h1>
          Your day, <br />
          in focus.
        </h1>
        <p>
          Turn scattered notes into a realistic schedule. Review every change
          and focus on one task at a time.
        </p>
        <Link className="btn" to="/register">
          Create workspace <ArrowUpRight size={18} />
        </Link>
      </div>
      <div className="colsTF">
        {[
          "01   •   Capture your ideas",
          "02   •   Protect focus time",
          "03   •   Review your week",
        ].map((x) => (
          <strong className="glass" key={x}>
            {x}
          </strong>
        ))}
      </div>
    </main>
  );
}
export function Highlights({ report = false }: { report?: boolean }) {
  const [view, selectView] = useState<"done" | "minutes">("done");
  const { data, timer } = useWork(),
    { user } = useAuth();
  if (!data) return null;
  const { stats: s, tasks } = data,
    t = tasks[0];
  if (report)
    return (
      <div className="glass tool">
        <div className="flexTF spread">
          <h2>Last 7 days</h2>
          <Link className="chipTF" to="/assistant?report=1">
            Get weekly insights →
          </Link>
        </div>
        <p>
          {s.finished} finished · {s.previous} in prior 7 days · {s.overdue}{" "}
          overdue now
          <br />
          {s.focus} focus minutes · Best day {s.best || "—"} · On time{" "}
          {s.onTime == null ? "—" : s.onTime + "%"}
        </p>
        <div className="flexTF">
          {(["done", "minutes"] as const).map((k) => (
            <button
              key={k}
              aria-pressed={view === k}
              className={view === k ? "btn primary" : "chipTF"}
              onClick={() => selectView(k)}
            >
              {k === "done" ? "Completed tasks" : "Focus minutes"}
            </button>
          ))}
        </div>
        <div className="barsTF">
          {s.week.map((d) => (
            <div key={d.date} title={d.date + " · " + d[view]}>
              <b>{d[view]}</b>
              <i
                style={{
                  height:
                    3 +
                    (96 * d[view]) / Math.max(1, ...s.week.map((v) => v[view])),
                }}
              />
              <span>
                {new Date(d.date + "T12:00").toLocaleDateString("en", {
                  weekday: "short",
                })}
              </span>
            </div>
          ))}
        </div>
        <h3>By category</h3>
        {s.categories.map(([k, n]) => (
          <div key={k} className="flexTF spread">
            <span>
              {k} · {n}
            </span>
            <meter value={n} max={Math.max(...s.categories.map((x) => x[1]))} />
          </div>
        ))}
      </div>
    );
  const blocks = tasks
    .filter(
      (x) =>
        x.start &&
        new Date(x.start).toLocaleDateString("sv-SE", {
          timeZone: data.p.zone,
        }) === data.today,
    )
    .sort((a, b) => a.start!.localeCompare(b.start!));
  return (
    <>
      <div className="prism">
        <div className="flexTF">
          <Sparkles size={18} /> UP NEXT FOR{" "}
          {user?.name.split(" ")[0].toUpperCase()}
        </div>
        <h2>{t?.title || "What would you like to accomplish?"}</h2>
        <p>
          {t
            ? t.priority +
              " priority · " +
              (t.minutes || 30) +
              " min" +
              (t.dueDate
                ? " · Due " + new Date(t.dueDate).toLocaleString()
                : "")
            : "Start with a rough list. Review the tasks before you save them."}
        </p>
        <div className="flexTF">
          <Link className="btn" to="/assistant">
            Ask TaskFlow ↗
          </Link>
          <Link className="chipTF" to="/planner">
            Plan my day
          </Link>
          <Link className="chipTF" to="/focus">
            {timer ? "Return to timer" : "Start focus"}
          </Link>
        </div>
      </div>
      {blocks.length > 0 && (
        <div className="glass">
          <h3>Today's schedule</h3>
          {blocks.map((b) => (
            <div className="tfrow" key={b._id}>
              {new Date(b.start!).toLocaleTimeString([], {
                timeZone: data.p.zone,
                hour: "2-digit",
                minute: "2-digit",
              })}{" "}
              · {b.title}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
import type { Draft } from "./Workspace";
function approval(item: Draft, f: FormData) {
  const v = (k: string) => String(f.get(k) || ""),
    list = (k: string, sep: string) =>
      v(k)
        .split(sep)
        .map((x) => x.trim())
        .filter(Boolean);
  return {
    confirm: true,
    id: item.id,
    start: iso(v("start")),
    minutes: Number(v("minutes")),
    dueDate: iso(v("dueDate")),
    draft: item.id
      ? undefined
      : {
          title: v("title"),
          priority: v("priority"),
          description: v("description"),
          category: v("category"),
          tags: list("tags", ","),
          steps: list("steps", "\n"),
        },
  };
}
function Review({
  item,
  lock,
  remove,
}: {
  item: Draft;
  lock?: (busy: boolean) => void;
  remove: (saved: boolean) => void;
}) {
  const { refresh, setDrafts, taskSaved } = useWork(),
    [error, fail] = useState(""),
    [busy, set] = useState(false);
  return (
    <form
      className="tfrow"
      onChange={(e) => {
        if (!item.draftKey) return;
        const edits = Object.fromEntries(
          new FormData(e.currentTarget),
        ) as Record<string, string>;
        setDrafts((list) =>
          list.map((d) => (d.draftKey === item.draftKey ? { ...d, edits } : d)),
        );
      }}
      onSubmit={async (e) => {
        e.preventDefault();
        const payload = approval(item, new FormData(e.currentTarget));
        set(true);
        lock?.(true);
        try {
          await api.post(work + "/approve", payload);
          taskSaved();
          remove(true);
          void refresh();
        } catch (e) {
          fail(message(e));
          set(false);
        } finally {
          lock?.(false);
        }
      }}
    >
      {item.id ? (
        <>
          <strong>
            {item.title} · {item.priority}
          </strong>
          <p>{item.reason}</p>
        </>
      ) : (
        <>
          <label>
            Title
            <input
              required
              name="title"
              defaultValue={item.edits?.title ?? item.title}
            />
          </label>
          <label>
            Description
            <textarea
              name="description"
              defaultValue={item.edits?.description ?? item.description}
            />
          </label>
          <div className="colsTF">
            <label>
              Priority
              <select
                name="priority"
                defaultValue={item.edits?.priority ?? item.priority}
              >
                {["low", "medium", "high", "urgent"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Category
              <input
                name="category"
                defaultValue={item.edits?.category ?? item.category}
              />
            </label>
            <label>
              Tags, comma separated
              <input
                name="tags"
                defaultValue={item.edits?.tags ?? item.tags?.join(", ")}
              />
            </label>
          </div>
          <label>
            Steps, one per line
            <textarea
              name="steps"
              defaultValue={item.edits?.steps ?? item.steps?.join("\n")}
            />
          </label>
        </>
      )}
      <small>Editing in {device}</small>
      <div className="colsTF">
        <label>
          Start
          <input
            name="start"
            type="datetime-local"
            required
            defaultValue={item.edits?.start ?? local(item.start)}
          />
        </label>
        <label>
          Minutes
          <input
            name="minutes"
            type="number"
            min={5}
            max={720}
            required
            defaultValue={item.edits?.minutes ?? item.minutes}
          />
        </label>
        <label>
          Deadline
          <input
            type="datetime-local"
            name="dueDate"
            required={!!item.dueDate}
            defaultValue={item.edits?.dueDate ?? local(item.dueDate)}
          />
        </label>
      </div>
      <div className="flexTF">
        <button disabled={busy} className="btn primary">
          Approve & save
        </button>
        <button
          className="chipTF"
          disabled={busy}
          type="button"
          onClick={() => remove(false)}
        >
          Reject
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
function Assistant({ planner }: { planner: boolean }) {
  const { data, drafts, setDrafts } = useWork(),
    { p, today } = data!,
    [params] = useSearchParams(),
    navigate = useNavigate();
  const [q, write] = useState(
      params.has("report") ? "Generate my weekly report" : "",
    ),
    [answer, say] = useState(""),
    [busy, wait] = useState(false),
    [planRows, show] = useState<Draft[]>([]),
    [revision, bump] = useState(0),
    [date, day] = useState(today),
    [late, only] = useState(params.get("late") === "1"),
    [feedback, note] = useState("");
  const rows = planner ? planRows : drafts;
  const group = useRef<HTMLFieldSetElement>(null);
  const { taskSaved, refresh } = useWork();
  async function batch(accept: boolean) {
    if (busy || !group.current || !drafts.length) return;
    if (
      !window.confirm(
        accept
          ? "Save all " + drafts.length + " drafts to My Tasks and Calendar?"
          : "Discard all " + drafts.length + " unsaved drafts?",
      )
    )
      return;
    if (!accept) {
      setDrafts([]);
      note("All drafts discarded.");
      return;
    }
    const forms = Array.from(group.current.querySelectorAll("form"));
    if (forms.length !== drafts.length) return;
    for (const form of forms) {
      if (!form.checkValidity()) {
        form.closest("details")?.setAttribute("open", "");
        form.reportValidity();
        return;
      }
    }
    const jobs = forms.map((form, i) => ({
      key: drafts[i].draftKey,
      payload: approval(drafts[i], new FormData(form)),
    }));
    wait(true);
    let saved = 0;
    try {
      for (const job of jobs) {
        note("Saving " + (saved + 1) + " of " + jobs.length + "…");
        await api.post(work + "/approve", job.payload);
        saved++;
        setDrafts((list) => list.filter((d) => d.draftKey !== job.key));
      }
      note(saved + " tasks saved to your calendar.");
    } catch (e) {
      note(
        saved +
          " saved. Check My Tasks before retrying the remaining drafts. " +
          message(e),
      );
    } finally {
      if (saved) {
        taskSaved();
        void refresh();
      }
      wait(false);
    }
  }
  async function run(prompt = q) {
    wait(true);
    say("");
    note("");
    try {
      const r = (
        planner
          ? await api.get(work + "/plan", {
              timeout: 55000,
              params: {
                date,
                late: Number(late),
                ai: Number(data?.ai && p.ai),
              },
            })
          : await api.post(work + "/ask", { prompt }, { timeout: 55000 })
      ).data;
      if (r.route) {
        navigate(r.route);
        return;
      }
      say(
        planner
          ? r.source +
              " • " +
              (r.proposals.length
                ? "Review each block. " + p.gap + " min between blocks."
                : "No new blocks available.") +
              (r.skipped.length ? "\nNo room for " + r.skipped.join(", ") : "")
          : (r.source || "Workspace") + " • " + r.answer,
      );
      const next = r.proposals || r.tasks || [];
      if (
        !planner &&
        r.source === "Gemini" &&
        next.length === 0 &&
        /^(create|generate|add|schedule)\b/i.test(prompt.trim()) &&
        !/report|insights/i.test(prompt)
      ) {
        say("Gemini returned no editable task previews. Nothing was saved.");
        if (rows.some(Boolean))
          note("Previous previews are still shown below.");
        return;
      }
      if (planner) {
        bump((n) => n + 1);
        show(next);
      } else if (next.length) {
        const additions = next.map((d: Draft) => ({
          ...d,
          draftKey: crypto.randomUUID(),
        }));
        setDrafts((previous) => [...previous, ...additions]);
      }
    } catch (e) {
      say(message(e));
      if (rows.some(Boolean))
        note(
          "Request failed. The previews below are from your previous request.",
        );
    } finally {
      wait(false);
    }
  }
  return (
    <div className="glass tool">
      {planner ? (
        <>
          <p>
            {p.zone} · {p.from}:00 – {p.to}:00 · {p.gap} min breaks. Adjust
            hours in Settings.{" "}
            {data?.ai && p.ai
              ? "Gemini can rank up to 30 tasks using dates, durations and priorities. Titles stay private."
              : ""}
          </p>
          <label>
            Plan for
            <input
              type="date"
              min={today}
              value={date}
              onChange={(e) => {
                day(e.target.value);
                show([]);
              }}
            />
          </label>
          <label className="tick">
            <input
              type="checkbox"
              checked={late}
              onChange={(e) => {
                only(e.target.checked);
                show([]);
              }}
            />
            Only overdue and missed tasks
          </label>
          <Agenda date={date} />
        </>
      ) : (
        <>
          <div className="signal">
            <Sparkles size={18} />
            What can I help you plan?
          </div>
          <p>
            {data?.ai && p.ai
              ? "Gemini receives your prompt and aggregate counts for AI requests."
              : "Local commands available. Gemini generation is off."}{" "}
            Review every suggestion before saving.
          </p>
          <textarea
            aria-label="Ask TaskFlow"
            maxLength={3000}
            placeholder="Turn my notes into tasks, or ask what to work on next…"
            value={q}
            onChange={(e) => write(e.target.value)}
          />
          <div className="flexTF">
            {[
              "Show my pending tasks",
              "Which task first?",
              "Reschedule overdue tasks",
              "Weekly report",
            ].map((x) => (
              <button
                key={x}
                className="chipTF"
                disabled={busy}
                onClick={() => {
                  write(x);
                  void run(x);
                }}
              >
                {x}
              </button>
            ))}
          </div>
        </>
      )}
      <button
        className="btn primary"
        disabled={busy || (!planner && !q.trim())}
        onClick={() => run()}
      >
        <Sparkles size={17} />
        {busy ? "Working…" : planner ? "Preview schedule" : "Ask TaskFlow"}
      </button>
      <p role="status">{answer}</p>
      {feedback && <strong>{feedback}</strong>}
      {!planner && <Link to="/tasks">View My Tasks →</Link>}
      {rows.some(Boolean) && (
        <fieldset
          ref={group}
          disabled={busy}
          style={{ border: 0, minWidth: 0, padding: 0, margin: 0 }}
        >
          <legend>
            {rows.filter(Boolean).length} pending{" "}
            {rows.filter(Boolean).length === 1 ? "preview" : "previews"}
          </legend>
          {!planner && drafts.length > 1 && (
            <div className="flexTF batchTF">
              <button
                type="button"
                className="btn primary"
                onClick={() => batch(true)}
              >
                Approve all ({drafts.length})
              </button>
              <button
                type="button"
                className="chipTF"
                onClick={() => batch(false)}
              >
                Reject all
              </button>
            </div>
          )}
          {!planner && (
            <p>
              Drafts stay in this tab. Expand a draft to edit it before
              approval.
            </p>
          )}
          {rows.map(
            (item, i) =>
              item && (
                <details
                  className="foldTF"
                  key={item.draftKey || revision + "-" + i}
                  open={planner || i === 0}
                >
                  <summary>
                    <strong>{item.edits?.title ?? item.title}</strong>
                    <small>
                      {item.edits?.priority ?? item.priority} ·{" "}
                      {item.edits?.minutes ?? item.minutes} min ·{" "}
                      {item.edits?.start?.replace("T", " ") ||
                        new Date(item.start).toLocaleString()}
                    </small>
                  </summary>
                  <Review
                    lock={wait}
                    item={item}
                    remove={(saved) => {
                      if (item.draftKey)
                        setDrafts((a) =>
                          a.filter((d) => d.draftKey !== item.draftKey),
                        );
                      else
                        show((a) => {
                          const b = a.slice();
                          delete b[i];
                          return b;
                        });
                      note(
                        saved
                          ? "Saved to your calendar."
                          : "Suggestion removed.",
                      );
                    }}
                  />
                </details>
              ),
          )}
        </fieldset>
      )}
    </div>
  );
}
function Agenda({ date }: { date: string }) {
  const { data } = useWork(),
    zone = data!.p.zone;
  const [edit, choose] = useState<Task>();
  useEffect(() => choose(undefined), [date]);
  const list = data!.tasks
    .flatMap((t) =>
      [t.start, t.dueDate].flatMap((s, i) =>
        s &&
        !(
          i &&
          t.start &&
          new Date(t.start).toLocaleDateString("sv-SE", { timeZone: zone }) ===
            date
        ) &&
        new Date(s).toLocaleDateString("sv-SE", { timeZone: zone }) === date
          ? [{ t, s, i }]
          : [],
      ),
    )
    .sort((a, b) => a.s.localeCompare(b.s));
  return (
    <div>
      <h3>Agenda · {zone}</h3>
      {!list.length && <p>No open tasks for this date.</p>}
      {list.map(({ s, t, i }) => (
        <div className="tfrow" key={t._id + i}>
          <strong>
            {new Date(s).toLocaleTimeString([], {
              timeZone: zone,
              hour: "2-digit",
              minute: "2-digit",
            })}{" "}
            · {i ? "Due" : (t.minutes || 30) + " min"} · {t.title}
            {!i && t.dueDate && (
              <small>
                Due{" "}
                {new Date(t.dueDate).toLocaleString([], {
                  timeZone: zone,
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </small>
            )}
          </strong>
          <button className="chipTF" onClick={() => choose(t)}>
            Reschedule
          </button>
        </div>
      ))}
      {edit && (
        <Review
          key={edit._id}
          item={{
            ...edit,
            id: edit._id,
            start: edit.start || edit.dueDate!,
            minutes: edit.minutes || 30,
          }}
          remove={() => choose(undefined)}
        />
      )}
    </div>
  );
}
function Calendar() {
  const { data } = useWork(),
    [date, set] = useState(data!.today);
  return (
    <div className="glass tool">
      <label>
        Jump to date
        <input type="date" value={date} onChange={(e) => set(e.target.value)} />
      </label>
      <div className="dates">
        {Array.from({ length: 7 }, (_, i) => {
          const dt = new Date((date || data!.today) + "T12:00");
          dt.setDate(dt.getDate() + i - 3);
          const key = dt.toLocaleDateString("sv-SE");
          const count = data!.tasks.filter((t) =>
            [t.start, t.dueDate].some(
              (d) =>
                d &&
                new Date(d).toLocaleDateString("sv-SE", {
                  timeZone: data!.p.zone,
                }) === key,
            ),
          ).length;
          return (
            <button
              key={key}
              title={key + " · " + count + " open tasks"}
              aria-pressed={date === key}
              onClick={() => set(key)}
            >
              {dt.toLocaleDateString("en", { weekday: "short" })}
              <b>{dt.getDate()}</b>
              {count ? "•" : " "}
            </button>
          );
        })}
      </div>
      <button className="chipTF" onClick={() => set(data!.today)}>
        Today
      </button>
      <Agenda date={date} />
      <Link to="/planner">Build a daily plan →</Link>
    </div>
  );
}
function Focus() {
  const { timer: t, save, data, sound, audioChoice } = useWork(),
    { p, tasks, sessions, stats } = data!;
  const [now, tick] = useState(Date.now()),
    [kind, mode] = useState(t?.kind || "focus"),
    [task, pick] = useState(t?.task || "");
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  const length = (t?.minutes || p[kind]) * 60000,
    left = t?.end ? Math.max(0, t.end - now) : (t?.left ?? length),
    sec = Math.ceil(left / 1000);
  return (
    <div className="glass tool">
      <div className="flexTF spread">
        {(["focus", "short", "long"] as const).map((k) => (
          <button
            key={k}
            className={k === kind ? "btn primary" : "chipTF"}
            disabled={!!t}
            onClick={() => mode(k)}
          >
            {{ focus: "Focus", short: "Short break", long: "Long break" }[k]} ·{" "}
            {p[k]}m
          </button>
        ))}
      </div>
      <p>
        {kind === "focus"
          ? "Finished sessions count toward your focus minutes."
          : "Breaks are excluded from focus time."}
      </p>
      <label className="tick">
        <input
          type="checkbox"
          checked={sound}
          onChange={(e) => audioChoice(e.target.checked)}
        />
        Play a completion sound
      </label>
      <label>
        Link task
        <select
          disabled={!!t}
          value={task}
          onChange={(e) => pick(e.target.value)}
        >
          <option value="">Unlinked</option>
          {tasks.map((x) => (
            <option key={x._id} value={x._id}>
              {x.title}
            </option>
          ))}
        </select>
      </label>
      <div
        className="clockTF"
        style={{ "--elapsed": (100 * left) / length + "%" } as CSSProperties}
      >
        {String(Math.floor(sec / 60)).padStart(2, "0")}:
        {String(sec % 60).padStart(2, "0")}
      </div>
      <div className="flexTF" style={{ justifyContent: "center" }}>
        <button
          className="btn primary"
          disabled={left === 0}
          onClick={() =>
            save(
              t?.end
                ? { ...t, left: Math.max(1, t.end - Date.now()), end: 0 }
                : {
                    kind,
                    task,
                    minutes: length / 60000,
                    left,
                    end: Date.now() + left,
                    token: t?.token || crypto.randomUUID(),
                  },
            )
          }
        >
          {t?.end ? "Pause" : t ? "Resume" : "Start"}
        </button>
        <button className="chipTF" onClick={() => save(null)}>
          Reset
        </button>
      </div>
      <h3>
        Today · {stats.week[6].minutes}m / Last 7 days · {stats.focus}m
      </h3>
      <p>Completed focus sessions · last 14 days</p>
      {sessions.map((s, i) => (
        <div className="tfrow" key={i}>
          {new Date(s.end).toLocaleString()} · {s.minutes}m ·{" "}
          {tasks.find((x) => x._id === s.task)?.title ||
            (s.task ? "Linked task" : "Unlinked")}
        </div>
      ))}
    </div>
  );
}
function Inbox() {
  const { notes, inbox } = useWork(),
    [err, fail] = useState("");
  async function mark(id: string, clear = false) {
    try {
      await api.patch(work + "/inbox", { id, clear });
      await inbox();
    } catch (e) {
      fail(message(e));
    }
  }
  return (
    <div className="glass tool">
      <div className="flexTF">
        <button className="chipTF" onClick={() => mark("all")}>
          Mark all read
        </button>
        <Link to="/settings">Preferences</Link>
      </div>
      {err}
      {!notes.length && <p>No recent reminders.</p>}
      {notes.map((n) => (
        <div className="tfrow" key={n._id}>
          <strong>
            {!n.read ? "● " : ""}
            {n.text}
          </strong>
          <small>{new Date(n.created).toLocaleString()}</small>
          <div className="flexTF">
            {!n.read && (
              <button className="chipTF" onClick={() => mark(n._id)}>
                Read
              </button>
            )}
            <button className="chipTF" onClick={() => mark(n._id, true)}>
              Dismiss
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
export function Studio({ mode }: { mode: string }) {
  const { data } = useWork();
  return (
    <section className={"page studio " + mode}>
      <p className="eyebrow">
        {mode === "assistant" ? "SMART COMMAND CENTER" : "WORKSPACE"}
      </p>
      <h1>
        {
          {
            assistant: "Ask TaskFlow",
            planner: "Daily planner",
            calendar: "Calendar",
            focus: "Focus mode",
            inbox: "Inbox",
          }[mode]
        }
      </h1>
      {!data ? (
        <p>Syncing workspace…</p>
      ) : mode === "focus" ? (
        <Focus />
      ) : mode === "calendar" ? (
        <Calendar />
      ) : mode === "inbox" ? (
        <Inbox />
      ) : (
        <Assistant planner={mode === "planner"} />
      )}
    </section>
  );
}
export function Preferences() {
  const { data, refresh } = useWork(),
    [status, say] = useState(""),
    [busy, wait] = useState(false);
  if (!data) return null;
  const { p } = data;
  const labels = {
    from: "Start hour",
    to: "End hour",
    gap: "Break between tasks (min)",
    quiet: "Quiet from (hour)",
    wake: "Quiet until (hour)",
    focus: "Focus (min)",
    short: "Short break (min)",
    long: "Long break (min)",
  };
  return (
    <form
      className="glass tool"
      onSubmit={async (e) => {
        e.preventDefault();
        wait(true);
        const f = new FormData(e.currentTarget),
          opts = { ...p, ...Object.fromEntries(f) } as Pref;
        for (const k of Object.keys(labels) as (keyof typeof labels)[])
          opts[k] = Number(f.get(k));
        opts.ai = f.has("ai");

        opts.browser = f.has("browser");
        try {
          if (
            opts.browser &&
            (!("Notification" in window) ||
              (await Notification.requestPermission()) !== "granted")
          ) {
            say("Allow browser notifications or uncheck the option.");
            return;
          }
          await api.put(work + "/settings", opts);
          say("Preferences saved.");
          await refresh();
        } catch (e) {
          say(message(e));
        } finally {
          wait(false);
        }
      }}
    >
      <h2>Planning & focus</h2>
      <label>
        Time zone (IANA)
        <input name="zone" defaultValue={p.zone} required />
      </label>
      <div className="colsTF">
        {Object.entries(labels).map(([k, v]) => (
          <label key={k}>
            {v}
            <input
              required
              name={k}
              type="number"
              min={v.includes("min") ? 1 : 0}
              max={v.includes("min") ? 180 : 23}
              defaultValue={p[k as keyof typeof labels]}
            />
          </label>
        ))}
      </div>
      <label className="tick">
        <input name="ai" type="checkbox" defaultChecked={p.ai} />
        Allow Gemini to process prompts, activity totals and scheduling details
      </label>
      <label className="tick">
        <input name="browser" type="checkbox" defaultChecked={p.browser} />
        Browser alerts while TaskFlow is open
      </label>
      <button className="btn primary" disabled={busy}>
        Save preferences
      </button>
      <p role="status">{status}</p>
    </form>
  );
}
