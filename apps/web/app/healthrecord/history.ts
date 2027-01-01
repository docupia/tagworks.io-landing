// Health Record: the rules for illnesses, injuries and what followed, kept free of
// React so tests can check them. Everything is stored on the device as one Store.
//
// A condition is one illness, injury, operation, allergy… with a state. Its timeline
// is a list of events (a visit, a symptom, a test). Old things are rarely remembered
// to the day, so a condition's dates may be a year, a month or a full date.
//
// This app only records. It gives no diagnosis, advice or judgement about the entries.

export const CONDITION_KINDS = ["illness", "injury", "surgery", "allergy", "vaccine", "checkup", "other"] as const;
export type ConditionKind = (typeof CONDITION_KINDS)[number];
/** active: being treated. managing: long-term, kept under control. resolved: over. */
export const STATES = ["active", "managing", "resolved"] as const;
export type State = (typeof STATES)[number];
export const EVENT_KINDS = ["visit", "symptom", "medicine", "test", "treatment", "note"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];
export const BLOOD_TYPES = ["", "A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"] as const;
export type BloodType = (typeof BLOOD_TYPES)[number];

export interface Condition {
  id: string;
  kind: ConditionKind;
  name: string;
  state: State;
  /** YYYY, YYYY-MM or YYYY-MM-DD. */
  start: string;
  /** Same shapes; only when resolved. */
  end?: string;
  /** Body part ("left ankle"). */
  part: string;
  /** Hospital or doctor. */
  place: string;
  /** What is being taken for it now. */
  medicines: string;
  /** YYYY-MM-DD */
  nextVisit?: string;
  memo: string;
}

export interface HealthEvent {
  id: string;
  conditionId: string;
  /** YYYY-MM-DD */
  date: string;
  kind: EventKind;
  text: string;
}

export type ConditionInput = Omit<Condition, "id">;
export type EventInput = Omit<HealthEvent, "id" | "conditionId">;

export interface Store {
  version: 1;
  conditions: Condition[];
  events: HealthEvent[];
  profile: { blood: BloodType };
}

export const MAX_NAME = 60;
export const MAX_TEXT = 120;
export const MAX_MEMO = 1000;
export const MIN_YEAR = 1900;

const FULL = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[^\u0000-\u001f\u007f]{1,90}$/;
const oneOf = <T extends string>(list: readonly T[], value: unknown): value is T => typeof value === "string" && (list as readonly string[]).includes(value);

export function newId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export const emptyStore = (): Store => ({ version: 1, conditions: [], events: [], profile: { blood: "" } });

const line = (value: unknown, max: number) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
/** Memos keep their line breaks. */
const block = (value: unknown, max: number) => String(value ?? "").replace(/\r\n?/g, "\n").replace(/[^\S\n]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);

/** A real calendar day. */
export function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !FULL.test(value) || Number(value.slice(0, 4)) < MIN_YEAR) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
}

/** YYYY, YYYY-MM or a real YYYY-MM-DD. */
export function isPartialDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (/^\d{4}$/.test(value)) return Number(value) >= MIN_YEAR;
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return Number(value.slice(0, 4)) >= MIN_YEAR;
  return isDay(value);
}

/** Year, month and day boxes → a partial date. A day without a month is not one; null when it can't be read. */
export function joinDate(year: string, month: string, day: string): string | null {
  const text = [year.trim(), month && month.padStart(2, "0"), day && day.padStart(2, "0")];
  if (!text[1] && text[2]) return null;
  const value = text.filter(Boolean).join("-");
  return isPartialDate(value) ? value : null;
}

/** Compares only as far as both are known, so "2024" neither precedes nor follows "2024-05". */
export function comparePartial(a: string, b: string): number {
  const length = Math.min(a.length, b.length);
  return a.slice(0, length).localeCompare(b.slice(0, length));
}

export function validCondition(input: ConditionInput, today?: string): ConditionInput | null {
  const name = line(input.name, MAX_NAME);
  if (!name || !oneOf(CONDITION_KINDS, input.kind) || !oneOf(STATES, input.state) || !isPartialDate(input.start)) return null;
  if (today && comparePartial(input.start, today) > 0) return null;
  const end = input.state === "resolved" && input.end ? input.end : undefined;
  if (end !== undefined && (!isPartialDate(end) || comparePartial(end, input.start) < 0 || (today && comparePartial(end, today) > 0))) return null;
  if (input.nextVisit && !isDay(input.nextVisit)) return null;
  return {
    kind: input.kind, name, state: input.state, start: input.start, ...(end ? { end } : {}),
    part: line(input.part, MAX_TEXT), place: line(input.place, MAX_TEXT), medicines: line(input.medicines, MAX_TEXT * 2),
    ...(input.nextVisit ? { nextVisit: input.nextVisit } : {}),
    memo: block(input.memo, MAX_MEMO),
  };
}

export function validEvent(input: EventInput, today?: string): EventInput | null {
  const text = block(input.text, MAX_MEMO);
  if (!text || !oneOf(EVENT_KINDS, input.kind) || !isDay(input.date) || (today && input.date > today)) return null;
  return { date: input.date, kind: input.kind, text };
}

// ---- Changes ----

export function addCondition(store: Store, input: ConditionInput, id = newId()): Store {
  const clean = validCondition(input);
  return clean ? { ...store, conditions: [...store.conditions, { id, ...clean }] } : store;
}

export function updateCondition(store: Store, id: string, input: ConditionInput): Store {
  const clean = validCondition(input);
  return clean ? { ...store, conditions: store.conditions.map((item) => (item.id === id ? { id, ...clean } : item)) } : store;
}

