"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { GearIcon } from "@/components/app/app-frame";
import bar from "@/components/app/app-bar.module.css";
import { ResetButtons, SyncPanel } from "@/components/app/sync-panel";
import type { SyncCopy } from "@/lib/app-sync/copy";
import { useAppSync, type AppSync } from "@/lib/app-sync/use-app-sync";
import type { RoutineCopy } from "./copy";
import {
  addDays, addRoutine, dayRate, displayWeight, dueState, emptyStore, isDone, lastDays, MAX_COUNT, MAX_NAME, MAX_UNIT,
  parseCount, parseStore, parseWeight, WEIGHT_SYMBOLS, WEIGHT_UNITS, routinesOn, setValue, setWeight, stopRoutine, streak, updateRoutine, valueOf,
  weightChange, weightSeries, type Routine, type RoutineInput, type RoutineKind, type Store, type WeightUnit,
} from "./routine";
import { healthRoutineAdapter } from "./records";
import styles from "./routine.module.css";

const STORAGE_KEY = "tagworks-healthroutine";
const LOGIN_FOR_SYNC = "/account/login?next=%2Fhealthroutine";

/** Writes the store now (records pulled from the account). */
function saveStore(store: Store) {
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); } catch { /* storage full or blocked */ }
}
type FormState = { mode: "new" } | { mode: "edit"; id: string } | null;

const pad = (value: number) => String(value).padStart(2, "0");
function clock() {
  const now = new Date();
  return {
    today: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    now: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
  };
}

function loadStore(): Store {
  let saved: string | null = null;
  try {
    saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return emptyStore();
    const store = parseStore(JSON.parse(saved));
    if (store) return store;
  } catch { /* unreadable: set aside below */ }
  // A saved copy this version can't read is kept aside, never overwritten.
  try { if (saved) window.localStorage.setItem(`${STORAGE_KEY}-unreadable-${Date.now()}`, saved); } catch { /* ignore */ }
  return emptyStore();
}

