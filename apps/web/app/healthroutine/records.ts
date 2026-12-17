// Health Routine ↔ sync records (see lib/app-sync/records.ts for the sync rules).
//
//   settings                      weight unit, weigh-in time, goal
//   routine:<id>                  one routine (name, kind, target, time, since, stopped)
//   log:<YYYY-MM-DD>:<routineId>  one routine's count on one day (a check is 1)
//   weight:<YYYY-MM-DD>           the day's weight, in kg
//
// A count of 0 is no record (the log is deleted), as in the app's own store.

import type { RecordAdapter, RecordData, Records } from "@/lib/app-sync/records";
import { emptyStore, isTime, isWeightUnit, MAX_COUNT, MAX_KG, MIN_KG, validRoutine, type Routine, type RoutineKind, type Store } from "./routine";

const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const ID = /^[^\u0000-\u001f\u007f]{1,90}$/;

function readRoutine(id: string, data: Record<string, unknown>): Routine | null {
  if (data.id !== id || typeof data.since !== "string" || !DATE.test(data.since)) return null;
  if (data.stopped !== undefined && (typeof data.stopped !== "string" || !DATE.test(data.stopped))) return null;
  const clean = validRoutine({
    name: String(data.name ?? ""), kind: data.kind as RoutineKind, target: Number(data.target), unit: String(data.unit ?? ""), time: String(data.time ?? ""),
  });
  if (!clean) return null;
  return { id, ...clean, since: data.since, ...(typeof data.stopped === "string" ? { stopped: data.stopped } : {}) };
}

export function validateRecord(id: string, raw: unknown): RecordData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const data = raw as Record<string, unknown>;
  if (id === "settings") {
    if (!isWeightUnit(data.weightUnit) || !isTime(data.weighTime)) return null;
    if (data.goalKg !== undefined && !(typeof data.goalKg === "number" && data.goalKg >= MIN_KG && data.goalKg <= MAX_KG)) return null;
    return { weightUnit: data.weightUnit, weighTime: data.weighTime, ...(typeof data.goalKg === "number" ? { goalKg: data.goalKg } : {}) };
  }
  if (id.startsWith("routine:")) {
    const key = id.slice(8);
    const routine = ID.test(key) ? readRoutine(key, data) : null;
    return routine ? { ...routine } : null;
  }
  if (id.startsWith("log:")) {
    const date = id.slice(4, 14);
    const routineId = id.slice(15);
    if (!DATE.test(date) || id[14] !== ":" || !ID.test(routineId)) return null;
    const value = data.value;
    return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_COUNT ? { value } : null;
  }
  if (id.startsWith("weight:")) {
    const kg = data.kg;
    return DATE.test(id.slice(7)) && typeof kg === "number" && kg >= MIN_KG && kg <= MAX_KG ? { kg } : null;
  }
  return null;
}

export function storeToRecords(store: Store): Records {
  const records: Records = new Map();
  const { weightUnit, weighTime, goalKg } = store.settings;
  records.set("settings", { weightUnit, weighTime, ...(goalKg ? { goalKg } : {}) });
  for (const routine of store.routines) records.set(`routine:${routine.id}`, { ...routine });
  for (const [date, day] of Object.entries(store.logs)) {
    for (const [routineId, value] of Object.entries(day)) if (value > 0) records.set(`log:${date}:${routineId}`, { value });
  }
  for (const [date, kg] of Object.entries(store.weights)) records.set(`weight:${date}`, { kg });
  return records;
}

/** The store from records; routines keep their order on this device, new ones follow by start date. */
export function recordsToStore(records: Records, previous: Store): Store {
  const base = emptyStore();
  const settings = records.get("settings");
  const routines = new Map<string, Routine>();
  const logs: Store["logs"] = {};
  const weights: Store["weights"] = {};
  for (const [id, data] of records) {
    if (id.startsWith("routine:")) routines.set(id.slice(8), { ...(data as unknown as Routine) });
    else if (id.startsWith("log:")) {
      const date = id.slice(4, 14);
      (logs[date] ??= {})[id.slice(15)] = data.value as number;
    } else if (id.startsWith("weight:")) weights[id.slice(7)] = data.kg as number;
  }
  const kept = previous.routines.filter((routine) => routines.has(routine.id)).map((routine) => routines.get(routine.id)!);
  const known = new Set(kept.map((routine) => routine.id));
  const added = [...routines.values()].filter((routine) => !known.has(routine.id)).sort((a, b) => a.since.localeCompare(b.since));
  return {
    version: 1,
    routines: [...kept, ...added],
    logs,
    weights,
    settings: settings
      ? { weightUnit: settings.weightUnit as Store["settings"]["weightUnit"], weighTime: settings.weighTime as string, ...(settings.goalKg ? { goalKg: settings.goalKg as number } : {}) }
      : base.settings,
  };
}

export const healthRoutineAdapter: RecordAdapter<Store> = {
  toRecords: storeToRecords,
  fromRecords: recordsToStore,
  validate: validateRecord,
  countUserRecords: (records) => [...records.keys()].filter((id) => id !== "settings").length,
};
