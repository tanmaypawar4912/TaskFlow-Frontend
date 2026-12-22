import { useAuth } from "../context/AuthContext";
import { useWork } from "../Workspace";
import { useState, useEffect } from "react";
import {
  ArrowUpRight,
  Sparkles,
  Timer,
  CalendarDays,
  Plus,
  ListChecks,
  CircleCheck,
  Clock3,
  Flag,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import type { Task } from "../types";
import { completeTask, allTasks } from "../services/taskService";
import Toast from "../components/Toast";

const dateLabel = (d?: string) =>
  d
    ? new Date(d).toLocaleDateString([], { month: "short", day: "numeric" })
    : "No due date";
export default function Dashboard() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");
  const navigate = useNavigate();
  useEffect(() => {
    allTasks()
      .then((r) => setTasks(r))
      .catch(() => setToast("Unable to load dashboard."))
      .finally(() => setLoading(false));
  }, []);
  const done = tasks.filter((t) => t.status === "completed").length;
  const active = tasks.filter((t) => t.status !== "completed").length;
  const overdue = tasks.filter(
    (t) =>
      t.dueDate && new Date(t.dueDate) < new Date() && t.status !== "completed",
  ).length;
  const rate = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  const { refresh } = useWork();
  const finish = async (t: Task) => {
    try {
      const updated = await completeTask(t._id);
      setTasks((v) => v.map((x) => (x._id === updated._id ? updated : x)));
      void refresh();
      setToast("Nice. Task completed.");
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Unable to complete task.");
    }
  };
  const { data, drafts, timer } = useWork();
  const { user } = useAuth();
  const rank = { urgent: 0, high: 1, medium: 2, low: 3 };
  const pending = tasks
    .filter((t) => t.status !== "completed")
    .sort(
      (a, b) =>
        rank[a.priority] - rank[b.priority] ||
        (a.dueDate || "z").localeCompare(b.dueDate || "z"),
    );
  const zone = data?.p.zone;
  const schedule = pending
    .filter(
      (t) =>
        t.start &&
        new Date(t.start).toLocaleDateString("sv-SE", { timeZone: zone }) ===
          data?.today,
    )
    .sort((a, b) => a.start!.localeCompare(b.start!));
  const now = new Date(),
    hour = now.getHours();
  const week = data?.stats.week || [];
  return (
    <section className="page home">
      <div className="greet">
        <div>
          <div className="dateLine">
            <CalendarDays size={16} />
            {now.toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
              timeZone: zone,
            })}
          </div>
          <h1>
            Good {hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"},{" "}
            <em>{user?.name.split(" ")[0]}</em>
          </h1>
        </div>
        <button
          aria-label="New task"
          className="btn primary"
          onClick={() => navigate("/tasks?new=1")}
        >
          <Plus size={18} />
          New task
        </button>
      </div>
      <div className="prism">
        <div className="signal">
          <Sparkles size={16} /> TaskFlow AI
        </div>
        <h2>
          {drafts.length
            ? drafts.length + " drafts to review"
            : pending[0]?.title || "What’s on your mind?"}
        </h2>
        <p>
          {drafts.length
            ? "Check the details before saving to My Tasks."
            : pending.length
              ? "Top priority · " +
                pending[0].priority +
                " · " +
                dateLabel(pending[0].dueDate)
              : "Turn a rough list into a schedule you can actually follow."}
        </p>
        <div className="actionsTF">
          <Link to="/assistant">
            {drafts.length ? "Review drafts" : "Ask TaskFlow"}{" "}
            <ArrowUpRight size={16} />
          </Link>
          <Link to="/planner">Plan my day</Link>
          <Link to="/focus">
            <Timer size={16} />
            {timer ? "Resume timer" : "Focus"}
          </Link>
        </div>
      </div>
      <div className="numbers">
        {(
          [
            ["All tasks", tasks.length, ListChecks],
            ["Completed", done, CircleCheck],
            ["Open tasks", active, Clock3],
            ["Overdue", overdue, Flag],
          ] as const
        ).map(([name, n, I]) => (
          <Link to="/tasks" key={name}>
            <i>
              <I size={20} />
            </i>
            <div>
              {name}
              <b>{loading ? "…" : n}</b>
            </div>
          </Link>
        ))}
      </div>
      <div className="deck">
        <div className="sheet">
          <div className="sheetTitle">
            <h2>Priority queue</h2>
            <Link to="/tasks">View all ↗</Link>
          </div>
          {pending.slice(0, 5).map((t) => (
            <div className="queue" key={t._id}>
              <button
                aria-label={"Complete " + t.title}
                onClick={() => finish(t)}
              />
              <div>
                {t.title}
                <small>
                  {t.category || "General"} · {dateLabel(t.dueDate)}
                </small>
              </div>
              <span className={"priority " + t.priority}>{t.priority}</span>
            </div>
          ))}
          {!pending.length && (
            <p>
              {loading
                ? "Loading…"
                : "Nothing pending. Add a task or ask TaskFlow to plan your day."}
            </p>
          )}
          <div className="sheetTitle">
            <h2>Today’s schedule</h2>
            <Link to="/calendar">Calendar ↗</Link>
          </div>
          {schedule.map((t) => (
            <div className="queue" key={t._id}>
              <time>
                {new Date(t.start!).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: zone,
                })}
              </time>
              {t.title}
            </div>
          ))}
          {!schedule.length && (
            <Link to="/planner">Reserve time in the daily planner →</Link>
          )}
        </div>
        <div className="sheet">
          <div className="sheetTitle">
            <h2>Progress</h2>
            <Link to="/analytics">Insights ↗</Link>
          </div>
          <div className="ringbox">
            <div
              className="ring"
              style={{
                background:
                  "conic-gradient(#57e5e2, #9081ff " +
                  rate +
                  "%, var(--line) 0)",
              }}
            >
              <b>{rate}%</b>
            </div>
            <div>
              <strong>
                {done} of {tasks.length}
              </strong>
              <small>Tasks completed</small>
            </div>
          </div>
          <h3>Last 7 days</h3>
          <div className="chartTF">
            {week.map((d) => (
              <div key={d.date} title={d.date + " · " + d.done + " completed"}>
                {d.done}
                <i
                  style={{
                    height:
                      4 +
                      (48 * d.done) / Math.max(1, ...week.map((x) => x.done)),
                  }}
                />
                {new Date(d.date + "T12:00").toLocaleDateString("en", {
                  weekday: "short",
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
      {toast && <Toast message={toast} onClose={() => setToast("")} />}
    </section>
  );
}