export function RoutineApp({ copy, syncCopy, localeTag }: { copy: RoutineCopy; syncCopy: SyncCopy; localeTag: string }) {
  const [store, setStore] = useState<Store | undefined>(undefined);
  const [time, setTime] = useState({ today: "", now: "" });
  const [date, setDate] = useState("");
  const [form, setForm] = useState<FormState>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const first = clock();
    setTime(first);
    setDate(first.today);
    setStore(loadStore());
    // The clock moves the "past time" marks, and rolls over to the new day at midnight.
    const timer = setInterval(() => {
      const next = clock();
      setTime((previous) => {
        if (previous.today !== next.today) setDate((current) => (current === previous.today ? next.today : current));
        return next;
      });
    }, 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!store) return;
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); } catch { /* storage full or blocked */ }
  }, [store]);

  // Opt-in account sync (settings): every change below is sent as record changes when it is on.
  const sync = useAppSync<Store>({
    app: "healthroutine", storageKey: STORAGE_KEY, state: store, setState: setStore, adapter: healthRoutineAdapter,
    empty: emptyStore, load: loadStore, save: saveStore,
  });

  const say = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 2600);
  }, []);

  const formatDay = useCallback((value: string, options: Intl.DateTimeFormatOptions) => {
    const [year, month, day] = value.split("-").map(Number);
    return new Intl.DateTimeFormat(localeTag, options).format(new Date(year, month - 1, day));
  }, [localeTag]);
  const decimal = useMemo(() => new Intl.NumberFormat(localeTag, { minimumFractionDigits: 1, maximumFractionDigits: 1 }), [localeTag]);

  const frame = (children: React.ReactNode, actions = false) => (
    <div className={bar.app} style={{ "--app-width": "720px" } as CSSProperties}>
      <div className={bar.bar}>
        <h1 className={bar.title}><span className={styles.mark} aria-hidden="true">♥</span>{copy.title}</h1>
        {actions ? (
          <>
            <button type="button" className={bar.primary} aria-expanded={form?.mode === "new"} aria-controls="routine-form"
              onClick={() => { setSettingsOpen(false); setForm((value) => (value?.mode === "new" ? null : { mode: "new" })); }}>
              <span aria-hidden="true">+</span><span className={bar.primaryLabel}>{copy.add}</span>
            </button>
            <button type="button" className={bar.settingsButton} aria-pressed={settingsOpen} aria-controls="app-settings"
              aria-label={copy.settings} onClick={() => { setForm(null); setSettingsOpen((value) => !value); }}>
              <GearIcon />
            </button>
          </>
        ) : null}
      </div>
      {children}
      <p className={styles.toast} role="status" aria-live="polite" data-visible={Boolean(notice)}>{notice}</p>
    </div>
  );

  if (!store || !date) return frame(<main className={styles.main}><p className={styles.muted}>{copy.loading}</p></main>);

  const { today, now } = time;
  const unit = store.settings.weightUnit;
  const weightText = (kg: number) => `${decimal.format(displayWeight(kg, unit))}${WEIGHT_SYMBOLS[unit]}`;
  const routines = routinesOn(store, date);
  const doneCount = routines.filter((routine) => isDone(routine, valueOf(store, date, routine.id))).length;
  const editing = form?.mode === "edit" ? store.routines.find((routine) => routine.id === form.id) : undefined;

  if (settingsOpen) {
    return frame(
      <section id="app-settings" className={bar.settings} aria-labelledby="app-settings-title">
        <div className={bar.settingsHead}>
          <h2 id="app-settings-title" className={bar.settingsTitle}>{copy.settings}</h2>
          <button type="button" className={bar.close} onClick={() => setSettingsOpen(false)} aria-label={copy.close}>×</button>
        </div>
        <Settings copy={copy} syncCopy={syncCopy} sync={sync} localeTag={localeTag} store={store} decimal={decimal}
          onSave={(settings) => { setStore({ ...store, settings }); setSettingsOpen(false); say(copy.saved); }}
          onImport={(next) => { setStore(next); setSettingsOpen(false); say(copy.imported); }}
          onReset={() => { setStore(emptyStore()); setSettingsOpen(false); }}
          onError={say} />
      </section>,
      true,
    );
  }

  return frame(
    <main className={styles.main}>
      {form ? (
        <RoutineForm key={form.mode === "edit" ? form.id : "new"} copy={copy} routine={editing}
          onCancel={() => setForm(null)}
          onSave={(input) => {
            setStore(editing ? updateRoutine(store, editing.id, input) : addRoutine(store, input, today));
            setForm(null);
            say(copy.saved);
          }}
          onStop={editing ? () => {
            if (!window.confirm(copy.stopConfirm)) return;
            setStore(stopRoutine(store, editing.id, today));
            setForm(null);
          } : undefined} />
      ) : null}

      <div className={styles.dayNav}>
        <button type="button" className={styles.navButton} aria-label={copy.prevDay} onClick={() => setDate(addDays(date, -1))}>‹</button>
        <div className={styles.dayTitle}>
          <h2>{formatDay(date, { month: "long", day: "numeric", weekday: "short" })}</h2>
          {date !== today ? <button type="button" className={styles.linkButton} onClick={() => setDate(today)}>{copy.backToToday}</button> : null}
        </div>
        <button type="button" className={styles.navButton} aria-label={copy.nextDay} disabled={date >= today} onClick={() => setDate(addDays(date, 1))}>›</button>
      </div>

      <WeightCard copy={copy} store={store} date={date} today={today} weightText={weightText} formatDay={formatDay}
        onSave={(kg) => setStore(setWeight(store, date, kg))}
        onUnit={(weightUnit) => setStore({ ...store, settings: { ...store.settings, weightUnit } })} />

      {store.routines.length === 0 ? (
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>{copy.introTitle}</h2>
          <p className={styles.note}>{copy.introBody}</p>
          {!form ? <div className={styles.actions}><button type="button" className={styles.button} onClick={() => setForm({ mode: "new" })}>{copy.addFirst}</button></div> : null}
        </section>
      ) : (
        <section className={styles.card} aria-labelledby="today-title">
          <div className={styles.cardHead}>
            <h2 id="today-title" className={styles.cardTitle}>{copy.dayProgress.replace("{done}", String(doneCount)).replace("{total}", String(routines.length))}</h2>
            {routines.length && doneCount === routines.length ? <span className={styles.cheer}>{copy.allDone}</span> : null}
          </div>
          {routines.length ? (
            <>
              <div className={styles.progress} aria-hidden="true"><span style={{ width: `${Math.round((doneCount / routines.length) * 100)}%` }} /></div>
              <ul className={styles.list}>
                {routines.map((routine) => (
                  <RoutineRow key={routine.id} copy={copy} routine={routine} value={valueOf(store, date, routine.id)}
                    state={dueState(routine, valueOf(store, date, routine.id), date, today, now)}
                    streak={date === today ? streak(store, routine, today) : 0}
                    onChange={(value) => setStore(setValue(store, date, routine.id, value))}
                    onEdit={() => { setForm({ mode: "edit", id: routine.id }); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
                ))}
              </ul>
            </>
          ) : <p className={styles.muted}>{copy.noRoutinesToday}</p>}
        </section>
      )}

      {store.routines.length ? <History copy={copy} store={store} today={today} formatDay={formatDay} onPick={setDate} selected={date} /> : null}
    </main>,
    true,
  );
}

function RoutineRow({ copy, routine, value, state, streak: days, onChange, onEdit }: {
  copy: RoutineCopy; routine: Routine; value: number; state: ReturnType<typeof dueState>; streak: number;
  onChange: (value: number) => void; onEdit: () => void;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const commit = () => {
    const parsed = parseCount(draft);
    if (parsed === null) setDraft(String(value));
    else if (parsed !== value) onChange(parsed);
  };
  const label = {
    done: copy.stateDone,
    partial: copy.statePartial.replace("{n}", `${Math.max(0, routine.target - value)}${routine.unit}`),
    late: copy.stateLate,
    upcoming: copy.stateUpcoming,
  }[state];
  return (
    <li className={styles.row} data-state={state}>
      <span className={styles.time}>{routine.time}</span>
      <div className={styles.rowMain}>
        <button type="button" className={styles.name} onClick={onEdit} title={copy.edit}>{routine.name}</button>
        <span className={styles.meta}>
          <span className={styles.badge} data-state={state}>{label}</span>
          {days > 0 ? <span className={styles.streak}>🔥 {copy.streak.replace("{n}", String(days))}</span> : null}
        </span>
      </div>
      {routine.kind === "check" ? (
        <button type="button" className={styles.check} aria-pressed={value > 0} onClick={() => onChange(value > 0 ? 0 : 1)}>
          {value > 0 ? `✓ ${copy.stateDone}` : copy.check}
        </button>
      ) : (
        <div className={styles.counter}>
          <button type="button" className={styles.step} aria-label={copy.less} disabled={value <= 0} onClick={() => onChange(value - 1)}>−</button>
          <label className={styles.countBox}>
            <span className={styles.visuallyHidden}>{`${routine.name} ${copy.countLabel}`}</span>
            <input inputMode="numeric" value={draft} onChange={(event) => setDraft(event.target.value.replace(/\D/g, "").slice(0, 6))}
              onBlur={commit} onKeyDown={(event) => { if (event.key === "Enter") (event.target as HTMLInputElement).blur(); }} />
            <span>/ {routine.target}{routine.unit}</span>
          </label>
          <button type="button" className={styles.step} aria-label={copy.more} disabled={value >= MAX_COUNT} onClick={() => onChange(value + 1)}>+</button>
          {value < routine.target ? <button type="button" className={styles.fill} onClick={() => onChange(routine.target)}>{copy.fill}</button> : null}
        </div>
      )}
    </li>
  );
}

function WeightCard({ copy, store, date, today, weightText, formatDay, onSave, onUnit }: {
  copy: RoutineCopy; store: Store; date: string; today: string; weightText: (kg: number) => string;
  formatDay: (value: string, options: Intl.DateTimeFormatOptions) => string; onSave: (kg: number | null) => void;
  onUnit: (unit: WeightUnit) => void;
}) {
  const unit = store.settings.weightUnit;
  const recorded = store.weights[date];
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { setEditing(false); setError(""); setDraft(""); }, [date]);
  const change = weightChange(store, date);
  const showInput = recorded === undefined || editing;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const kg = parseWeight(draft, unit);
    if (kg === null) { setError(copy.weightInvalid); return; }
    onSave(kg);
    setEditing(false);
    setError("");
  };
  const delta = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : "±"}${weightText(Math.abs(value))}`;

  return (
    <section className={styles.card} aria-labelledby="weight-title">
      <div className={styles.cardHead}>
        <h2 id="weight-title" className={styles.cardTitle}><span aria-hidden="true">⚖</span> {copy.weightTitle}</h2>
        {!showInput ? (
          <span className={styles.inlineActions}>
            <button type="button" className={styles.linkButton} onClick={() => { setDraft(String(displayWeight(recorded, unit))); setEditing(true); }}>{copy.weightEdit}</button>
            <button type="button" className={styles.linkButton} onClick={() => onSave(null)}>{copy.weightDelete}</button>
          </span>
        ) : null}
      </div>
      {showInput ? (
        <>
          {date === today && recorded === undefined ? <p className={styles.note}>{copy.weightPrompt.replace("{time}", store.settings.weighTime)}</p> : null}
          {Object.keys(store.weights).length === 0 ? (
            // Before the first reading: pick the unit right here, like the money unit in Account Book.
            <div className={styles.field}>
              <UnitPicker copy={copy} unit={unit} onChange={onUnit} />
              <small>{copy.weightUnitHint}</small>
            </div>
          ) : null}
          <form className={styles.weightForm} onSubmit={submit}>
            <label className={styles.weightInput}>
              <span className={styles.visuallyHidden}>{copy.weightTitle}</span>
              <input inputMode="decimal" autoComplete="off" placeholder={copy.weightPlaceholder} value={draft} onChange={(event) => setDraft(event.target.value)} />
              <span>{WEIGHT_SYMBOLS[unit]}</span>
            </label>
            <button className={styles.button}>{copy.weightSave}</button>
            {editing ? <button type="button" className={styles.ghost} onClick={() => setEditing(false)}>{copy.cancel}</button> : null}
          </form>
          {error ? <p className={styles.error} role="alert">{error}</p> : null}
        </>
      ) : (
        <p className={styles.weightValue}>{weightText(recorded)}</p>
      )}
      {change.current ? (
        <dl className={styles.changes}>
          {([[copy.vsPrevious, change.previous], [copy.vsWeek, change.week], [copy.vsStart, change.start]] as const).map(([label, value]) =>
            value === null ? null : (
              <div key={label}><dt>{label}</dt><dd data-trend={value > 0 ? "up" : value < 0 ? "down" : "flat"}>{delta(value)}</dd></div>
            ))}
          {change.toGoal !== null ? (
            <div><dt>{copy.toGoal}</dt><dd data-trend="goal">{change.toGoal === 0 ? copy.goalReached : weightText(change.toGoal)}</dd></div>
          ) : null}
        </dl>
      ) : null}
      <WeightChart copy={copy} store={store} date={date} weightText={weightText} formatDay={formatDay} />
    </section>
  );
}

function WeightChart({ copy, store, date, weightText, formatDay }: {
  copy: RoutineCopy; store: Store; date: string; weightText: (kg: number) => string;
  formatDay: (value: string, options: Intl.DateTimeFormatOptions) => string;
}) {
  const from = addDays(date, -29);
  const points = weightSeries(store).filter((point) => point.date >= from && point.date <= date);
  if (points.length < 2) return <p className={styles.chartEmpty}>{copy.chartEmpty}</p>;
  const goal = store.settings.goalKg;
  const values = points.map((point) => point.kg);
  let min = Math.min(...values);
  let max = Math.max(...values);
  const showGoal = goal !== undefined && Math.abs(goal - (min + max) / 2) <= 8;
  if (showGoal) { min = Math.min(min, goal); max = Math.max(max, goal); }
  const pad = Math.max(0.5, (max - min) * 0.15);
  min -= pad; max += pad;
  const width = 640, height = 150, left = 8, right = 8, top = 10, bottom = 22;
  const days = lastDays(date, 30);
  const x = (day: string) => left + (days.indexOf(day) / 29) * (width - left - right);
  const y = (kg: number) => top + ((max - kg) / (max - min)) * (height - top - bottom);
  const path = points.map((point, index) => `${index ? "L" : "M"}${x(point.date).toFixed(1)},${y(point.kg).toFixed(1)}`).join(" ");
  const last = points[points.length - 1];
  const lowest = points.reduce((a, b) => (b.kg < a.kg ? b : a));
  return (
    <figure className={styles.chart}>
      <figcaption>{copy.chartTitle}</figcaption>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${copy.chartTitle}: ${points.map((point) => `${point.date} ${weightText(point.kg)}`).join(", ")}`}>
        {showGoal ? <line x1={left} x2={width - right} y1={y(goal)} y2={y(goal)} className={styles.goalLine} /> : null}
        <path d={path} className={styles.line} />
        {points.map((point) => <circle key={point.date} cx={x(point.date)} cy={y(point.kg)} r={point === last ? 4.5 : 2.5} className={point === last ? styles.lastDot : styles.dot} />)}
        <text x={x(last.date)} y={y(last.kg) - 9} textAnchor="end" className={styles.chartLabel}>{weightText(last.kg)}</text>
        {lowest !== last ? <text x={x(lowest.date)} y={y(lowest.kg) + 16} textAnchor="middle" className={styles.chartMuted}>{weightText(lowest.kg)}</text> : null}
        <text x={left} y={height - 4} className={styles.chartMuted}>{formatDay(days[0], { month: "numeric", day: "numeric" })}</text>
        <text x={width - right} y={height - 4} textAnchor="end" className={styles.chartMuted}>{formatDay(date, { month: "numeric", day: "numeric" })}</text>
      </svg>
    </figure>
  );
}

