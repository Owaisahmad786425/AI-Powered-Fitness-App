export const activityTypes = {
  RUNNING: "Running",
  WALKING: "Walking",
  CYCLING: "Cycling",
  SWIMMING: "Swimming",
  WEIGHT_TRAINING: "Weight training",
  YOGA: "Yoga",
  HIIT: "HIIT",
  CARDIO: "Cardio",
  STRETCHING: "Stretching",
  CHEATING: "Cheat day",
  OTHER: "Other",
};

export const storagePrefix = "paceform.workout.v1.";
export const distanceTypes = ["RUNNING", "WALKING", "CYCLING", "SWIMMING"];

export function localDateTime(date) {
  const pad = (number) => String(number).padStart(2, "0");
  return (
    date.getFullYear() +
    "-" +
    pad(date.getMonth() + 1) +
    "-" +
    pad(date.getDate()) +
    "T" +
    pad(date.getHours()) +
    ":" +
    pad(date.getMinutes())
  );
}

export function activityDate(row) {
  return new Date(row.startTime || row.createdAt);
}

export function sorted(rows) {
  return [...rows].sort((a, b) => activityDate(b) - activityDate(a));
}

export const accountPrefix = (subject) => "paceform.account.v1." + encodeURIComponent(subject) + ".";

export function readDevice(storage, prefix = storagePrefix) {
  const rows = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith(prefix)) continue;
    try {
      const item = JSON.parse(storage.getItem(key));
      if (
        item?.id &&
        item.type &&
        Number.isFinite(activityDate(item).getTime())
      )
        rows.push(item);
    } catch {
      /* An unreadable entry should not hide other workouts. */
    }
  }
  return sorted(rows);
}

export function storeWorkout(storage, record) {
  const row = { ...record, id: crypto.randomUUID() };
  storage.setItem(storagePrefix + row.id, JSON.stringify(row));
  return row;
}

export function weekOf(date = new Date(), offset = 0) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7) + offset * 7);
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(start);
    day.setDate(day.getDate() + index);
    return day;
  });
}

export function summarize(rows, week) {
  const minutes = Array(7).fill(0);
  const active = new Set();
  const keys = week.map((day) => localDateTime(day).slice(0, 10));
  let sessions = 0;
  let calories = 0;
  let calorieEntries = 0;
  for (const row of rows) {
    const i = keys.indexOf(localDateTime(activityDate(row)).slice(0, 10));
    if (i < 0) continue;
    active.add(i);
    sessions++;
    minutes[i] += Number(row.duration) || 0;
    if (row.caloriesBurned != null) {
      calories += Number(row.caloriesBurned) || 0;
      calorieEntries++;
    }
  }
  return {
    minutes,
    sessions,
    duration: minutes.reduce((a, b) => a + b, 0),
    calories,
    calorieEntries,
    days: active.size,
  };
}

export const typeName = (type) =>
  activityTypes[type] ||
  String(type || "Workout")
    .replaceAll("_", " ")
    .toLowerCase();
export const shortDate = (date) =>
  date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
export const longDate = (date) =>
  date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
export const formatTime = (date) =>
  date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
export const formatDuration = (minutes) =>
  minutes >= 60
    ? Math.floor(minutes / 60) +
      "h" +
      (minutes % 60 ? " " + (minutes % 60) + "m" : "")
    : minutes + " min";

export function sampleJournal(now = new Date()) {
  const entries = [
    [0, "RUNNING", 38, 310, 5.2, "Evening loop"],
    [1, "WEIGHT_TRAINING", 45, 240, null, "Upper body session"],
    [3, "CYCLING", 52, 410, 17.4, "Riverside ride"],
    [5, "WALKING", 28, 115, 2.6, "Lunchtime walk"],
    [7, "RUNNING", 34, 270, 4.7, "Easy run"],
    [9, "YOGA", 30, 95, null, "Morning flow"],
    [12, "CYCLING", 46, 360, 14.1, "Weekend ride"],
  ];
  const workouts = entries.map(
    ([days, type, duration, caloriesBurned, distanceKm, notes], i) => {
      const time = new Date(now);
      time.setDate(time.getDate() - days);
      if (days !== 0) time.setHours(i % 2 ? 7 : 17, 15, 0, 0);
      return {
        id: "sample-" + i,
        type,
        duration,
        caloriesBurned,
        startTime: localDateTime(time),
        additionalMetrics: { notes, ...(distanceKm ? { distanceKm } : {}) },
      };
    },
  );
  return {
    workouts,
    insights: [
      {
        id: "sample-insight",
        activityId: workouts[0].id,
        type: "RUNNING",
        createdAt: workouts[0].startTime,
        recommendation:
          "You covered 5.2 km in 38 minutes on your evening loop. That gives you a reference for comparing the same route over time.",
        improvements: ["Add a short note about how the final kilometre felt."],
        suggestions: [
          "Repeat the route on another day and compare your time and effort.",
        ],
        safety: [],
      },
    ],
  };
}
