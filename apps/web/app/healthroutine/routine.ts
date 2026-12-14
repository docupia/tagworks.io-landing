// Health Routine: the rules for routines, daily logs and morning weights, kept free of
// React so tests can check them. Everything is stored on the device as one Store.
//
// A routine is either a check (done or not) or a count with a daily target ("30 push-ups").
// Each has a time of day; the Today list runs in that order and flags what is past due.
// Weight is one reading a day (the morning one), always stored in kg.

export const ROUTINE_KINDS = ["check", "count"] as const;
export type RoutineKind = (typeof ROUTINE_KINDS)[number];

export interface Routine {
  id: string;
  name: string;
  kind: RoutineKind;
  /** Daily target for a count (1 for a check). */
  target: number;
  /** Shown after counts: "회", "min", "잔"… */
  unit: string;
  /** HH:MM, the time of day it is due. */
  time: string;
  /** YYYY-MM-DD: days before it are not counted. */
  since: string;
  /** YYYY-MM-DD: stopped; the history before it stays. */
  stopped?: string;
}

/** kg by default; lb (US), 斤 jin (Chinese-speaking places, 500 g) and st stone (UK) can be chosen. */
export const WEIGHT_UNITS = ["kg", "lb", "jin", "st"] as const;
export type WeightUnit = (typeof WEIGHT_UNITS)[number];
/** How many of each unit make one kg. */
const PER_KG: Record<WeightUnit, number> = { kg: 1, lb: 2.20462262, jin: 2, st: 0.157473044 };
/** What is shown after a number. */
export const WEIGHT_SYMBOLS: Record<WeightUnit, string> = { kg: "kg", lb: "lb", jin: "斤", st: "st" };

export function isWeightUnit(value: unknown): value is WeightUnit {
  return typeof value === "string" && (WEIGHT_UNITS as readonly string[]).includes(value);
}

export interface Store {
  version: 1;
  routines: Routine[];
  /** date → routine id → count (a check is 1). */
  logs: Record<string, Record<string, number>>;
  /** date → kg */
  weights: Record<string, number>;
  settings: { weightUnit: WeightUnit; goalKg?: number; weighTime: string };
}

export const MAX_NAME = 40;
export const MAX_UNIT = 8;
export const MAX_COUNT = 100_000;
export const MIN_KG = 20;
export const MAX_KG = 400;

const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function newId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function emptyStore(): Store {
  return { version: 1, routines: [], logs: {}, weights: {}, settings: { weightUnit: "kg", weighTime: "07:00" } };
}

export function addDays(date: string, delta: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + delta));
  return next.toISOString().slice(0, 10);
}

/** Dates from `end` going back `count` days, oldest first. */
export function lastDays(end: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) => addDays(end, index - count + 1));
}

export function cleanName(input: string): string {
  return String(input).replace(/\s+/g, " ").trim().slice(0, MAX_NAME);
}

export function cleanUnit(input: string): string {
  return String(input).replace(/\s+/g, " ").trim().slice(0, MAX_UNIT);
}

export function isTime(value: unknown): value is string {
  return typeof value === "string" && TIME.test(value);
}

export function parseCount(input: string | number): number | null {
  const text = String(input).replace(/[\s,._]/g, "");
  if (!/^\d+$/.test(text)) return null;
  const value = Number(text);
  return value <= MAX_COUNT ? value : null;
}

/** "72.4", "72,4", "160 lb", "145斤" → kg (two decimals), read in the person's unit. Null outside 20–400 kg. */
export function parseWeight(input: string, unit: WeightUnit): number | null {
  const text = String(input).trim().replace(",", ".").replace(/\s*(kg|lbs?|st|斤|파운드|킬로|근|스톤)?$/i, "");
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(text)) return null;
  const kg = Number(text) / PER_KG[unit];
  if (kg < MIN_KG || kg > MAX_KG) return null;
  return Math.round(kg * 100) / 100;
}

/** kg shown in the person's unit, one decimal. */
export function displayWeight(kg: number, unit: WeightUnit): number {
  return Math.round(kg * PER_KG[unit] * 10) / 10;
}

// ---- Routines ----

export function activeOn(routine: Routine, date: string): boolean {
  return routine.since <= date && (!routine.stopped || date < routine.stopped);
}