function History({ copy, store, today, selected, formatDay, onPick }: {
  copy: RoutineCopy; store: Store; today: string; selected: string;
  formatDay: (value: string, options: Intl.DateTimeFormatOptions) => string; onPick: (date: string) => void;
}) {
  const days = lastDays(today, 14);
  const wrapRef = useRef<HTMLDivElement>(null);
  // On narrow screens the grid scrolls sideways: start at the newest days.
  useEffect(() => { if (wrapRef.current) wrapRef.current.scrollLeft = wrapRef.current.scrollWidth; }, [today]);
  const routines = store.routines
    .filter((routine) => days.some((day) => routine.since <= day && (!routine.stopped || day < routine.stopped)))
    .sort((a, b) => a.time.localeCompare(b.time) || a.name.localeCompare(b.name));
  return (
    <section className={styles.card} aria-labelledby="history-title">
      <div className={styles.cardHead}>
        <h2 id="history-title" className={styles.cardTitle}>{copy.historyTitle}</h2>
        <span className={styles.legend}>
          <i data-cell="done" />{copy.legendDone} <i data-cell="partial" />{copy.legendPartial} <i data-cell="miss" />{copy.legendMiss}
        </span>
      </div>
      <div className={styles.gridWrap} ref={wrapRef}>
        <table className={styles.grid}>
          <thead>
            <tr>
              <th scope="col" />
              {days.map((day) => (
                <th key={day} scope="col" data-selected={day === selected}>
                  <button type="button" onClick={() => onPick(day)} title={formatDay(day, { month: "long", day: "numeric", weekday: "short" })}>
                    {formatDay(day, { day: "numeric" }).replace(/\D/g, "")}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {routines.map((routine) => (
              <tr key={routine.id}>
                <th scope="row">{routine.name}</th>
                {days.map((day) => {
                  const active = routine.since <= day && (!routine.stopped || day < routine.stopped);
                  const value = valueOf(store, day, routine.id);
                  const cell = !active ? "off" : isDone(routine, value) ? "done" : value > 0 ? "partial" : day === today ? "open" : "miss";
                  return <td key={day} data-cell={cell} title={active ? `${day} · ${value}${routine.kind === "count" ? `/${routine.target}${routine.unit}` : ""}` : undefined} />;
                })}
              </tr>
            ))}
            <tr className={styles.rateRow}>
              <th scope="row">%</th>
              {days.map((day) => {
                const rate = dayRate(store, day);
                return <td key={day}>{rate === null ? "" : Math.round(rate * 100)}</td>;
              })}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}

function RoutineForm({ copy, routine, onSave, onCancel, onStop }: {
  copy: RoutineCopy; routine?: Routine; onSave: (input: RoutineInput) => void; onCancel: () => void; onStop?: () => void;
}) {
  const [name, setName] = useState(routine?.name ?? "");
  const [kind, setKind] = useState<RoutineKind>(routine?.kind ?? "count");
  const [target, setTarget] = useState(String(routine?.kind === "count" ? routine.target : 30));
  const [unit, setUnit] = useState(routine?.unit ?? copy.unitPlaceholder);
  const [time, setTime] = useState(routine?.time ?? "07:30");
  const [error, setError] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const count = parseCount(target);
    if (!name.trim() || (kind === "count" && (!count || count < 1)) || !/^\d{2}:\d{2}$/.test(time)) { setError(copy.invalidRoutine); return; }
    onSave({ name, kind, target: kind === "count" ? count ?? 1 : 1, unit, time });
  };
  return (
    <form id="routine-form" className={`${styles.card} ${styles.form}`} onSubmit={submit}>
      <h2 className={styles.cardTitle}>{routine ? copy.formEdit : copy.formNew}</h2>
      <label className={styles.field}>
        <span>{copy.name}</span>
        <input className={styles.input} value={name} maxLength={MAX_NAME} placeholder={copy.namePlaceholder} autoFocus onChange={(event) => setName(event.target.value)} />
      </label>
      <div className={styles.field}>
        <span>{copy.kind}</span>
        <div className={styles.segment} role="radiogroup" aria-label={copy.kind}>
          {(["count", "check"] as const).map((item) => (
            <button key={item} type="button" role="radio" aria-checked={kind === item} onClick={() => setKind(item)}>
              {item === "count" ? copy.kindCount : copy.kindCheck}
            </button>
          ))}
        </div>
      </div>
      <div className={styles.formGrid} data-kind={kind}>
        {kind === "count" ? (
          <>
            <label className={styles.field}>
              <span>{copy.target}</span>
              <input className={styles.input} inputMode="numeric" value={target} onChange={(event) => setTarget(event.target.value.replace(/\D/g, "").slice(0, 6))} />
            </label>
            <label className={styles.field}>
              <span>{copy.unit}</span>
              <input className={styles.input} value={unit} maxLength={MAX_UNIT} placeholder={copy.unitPlaceholder} onChange={(event) => setUnit(event.target.value)} />
            </label>
          </>
        ) : null}
        <label className={styles.field}>
          <span>{copy.time}</span>
          <input className={styles.input} type="time" value={time} required onChange={(event) => setTime(event.target.value)} />
        </label>
      </div>
      <p className={styles.note}>{copy.timeHint}</p>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      <div className={styles.actions}>
        {onStop ? <button type="button" className={styles.danger} onClick={onStop}>{copy.stop}</button> : null}
        <span className={styles.spacer} />
        <button type="button" className={styles.ghost} onClick={onCancel}>{copy.cancel}</button>
        <button className={styles.button}>{copy.save}</button>
      </div>
    </form>
  );
}

function Settings({ copy, syncCopy, sync, localeTag, store, decimal, onSave, onImport, onReset, onError }: {
  copy: RoutineCopy; syncCopy: SyncCopy; sync: AppSync; localeTag: string; store: Store; decimal: Intl.NumberFormat;
  onSave: (settings: Store["settings"]) => void; onImport: (store: Store) => void; onReset: () => void; onError: (message: string) => void;
}) {
  const [unit, setUnit] = useState<WeightUnit>(store.settings.weightUnit);
  const [goal, setGoal] = useState(store.settings.goalKg ? decimal.format(displayWeight(store.settings.goalKg, store.settings.weightUnit)) : "");
  const [weighTime, setWeighTime] = useState(store.settings.weighTime);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const switchUnit = (next: WeightUnit) => {
    // Keep the goal the same weight when the unit changes.
    const kg = goal.trim() ? parseWeight(goal, unit) : null;
    setUnit(next);
    if (kg !== null) setGoal(decimal.format(displayWeight(kg, next)));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const goalKg = goal.trim() ? parseWeight(goal, unit) : null;
    if (goal.trim() && goalKg === null) { setError(copy.weightInvalid); return; }
    onSave({ weightUnit: unit, weighTime: /^\d{2}:\d{2}$/.test(weighTime) ? weighTime : "07:00", ...(goalKg ? { goalKg } : {}) });
  };
  const exportFile = () => {
    const blob = new Blob([JSON.stringify(store, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `healthroutine-${clock().today}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  const importFile = async (file: File | undefined) => {
    if (!file) return;
    let next: Store | null = null;
    try { next = parseStore(JSON.parse(await file.text())); } catch { next = null; }
    if (fileRef.current) fileRef.current.value = "";
    if (!next) { onError(copy.importFailed); return; }
    if (window.confirm(copy.importConfirm)) onImport(next);
  };

  return (
    <div className={styles.settingsBody}>
      <form className={styles.settingsForm} onSubmit={submit}>
        <div className={styles.field}>
          <span>{copy.weightUnit}</span>
          <UnitPicker copy={copy} unit={unit} onChange={switchUnit} />
          <small>{copy.weightUnitHint}</small>
        </div>
        <div className={styles.formGrid}>
          <label className={styles.field}>
            <span>{copy.goal} ({WEIGHT_SYMBOLS[unit]})</span>
            <input className={styles.input} inputMode="decimal" value={goal} placeholder={copy.weightPlaceholder} onChange={(event) => setGoal(event.target.value)} />
            <small>{copy.goalHint}</small>
          </label>
          <label className={styles.field}>
            <span>{copy.weighTime}</span>
            <input className={styles.input} type="time" value={weighTime} onChange={(event) => setWeighTime(event.target.value)} />
          </label>
        </div>
        {error ? <p className={styles.error} role="alert">{error}</p> : null}
        <div className={styles.actions}><button className={styles.button}>{copy.save}</button></div>
      </form>

      <SyncPanel copy={syncCopy} sync={sync} loginHref={LOGIN_FOR_SYNC} localeTag={localeTag}
        styles={{ group: styles.settingsGroup, note: styles.note, actions: styles.actions, button: styles.button, ghost: styles.ghost }} />

      <div className={styles.settingsGroup}>
        <h3>{copy.backup}</h3>
        <p className={styles.note}>{copy.storageNote}</p>
        <div className={styles.actions} data-align="start">
          <button type="button" className={styles.ghost} onClick={exportFile}>{copy.exportFile}</button>
          <button type="button" className={styles.ghost} onClick={() => fileRef.current?.click()}>{copy.importFile}</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(event) => importFile(event.target.files?.[0])} />
        </div>
      </div>

      <div className={styles.settingsGroup}>
        <ResetButtons copy={syncCopy} sync={sync} resetConfirm={copy.resetConfirm} resetLabel={copy.reset} className={styles.danger}
          onReset={() => {
            try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
            onReset();
          }} />
      </div>
    </div>
  );
}

/** Weight unit: kg by default, or the unit people use where the person lives. */
function UnitPicker({ copy, unit, onChange }: { copy: RoutineCopy; unit: WeightUnit; onChange: (unit: WeightUnit) => void }) {
  const names: Record<WeightUnit, string> = { kg: copy.unitKg, lb: copy.unitLb, jin: copy.unitJin, st: copy.unitSt };
  return (
    <div className={styles.units} role="radiogroup" aria-label={copy.weightUnit}>
      {WEIGHT_UNITS.map((item) => (
        <button key={item} type="button" role="radio" aria-checked={unit === item} className={styles.unitChip} onClick={() => onChange(item)}>
          <strong>{WEIGHT_SYMBOLS[item]}</strong><span>{names[item]}</span>
        </button>
      ))}
    </div>
  );
}