/** Deleting a condition deletes its timeline too. */
export function removeCondition(store: Store, id: string): Store {
  return { ...store, conditions: store.conditions.filter((item) => item.id !== id), events: store.events.filter((event) => event.conditionId !== id) };
}

export function addEvent(store: Store, conditionId: string, input: EventInput): Store {
  const clean = validEvent(input);
  if (!clean || !store.conditions.some((item) => item.id === conditionId)) return store;
  return { ...store, events: [...store.events, { id: newId(), conditionId, ...clean }] };
}

export const removeEvent = (store: Store, id: string): Store => ({ ...store, events: store.events.filter((event) => event.id !== id) });

// ---- Lists ----

/** A condition's timeline, newest first. */
export function eventsOf(store: Store, conditionId: string): HealthEvent[] {
  return store.events.filter((event) => event.conditionId === conditionId).map((event, index) => ({ event, index }))
    .sort((a, b) => b.event.date.localeCompare(a.event.date) || b.index - a.index).map(({ event }) => event);
}

const byStart = (a: Condition, b: Condition) => b.start.localeCompare(a.start) || a.name.localeCompare(b.name);

export interface Filter { state: "all" | "current" | "resolved"; kind: ConditionKind | "all"; query: string }

/** Newest first. The search also looks inside the timeline. */
export function filterConditions(store: Store, filter: Filter): Condition[] {
  const words = filter.query.toLowerCase().split(/\s+/).filter(Boolean);
  return store.conditions.filter((item) => {
    if (filter.kind !== "all" && item.kind !== filter.kind) return false;
    if (filter.state !== "all" && (item.state === "resolved") !== (filter.state === "resolved")) return false;
    if (!words.length) return true;
    const text = [item.name, item.part, item.place, item.medicines, item.memo, item.start,
      ...store.events.filter((event) => event.conditionId === item.id).map((event) => event.text)].join("\n").toLowerCase();
    return words.every((word) => text.includes(word));
  }).sort(byStart);
}

/** Visits still ahead (today included), soonest first. */
export function nextVisits(store: Store, today: string): Condition[] {
  return store.conditions.filter((item) => item.nextVisit && item.nextVisit >= today).sort((a, b) => a.nextVisit!.localeCompare(b.nextVisit!));
}

// ---- The summary to show a doctor ----

export interface SummaryLabels {
  title: string; blood: string; allergies: string; current: string; medicines: string; surgeries: string; past: string; none: string;
  formatDate: (value: string) => string;
}

/** Plain text in the order a clinic usually asks: allergies, what is going on, medicines, operations, the rest. */
export function summaryText(store: Store, labels: SummaryLabels): string {
  const all = [...store.conditions].sort(byStart);
  const describe = (item: Condition) => {
    const dates = item.end ? `${labels.formatDate(item.start)} – ${labels.formatDate(item.end)}` : labels.formatDate(item.start);
    return `- ${item.name} (${[item.part, dates, item.place].filter(Boolean).join(" · ")})`;
  };
  const current = all.filter((item) => item.state !== "resolved" && !["allergy", "surgery", "vaccine", "checkup"].includes(item.kind));
  const sections: [string, string[], boolean][] = [
    // An empty allergy or medicine list says "nothing recorded", never "none": silence here could mislead.
    [labels.allergies, all.filter((item) => item.kind === "allergy" && item.state !== "resolved").map(describe), true],
    [labels.current, current.map(describe), false],
    [labels.medicines, all.filter((item) => item.medicines && item.state !== "resolved").map((item) => `- ${item.medicines} (${item.name})`), true],
    [labels.surgeries, all.filter((item) => item.kind === "surgery").map(describe), false],
    [labels.past, all.filter((item) => item.state === "resolved" && ["illness", "injury", "allergy", "other"].includes(item.kind)).map(describe), false],
  ];
  const parts = [labels.title + (store.profile.blood ? `\n${labels.blood}: ${store.profile.blood}` : "")];
  for (const [heading, lines, always] of sections) {
    if (lines.length || always) parts.push(`[${heading}]\n${lines.length ? lines.join("\n") : labels.none}`);
  }
  return parts.join("\n\n");
}

// ---- Saved data ----

/** Reads a saved or imported store; null when the shape is wrong (nothing is half-loaded). */
export function parseStore(raw: unknown): Store | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Record<string, unknown>;
  if (data.version !== 1 || !Array.isArray(data.conditions) || !Array.isArray(data.events)) return null;
  const conditions: Condition[] = [];
  for (const item of data.conditions as Record<string, unknown>[]) {
    const clean = item && typeof item === "object" && typeof item.id === "string" && ID.test(item.id) ? validCondition(item as unknown as ConditionInput) : null;
    if (!clean) return null;
    conditions.push({ id: item.id as string, ...clean });
  }
  const ids = new Set(conditions.map((item) => item.id));
  if (ids.size !== conditions.length) return null;
  const events: HealthEvent[] = [];
  for (const item of data.events as Record<string, unknown>[]) {
    const clean = item && typeof item === "object" && typeof item.id === "string" && ID.test(item.id) ? validEvent(item as unknown as EventInput) : null;
    if (!clean || !ids.has(item.conditionId as string)) return null;
    events.push({ id: item.id as string, conditionId: item.conditionId as string, ...clean });
  }
  const blood = (data.profile as { blood?: unknown } | undefined)?.blood;
  return { version: 1, conditions, events, profile: { blood: oneOf(BLOOD_TYPES, blood) ? blood : "" } };
}
