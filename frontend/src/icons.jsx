const paths = {
  grid: ["M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"],
  book: [
    "M4 4h6a4 4 0 0 1 3 1.5A4 4 0 0 1 16 4h4v15h-5a3 3 0 0 0-2 1 3 3 0 0 0-2-1H4z",
    "M13 6v14",
  ],
  spark: [
    "m12 3 1.9 5.6L19 11l-5.1 2.3L12 19l-2-5.7L5 11l5-2.4z",
    "m20 2 .7 2.2L23 5l-2.3.8L20 8l-.8-2.2L17 5l2.2-.8z",
  ],
  plus: ["M12 5v14M5 12h14"],
  arrow: ["M4 12h15m-6-6 6 6-6 6"],
  chev: ["m9 5 7 7-7 7"],
  down: ["m6 9 6 6 6-6"],
  close: ["m6 6 12 12M18 6 6 18"],
  watch: [
    "M9 2h6m-3 0v3m6 1 2-2",
    "M20 13a8 8 0 1 1-16 0 8 8 0 0 1 16 0z",
    "M12 9v4l2 1",
  ],
  fire: [
    "M13 2c1 6-4 7-3 11 2 0 3-2 4-4 4 3 6 6 4 10-3 5-12 4-13-2-1-4 2-8 5-10 0 2 0 3 1 3 2-2 2-5 2-8z",
  ],
  pulse: ["M2 13h5l3-8 4 15 3-9 2 2h3"],
  calendar: ["M4 6h16v15H4z", "M4 10h16M8 3v6m8-6v6"],
  device: ["M3 5h18v12H3zM8 21h8m-4-4v4"],
  run: [
    "M13 5a1.7 1.7 0 1 0 0-3.4A1.7 1.7 0 0 0 13 5z",
    "m4 12 3-5 5-1 3 4 4 1m-10 1 3-5m-3 5 4 3-1 6m-3-9-3 6-5 2",
  ],
  bike: [
    "M8 16a3.6 3.6 0 1 1-7.2 0A3.6 3.6 0 0 1 8 16zm15 0a3.6 3.6 0 1 1-7.2 0A3.6 3.6 0 0 1 23 16z",
    "m4.5 16 4.2-8L13 16H5m8 0 4-7m2.5 7L16 4h-3M6 8h5",
  ],
  weight: [
    "m5 6 3-3 4 4-3 3zm-3 3 3-3 4 4-3 3zm10 8 3-3 4 4-3 3zm3-3 3-3 4 4-3 3zM9 9l6 6",
  ],
  swim: [
    "M2 18q2 2 4 0t4 0 4 0 4 0 4 0m-20 4q2-2 4 0t4 0 4 0 4 0 4 0",
    "m5 15 6-6-4-3 2-2 7 5-4 6",
    "M19 9a2 2 0 1 1-4 0 2 2 0 0 1 4 0z",
  ],
  leaf: ["M20 3c0 10-1 16-10 16-4 0-6-3-6-6 0-6 8-6 16-10zM3 21l12-12"],
  log: ["M5 4h14v17H5zM8 8h8m-8 4h8m-8 4h5"],
  check: ["m4 12 5 5 11-11"],
  search: ["M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0zm-2 5 6 6"],
  user: ["M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM4 21v-1a8 8 0 0 1 16 0v1"],
  back: ["M20 12H4m6-6-6 6 6 6"],
  refresh: [
    "M20 7v5h-5M4 17v-5h5",
    "M6 8a7 7 0 0 1 12-2l2 3M4 15l2 3a7 7 0 0 0 12-2",
  ],
  range: ["M5 19 19 5m-9 0h9v9"],
};
export const typeIcon = (t) =>
  ({
    RUNNING: "run",
    WALKING: "run",
    CYCLING: "bike",
    SWIMMING: "swim",
    WEIGHT_TRAINING: "weight",
    YOGA: "leaf",
    STRETCHING: "leaf",
  })[t] || "pulse";
export function Icon({ name, size = 20 }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {(paths[name] || paths.pulse).map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}
export function Brand() {
  return (
    <span className="brand">
      <img alt="" width="33" height="33" src="/icon.svg" />
      Paceform<span className="brand-dot">.</span>
    </span>
  );
}
