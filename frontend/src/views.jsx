import { useEffect, useId, useRef, useState } from "react";
import { Icon, typeIcon } from "./icons.jsx";
import {
  activityDate,
  activityTypes,
  distanceTypes,
  formatDuration,
  formatTime,
  localDateTime,
  longDate,
  shortDate,
  summarize,
  typeName,
  weekOf,
} from "./journal.js";

export function Dialog({ title, onClose, children, busy = false }) {
  const ref = useRef(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className="dialog"
      ref={ref}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current && !busy) {
          const r = ref.current.getBoundingClientRect();
          if (
            event.clientX < r.left ||
            event.clientX > r.right ||
            event.clientY < r.top ||
            event.clientY > r.bottom
          )
            onClose();
        }
      }}
    >
      <div className="dialog-header">
        <h2 id={id}>{title}</h2>
        <button
          disabled={busy}
          aria-label="Close dialog"
          className="icon-button"
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function LogForm({ onClose, onSave, account }) {
  const [type, setType] = useState("RUNNING");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const time = String(data.get("startTime"));
    if (
      Number.isNaN(new Date(time).getTime()) ||
      time > localDateTime(new Date())
    ) {
      setError("Choose a workout start time in the past.");
      return;
    }
    const metrics = {};
    const note = String(data.get("notes") || "").trim();
    if (note) metrics.notes = note;
    if (data.get("distance")) metrics.distanceKm = Number(data.get("distance"));
    setBusy(true);
    setError("");
    try {
      await onSave({
        type,
        startTime: time + ":00",
        duration: Number(data.get("duration")),
        caloriesBurned:
          data.get("calories") === "" ? null : Number(data.get("calories")),
        additionalMetrics: metrics,
      });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return (
    <Dialog title="Log a workout" onClose={onClose} busy={busy}>
      <p className="dialog-intro">
        {account
          ? "This workout will be saved to your fitness account."
          : "This workout will be saved in this browser."}
      </p>
      <form className="workout-form" onSubmit={submit}>
        <label>
          Activity type
          <select value={type} onChange={(e) => setType(e.target.value)}>
            {Object.entries(activityTypes).map(([key, name]) => (
              <option value={key} key={key}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Start date and time
          <input
            required
            type="datetime-local"
            name="startTime"
            defaultValue={localDateTime(new Date())}
            max={localDateTime(new Date())}
          />
        </label>
        <div className="form-pair">
          <label>
            Duration (min)
            <input
              required
              autoFocus
              name="duration"
              type="number"
              min="1"
              max="10080"
              step="1"
              placeholder="e.g. 35"
            />
          </label>
          <label>
            Calories (kcal)
            <input
              name="calories"
              type="number"
              min="0"
              max="100000"
              step="1"
              placeholder="Optional"
            />
          </label>
        </div>
        {distanceTypes.includes(type) && (
          <label>
            Distance (km)
            <input
              name="distance"
              type="number"
              min="0.01"
              max="10000"
              step="0.01"
              placeholder="Optional"
            />
          </label>
        )}
        <label>
          Workout notes
          <textarea
            name="notes"
            rows="2"
            maxLength="500"
            placeholder="Route, sets or how it felt (optional)"
          />
        </label>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button
            type="button"
            disabled={busy}
            className="button subtle"
            onClick={onClose}
          >
            Cancel
          </button>
          <button className="button primary" disabled={busy}>
            {busy ? "Saving…" : "Save workout"}
            <Icon name="check" size={17} />
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function WorkoutList({ rows, onOpen }) {
  return (
    <ul className="workout-list">
      {rows.map((row) => (
        <li key={row.id}>
          <button onClick={() => onOpen(row)} className="workout-row">
            <span className={"type-tile t-" + row.type}>
              <Icon name={typeIcon(row.type)} size={22} />
            </span>
            <span className="row-main">
              <strong>{typeName(row.type)}</strong>
              <small>
                {shortDate(activityDate(row))} · {formatTime(activityDate(row))}
              </small>
            </span>
            <span className="row-duration">
              {formatDuration(row.duration || 0)}
            </span>
            <Icon name="chev" size={15} />
          </button>
        </li>
      ))}
    </ul>
  );
}

export function Empty({ icon, title, description, action, actionLabel }) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Icon name={icon} size={22} />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action && (
        <button className="text-button" onClick={action}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}

function Stats({ summary, unavailable }) {
  const cells = [
    ["pulse", "Workouts", summary.sessions, ""],
    ["watch", "Training time", summary.duration, "min"],
    [
      "fire",
      "Calories logged",
      summary.sessions && !summary.calorieEntries ? "—" : summary.calories,
      "kcal",
    ],
    ["calendar", "Active days", summary.days, "/ 7"],
  ];
  return (
    <div className="stats">
      {cells.map(([icon, label, value, unit]) => (
        <div className="stat" key={label}>
          <span className="stat-label">
            <Icon name={icon} size={17} />
            {label}
          </span>
          <span className="stat-value">
            {unavailable
              ? "—"
              : typeof value === "number"
                ? value.toLocaleString()
                : value}
            {!unavailable && value !== "—" && unit && <small>{unit}</small>}
          </span>
        </div>
      ))}
    </div>
  );
}

function Volume({ week, summary, unavailable }) {
  const step = Math.max(
    10,
    Math.ceil(Math.max(...summary.minutes) / 3 / 10) * 10,
  );
  const top = step * 3;
  return (
    <div className="card chart-card">
      <div className="card-head">
        <div>
          <h2>Training volume</h2>
          <p>Minutes logged each day</p>
        </div>
        <span className="chart-key">
          <i />
          Minutes
        </span>
      </div>
      <div
        className="chart"
        role="img"
        aria-label={
          unavailable
            ? "Training volume unavailable"
            : week
                .map(
                  (d, i) =>
                    d.toLocaleDateString(undefined, { weekday: "long" }) +
                    " " +
                    summary.minutes[i] +
                    " minutes",
                )
                .join(", ")
        }
      >
        <div className="chart-axis">
          {[top, step * 2, step, 0].map((n) => (
            <span key={n}>{n}</span>
          ))}
        </div>
        <div className="plot">
          <div className="gridlines">
            <i />
            <i />
            <i />
            <i />
          </div>
          <div className="bars">
            {week.map((d, i) => (
              <div
                key={d.toISOString()}
                className="bar-col"
                title={shortDate(d) + " · " + summary.minutes[i] + " min"}
              >
                {summary.minutes[i] > 0 && (
                  <div
                    className="bar"
                    style={{ height: (summary.minutes[i] / top) * 100 + "%" }}
                  >
                    <span>{summary.minutes[i]}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="day-labels">
          {week.map((d) => (
            <span key={d.toISOString()}>
              {d.toLocaleDateString("en", { weekday: "short" }).slice(0, 2)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Overview({
  rows,
  mode,
  busy,
  unavailable,
  onLog,
  onSample,
  onPersonal,
  onOpen,
  onJournal,
}) {
  const [offset, setOffset] = useState(0);
  const week = weekOf(new Date(), offset);
  const summary = summarize(rows, week);
  return (
    <>
      <section className="hero">
        <div className="hero-inner">
          <p className="hero-date">
            <span />{" "}
            {new Date().toLocaleDateString("en", {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </p>
          <h1>
            Training <em>journal</em>
          </h1>
          <p className="hero-copy">
            {rows.length ? "Review your week or add your next session." : "Record your first session to see your training week take shape."}
          </p>
          <div className="hero-actions">
            <button
              className="button lime"
              onClick={mode === "sample" ? onPersonal : onLog}
            >
              <Icon name="plus" size={18} />
              {mode === "sample" ? "Start my journal" : "Log a workout"}
            </button>
            {mode === "device" && (
              <button className="hero-link" onClick={onSample}>
                View sample journal
              </button>
            )}
          </div>
        </div>
      </section>
      <section className="week-section">
        <div className="section-head">
          <div>
            <h2>Weekly overview</h2>
            <p>
              {shortDate(week[0])} – {shortDate(week[6])}
            </p>
          </div>
          <label className="period">
            <Icon name="calendar" size={16} />
            <select
              aria-label="Summary period"
              value={offset}
              onChange={(e) => setOffset(Number(e.target.value))}
            >
              <option value="0">This week</option>
              <option value="-1">Last week</option>
            </select>
          </label>
        </div>
        <Stats summary={summary} unavailable={busy || unavailable} />
      </section>
      <div className="overview-grid">
        <Volume
          week={week}
          summary={summary}
          unavailable={busy || unavailable}
        />
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Recent workouts</h2>
              
            </div>
            <button className="text-button" onClick={onJournal}>
              View log
            </button>
          </div>
          {busy ? (
            <p className="muted card-message">Loading your workouts…</p>
          ) : rows.length ? (
            <WorkoutList rows={rows.slice(0, 3)} onOpen={onOpen} />
          ) : unavailable ? (
            <p className="muted card-message">
              Your workout log is unavailable.
            </p>
          ) : (
            <Empty
              icon="log"
              title="Your first entry goes here"
              description="Log a workout to start your training history."
              action={onLog}
              actionLabel="Log a workout"
            />
          )}
        </section>
      </div>
    </>
  );
}

export function Journal({ rows, onLog, onOpen, busy, unavailable, sample }) {
  const [type, setType] = useState("ALL");
  const [search, setSearch] = useState("");
  const filtered = rows.filter(
    (row) =>
      (type === "ALL" || row.type === type) &&
      (typeName(row.type) + " " + (row.additionalMetrics?.notes || ""))
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  return (
    <>
      <div className="page-title">
        <div>
          
          <h1>
            Activity log<span>.</span>
          </h1>
          <p>Review your workouts and session notes.</p>
        </div>
        {!sample && (
          <button className="button primary" onClick={onLog}>
            <Icon name="plus" size={17} />
            Log a workout
          </button>
        )}
      </div>
      <section className="card journal-card">
        <div className="log-tools">
          <label className="search">
            <Icon name="search" size={18} />
            <input
              aria-label="Search workouts"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search activities or notes"
            />
          </label>
          <select
            aria-label="Filter by activity"
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            <option value="ALL">All activities</option>
            {Object.entries(activityTypes).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>
        {busy ? (
          <p className="card-message">Loading your workouts…</p>
        ) : filtered.length ? (
          <>
            <p className="result-count">
              {filtered.length} {filtered.length === 1 ? "workout" : "workouts"}
            </p>
            <WorkoutList rows={filtered} onOpen={onOpen} />
          </>
        ) : unavailable ? (
          <p className="card-message">Your workout log is unavailable.</p>
        ) : rows.length ? (
          <Empty
            icon="search"
            title="No matching workouts"
            description="Try another activity or search term."
            action={() => {
              setType("ALL");
              setSearch("");
            }}
            actionLabel="Clear filters"
          />
        ) : (
          <Empty
            icon="log"
            title="No workouts yet"
            description="Your saved workouts will appear here."
            action={onLog}
            actionLabel="Log a workout"
          />
        )}
      </section>
    </>
  );
}

export function InsightBody({ entry }) {
  return (
    <div className="insight-body">
      {entry.recommendation && (
        <p className="analysis">{entry.recommendation}</p>
      )}
      {[
        ["Focus areas", entry.improvements],
        ["Next session", entry.suggestions],
        ["Safety notes", entry.safety],
      ].map(
        ([label, items]) =>
          Array.isArray(items) &&
          items.length > 0 && (
            <section key={label}>
              <h4>{label}</h4>
              <ul>
                {items.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </section>
          ),
      )}
    </div>
  );
}

export function Insights({
  rows,
  entries,
  mode,
  configured,
  loading,
  error,
  onRetry,
  onSample,
  onSignIn,
}) {
  const byId = new Map(rows.map((row) => [row.id, row]));
  return (
    <>
      <div className="page-title">
        <div>
          
          <h1>
            Training insights<span>.</span>
          </h1>
          <p>
            {mode === "sample"
              ? "An example of the feedback shown for a workout."
              : "Review the recommendations attached to your sessions."}
          </p>
        </div>
        {mode === "account" && (
          <button
            disabled={loading}
            className="button subtle"
            onClick={onRetry}
          >
            <Icon name="refresh" size={16} />
            {loading ? "Checking…" : "Refresh"}
          </button>
        )}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {mode === "device" ? (
        <div className="card">
          <Empty
            icon="spark"
            title="AI coaching uses your fitness account"
            description={
              configured
                ? "Sign in to log workouts with your account and receive personalized feedback."
                : "This journal is saved on your device. AI feedback is available when the fitness services are connected."
            }
            action={configured ? onSignIn : onSample}
            actionLabel={configured ? "Sign in" : "Explore sample insights"}
          />
        </div>
      ) : entries.length ? (
        <div className="insight-grid">
          {entries.map((entry) => {
            const row = byId.get(entry.activityId);
            const d = entry.createdAt || row?.startTime;
            return (
              <article
                key={entry.id || entry.activityId}
                className="card insight-card"
              >
                <div className="insight-top">
                  <span className={"type-tile t-" + (row?.type || entry.type)}>
                    <Icon name={typeIcon(row?.type || entry.type)} />
                  </span>
                  <div>
                    <h2>{typeName(row?.type || entry.type)}</h2>
                    <p>{d ? longDate(new Date(d)) : "Workout feedback"}</p>
                  </div>
                </div>
                <InsightBody entry={entry} />
              </article>
            );
          })}
        </div>
      ) : (
        <div className="card">
          <Empty
            icon="spark"
            title={
              loading
                ? "Checking for feedback…"
                : error
                  ? "Feedback is unavailable"
                  : rows.length
                    ? "No feedback yet"
                    : "Your insights start with a workout"
            }
            description={
              error
                ? "Refresh to check the AI service again."
                : rows.length
                  ? "Recommendations appear after the AI service processes a workout. You can check again here."
                  : "Log a workout in your account to request a recommendation."
            }
          />
        </div>
      )}
    </>
  );
}

export function Detail({ row, insight, feedback, mode, onClose }) {
  const metrics = row.additionalMetrics || {};
  return (
    <Dialog title={typeName(row.type)} onClose={onClose}>
      <p className="dialog-intro">
        {longDate(activityDate(row))} · {formatTime(activityDate(row))}
      </p>
      <dl className="detail-stats">
        <div>
          <dt>Training time</dt>
          <dd>{formatDuration(row.duration || 0)}</dd>
        </div>
        <div>
          <dt>Calories</dt>
          <dd>
            {row.caloriesBurned == null ? "—" : row.caloriesBurned + " kcal"}
          </dd>
        </div>
        {metrics.distanceKm != null && (
          <div>
            <dt>Distance</dt>
            <dd>{metrics.distanceKm} km</dd>
          </div>
        )}
      </dl>
      {metrics.notes && (
        <section className="detail-note">
          <h3>Session notes</h3>
          <p>{String(metrics.notes)}</p>
        </section>
      )}
      {Object.entries(metrics)
        .filter(([k]) => !["notes", "distanceKm"].includes(k))
        .map(([k, v]) => (
          <p key={k} className="detail-extra">
            <strong>{k}</strong>{" "}
            {typeof v === "object" ? JSON.stringify(v) : String(v)}
          </p>
        ))}
      {mode !== "device" && (
        <section className="detail-note">
          <h3>
            <Icon name="spark" size={18} />
            {mode === "sample" ? "Sample feedback" : "Training insights"}
          </h3>
          {feedback ||
            (insight ? (
              <InsightBody entry={insight} />
            ) : (
              <p>There is no recommendation for this workout yet.</p>
            ))}
        </section>
      )}
    </Dialog>
  );
}