/** Routines that count on `date`, by time of day, then name. */
export function routinesOn(store: Store, date: string): Routine[] {
  return store.routines
    .filter((routine) => activeOn(routine, date))
    .sort((a, b) => a.time.localeCompare(b.time) || a.name.localeCompare(b.name));
}

export function valueOf(store: Store, date: string, routineId: string): number {
  return store.logs[date]?.[routineId] ?? 0;
}

export function isDone(routine: Routine, value: number): boolean {
  return value >= (routine.kind === "check" ? 1 : routine.target);
}

/** Sets a day's count (a check is 0 or 1). 0 removes the entry. */
export function setValue(store: Store, date: string, routineId: string, value: number): Store {
  const day = { ...(store.logs[date] ?? {}) };
  if (value > 0) day[routineId] = Math.min(MAX_COUNT, Math.floor(value));
  else delete day[routineId];
  const logs = { ...store.logs };
  if (Object.keys(day).length) logs[date] = day;
  else delete logs[date];
  return { ...store, logs };
}

export type DueState = "done" | "partial" | "late" | "upcoming";

/** For the Today list: done, started, past its time (only today), or still ahead. */
export function dueState(routine: Routine, value: number, date: string, today: string, now: string): DueState {
  if (isDone(routine, value)) return "done";
  if (value > 0) return "partial";
  if (date < today || (date === today && routine.time <= now)) return "late";
  return "upcoming";
}

/** Days in a row it was done, ending today (or yesterday, while today is still open). */
export function streak(store: Store, routine: Routine, today: string): number {
  let day = isDone(routine, valueOf(store, today, routine.id)) ? today : addDays(today, -1);
  let count = 0;
  while (activeOn(routine, day) && isDone(routine, valueOf(store, day, routine.id))) {
    count += 1;
    day = addDays(day, -1);
  }
  return count;
}

/** Share of the day's routines done (null when there were none). */
export function dayRate(store: Store, date: string): number | null {
  const routines = routinesOn(store, date);
  if (!routines.length) return null;
  return routines.filter((routine) => isDone(routine, valueOf(store, date, routine.id))).length / routines.length;
}

export interface RoutineInput {
  name: string;
  kind: RoutineKind;
  target: number;
  unit: string;
  time: string;
}

export function validRoutine(input: RoutineInput): RoutineInput | null {
  const name = cleanName(input.name);
  if (!name || !(ROUTINE_KINDS as readonly string[]).includes(input.kind) || !isTime(input.time)) return null;
  const target = input.kind === "check" ? 1 : input.target;
  if (!Number.isInteger(target) || target < 1 || target > MAX_COUNT) return null;
  return { name, kind: input.kind, target, unit: input.kind === "check" ? "" : cleanUnit(input.unit), time: input.time };
}

export function addRoutine(store: Store, input: RoutineInput, today: string): Store {
  const clean = validRoutine(input);
  if (!clean) return store;
  return { ...store, routines: [...store.routines, { id: newId(), ...clean, since: today }] };
}

/** Edits apply to every day (past counts are kept as numbers; "done" follows the new target). */
export function updateRoutine(store: Store, id: string, input: RoutineInput): Store {
  const clean = validRoutine(input);
  if (!clean) return store;
  return { ...store, routines: store.routines.map((routine) => (routine.id === id ? { ...routine, ...clean } : routine)) };
}

/**
 * Stopping keeps the history (the routine leaves the list from today on). A routine with
 * no history at all, or stopped on the day it started, is simply removed.
 */
export function stopRoutine(store: Store, id: string, today: string): Store {
  const routine = store.routines.find((item) => item.id === id);
  if (!routine) return store;
  const hasHistory = Object.entries(store.logs).some(([date, day]) => date < today && day[id]);
  if (!hasHistory || routine.since >= today) {
    const logs = Object.fromEntries(Object.entries(store.logs)
      .map(([date, day]) => [date, Object.fromEntries(Object.entries(day).filter(([key]) => key !== id))] as const)
      .filter(([, day]) => Object.keys(day).length));
    return { ...store, routines: store.routines.filter((item) => item.id !== id), logs };
  }
  return { ...store, routines: store.routines.map((item) => (item.id === id ? { ...item, stopped: today } : item)) };
}

// ---- Weight ----

export function setWeight(store: Store, date: string, kg: number | null): Store {
  const weights = { ...store.weights };
  if (kg === null) delete weights[date];
  else weights[date] = kg;
  return { ...store, weights };
}

/** Readings oldest first. */
export function weightSeries(store: Store): { date: string; kg: number }[] {
  return Object.entries(store.weights).sort(([a], [b]) => a.localeCompare(b)).map(([date, kg]) => ({ date, kg }));
}

/** The latest reading on or before `date`. */
export function weightOnOrBefore(store: Store, date: string): { date: string; kg: number } | null {
  const series = weightSeries(store).filter((point) => point.date <= date);
  return series.at(-1) ?? null;
}

export interface WeightChange {
  current: { date: string; kg: number } | null;
  /** Against the previous reading, the reading from about a week before, and the first one. */
  previous: number | null;
  week: number | null;
  start: number | null;
  /** kg still to go to the goal, 0 once reached (losing or gaining, by where the first reading was). */
  toGoal: number | null;
}

const round = (value: number) => Math.round(value * 100) / 100;

function toGoal(first: number, current: number, goal: number): number {
  const losing = first >= goal;
  const left = losing ? current - goal : goal - current;
  return left <= 0 ? 0 : round(left);
}

export function weightChange(store: Store, date: string): WeightChange {
  const series = weightSeries(store).filter((point) => point.date <= date);
  const current = series.at(-1) ?? null;
  if (!current) return { current: null, previous: null, week: null, start: null, toGoal: null };
  const before = series.slice(0, -1);
  const previous = before.at(-1);
  const weekAgo = [...before].reverse().find((point) => point.date <= addDays(current.date, -7));
  const first = series[0];
  return {
    current,
    previous: previous ? round(current.kg - previous.kg) : null,
    week: weekAgo ? round(current.kg - weekAgo.kg) : null,
    start: first !== current ? round(current.kg - first.kg) : null,
    toGoal: store.settings.goalKg ? toGoal(first.kg, current.kg, store.settings.goalKg) : null,
  };
}

// ---- Saved data ----

/** Reads a saved or imported store; null when the shape is wrong (nothing is half-loaded). */
export function parseStore(raw: unknown): Store | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Record<string, unknown>;
  if (data.version !== 1 || !Array.isArray(data.routines) || !data.logs || typeof data.logs !== "object" || !data.weights || typeof data.weights !== "object") return null;
  const routines: Routine[] = [];
  for (const item of data.routines) {
    const routine = item as Record<string, unknown>;
    if (!routine || typeof routine.id !== "string" || typeof routine.since !== "string" || !DATE.test(routine.since)) return null;
    const clean = validRoutine({
      name: String(routine.name ?? ""), kind: routine.kind as RoutineKind, target: Number(routine.target),
      unit: String(routine.unit ?? ""), time: String(routine.time ?? ""),
    });
    if (!clean) return null;
    const stopped = typeof routine.stopped === "string" && DATE.test(routine.stopped) ? routine.stopped : undefined;
    routines.push({ id: routine.id, ...clean, since: routine.since, ...(stopped ? { stopped } : {}) });
  }
  const logs: Store["logs"] = {};
  for (const [date, day] of Object.entries(data.logs as Record<string, unknown>)) {
    if (!DATE.test(date) || !day || typeof day !== "object") return null;
    const values: Record<string, number> = {};
    for (const [id, value] of Object.entries(day as Record<string, unknown>)) {
      if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > MAX_COUNT) return null;
      if (value > 0) values[id] = value;
    }
    if (Object.keys(values).length) logs[date] = values;
  }
  const weights: Store["weights"] = {};
  for (const [date, kg] of Object.entries(data.weights as Record<string, unknown>)) {
    if (!DATE.test(date) || typeof kg !== "number" || !(kg >= MIN_KG && kg <= MAX_KG)) return null;
    weights[date] = kg;
  }
  const settings = (data.settings ?? {}) as Record<string, unknown>;
  const goalKg = typeof settings.goalKg === "number" && settings.goalKg >= MIN_KG && settings.goalKg <= MAX_KG ? settings.goalKg : undefined;
  return {
    version: 1, routines, logs, weights,
    settings: {
      weightUnit: isWeightUnit(settings.weightUnit) ? settings.weightUnit : "kg",
      weighTime: isTime(settings.weighTime) ? settings.weighTime : "07:00",
      ...(goalKg ? { goalKg } : {}),
    },
  };
}
