"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { BackupGroup, EverydayFrame, loadSaved, localToday, saveTo, useToast } from "@/components/app/everyday";
import type { EverydayCopy } from "@/components/app/everyday-copy";
import ui from "@/components/app/everyday.module.css";
import { fill } from "@/lib/app-sync/copy";
import type { HealthRecordCopy } from "./copy";
import {
  addCondition, addEvent, BLOOD_TYPES, comparePartial, CONDITION_KINDS, emptyStore, EVENT_KINDS, eventsOf, filterConditions, isDay, joinDate, nextVisits, newId,
  parseStore, removeCondition, removeEvent, STATES, summaryText, updateCondition,
  type BloodType, type Condition, type ConditionInput, type ConditionKind, type EventInput, type EventKind, type Filter, type State, type Store,
} from "./history";

const STORAGE_KEY = "tagworks-healthrecord";
const COLORS = { main: "#0d9488", dark: "#115e59", soft: "#f0fdfa", line: "#99f6e4" };

export function HealthRecordApp({ copy, common, localeTag }: { copy: HealthRecordCopy; common: EverydayCopy; localeTag: string }) {
  const [store, setStore] = useState<Store | undefined>(undefined);
  const [today, setToday] = useState("");
  const [form, setForm] = useState<{ id?: string } | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [filter, setFilter] = useState<Filter>({ state: "all", kind: "all", query: "" });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notice, say] = useToast();

  useEffect(() => {
    setToday(localToday());
    setStore(loadSaved(STORAGE_KEY, parseStore, emptyStore));
    const wake = () => { if (document.visibilityState === "visible") setToday(localToday()); };
    // Another tab changed the records: show them instead of writing an older copy over them.
    const onStorage = (event: StorageEvent) => { if (event.key === STORAGE_KEY) setStore(loadSaved(STORAGE_KEY, parseStore, emptyStore)); };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("storage", onStorage);
    return () => { document.removeEventListener("visibilitychange", wake); window.removeEventListener("storage", onStorage); };
  }, []);

  /** Every edit goes through here: kept on the device right away, and said so when it can't be. */
  const update = (next: Store) => {
    setStore(next);
    if (!saveTo(STORAGE_KEY, next)) say(common.notSaved);
  };

  const date = useCallback((value: string) => {
    const [year, month = 1, day = 1] = value.split("-").map(Number);
    return new Intl.DateTimeFormat(localeTag, { year: "numeric", ...(value.length > 4 ? { month: "short" } : {}), ...(value.length > 7 ? { day: "numeric" } : {}) })
      .format(new Date(year, month - 1, day));
  }, [localeTag]);

  if (!store || !today) {
    return <EverydayFrame title={copy.title} mark="✚" colors={COLORS} copy={common}><p className={ui.note}>{common.loading}</p></EverydayFrame>;
  }

  const current = store.conditions.filter((item) => item.state !== "resolved" && !["vaccine", "checkup"].includes(item.kind));
  const visits = nextVisits(store, today);
  const shown = filterConditions(store, filter);
  const kinds = CONDITION_KINDS.filter((kind) => store.conditions.some((item) => item.kind === kind));
  const editing = form?.id ? store.conditions.find((item) => item.id === form.id) : undefined;
  const open = (next: { id?: string } | null) => { setSettingsOpen(false); setForm(next); window.scrollTo({ top: 0 }); };

  return (
    <EverydayFrame title={copy.title} mark="✚" colors={COLORS} copy={common} notice={notice}
      addLabel={copy.add} adding={form !== null} onAdd={() => (form ? setForm(null) : open({}))}
      settingsOpen={settingsOpen} onSettings={(value) => { setForm(null); setSettingsOpen(value); }}
      settings={(
        <>
          <div className={ui.settingsGroup}>
            <label className={ui.field}><span>{copy.blood}</span>
              <select id="hr-blood" className={ui.input} value={store.profile.blood} onChange={(event) => update({ ...store, profile: { blood: event.target.value as BloodType } })}>
                {BLOOD_TYPES.map((type) => <option key={type} value={type}>{type || copy.unknown}</option>)}
              </select></label>
          </div>
          <BackupGroup copy={common} note={copy.storageNote} name="healthrecord" store={store} parse={parseStore} onError={say}
            onImport={(next) => { update(next); setSettingsOpen(false); say(common.imported); }} />
          <div className={ui.settingsGroup}>
            <div className={ui.actions}>
              <button type="button" className={ui.danger} onClick={() => {
                if (!window.confirm(common.resetConfirm)) return;
                update(emptyStore());
                setSettingsOpen(false);
              }}>{common.reset}</button>
            </div>
          </div>
        </>
      )}>
      {form ? (
        <ConditionForm key={form.id ?? "new"} copy={copy} common={common} today={today} initial={editing} localeTag={localeTag} onClose={() => setForm(null)}
          onSave={(input) => {
            const id = form.id ?? newId();
            update(form.id ? updateCondition(store, id, input) : addCondition(store, input, id));
            setForm(null);
            setOpenId(id);
            say(common.saved);
          }}
          onRemove={form.id ? () => {
            if (!window.confirm(copy.removeConfirm)) return;
            update(removeCondition(store, form.id!));
            setForm(null);
          } : undefined} />
      ) : null}

      {store.conditions.length === 0 ? (
        <section className={ui.card}>
          <h2 className={ui.lead}>{copy.emptyTitle}</h2>
          <p className={ui.body}>{copy.emptyBody}</p>
          <p className={ui.note}>{copy.storageNote}</p>
          {!form ? <div className={ui.actions} data-start><button type="button" className={ui.button} onClick={() => open({})}>{copy.add}</button></div> : null}
        </section>
      ) : (
        <>
          <section className={ui.hero} aria-label={copy.heroLabel}>
            <p className={ui.heroLabel}>{copy.heroLabel}</p>
            <p className={ui.heroValue}>{fill(copy.heroCount, { n: current.length })}</p>
            <p className={ui.heroHint}>
              {visits.length ? `${copy.nextVisit}: ${visits.slice(0, 3).map((item) => `${date(item.nextVisit!)} ${item.name}`).join(" · ")}` : copy.noVisit}
            </p>
          </section>

          <section className={`${ui.card} ${ui.accent}`} aria-labelledby="hr-summary">
            <div className={ui.cardHead}>
              <h2 id="hr-summary" className={ui.cardTitle}>{copy.summaryTitle}</h2>
              <button type="button" className={ui.ghost} aria-expanded={summaryOpen} onClick={() => setSummaryOpen((value) => !value)}>{summaryOpen ? common.close : copy.summaryOpen}</button>
            </div>
            {summaryOpen ? <Summary copy={copy} store={store} date={date} today={today} say={say} /> : <p className={ui.note}>{copy.summaryBody}</p>}
          </section>

          <section className={ui.card} aria-labelledby="hr-list">
            <h2 id="hr-list" className={ui.cardTitle}>{copy.listTitle}</h2>
            <input type="search" className={ui.input} value={filter.query} placeholder={copy.search} aria-label={copy.search}
              onChange={(event) => setFilter({ ...filter, query: event.target.value })} />
            <div className={ui.chips}>
              {(["all", "current", "resolved"] as const).map((state) => (
                <button key={state} type="button" className={ui.chip} aria-pressed={filter.state === state} onClick={() => setFilter({ ...filter, state })}>{copy.filters[state]}</button>
              ))}
            </div>
            {kinds.length > 1 ? (
              <div className={ui.chips}>
                {kinds.map((kind) => (
                  <button key={kind} type="button" className={ui.chip} aria-pressed={filter.kind === kind}
                    onClick={() => setFilter({ ...filter, kind: filter.kind === kind ? "all" : kind })}>{copy.kinds[kind]}</button>
                ))}
              </div>
            ) : null}
            {shown.length ? (
              <ul className={ui.list}>
                {shown.map((item) => (
                  <li key={item.id} className={ui.item} data-condition={item.name}>
                    <button type="button" className={ui.rowButton} aria-expanded={openId === item.id} onClick={() => setOpenId(openId === item.id ? null : item.id)}>
                      <span className={ui.row}>
                        <span className={ui.rowMain}>
                          <span className={ui.name}>{item.name}</span>
                          <span className={ui.sub}>{[copy.kinds[item.kind], item.end ? `${date(item.start)} – ${date(item.end)}` : date(item.start), item.part].filter(Boolean).join(" · ")}</span>
                        </span>
                        <span className={ui.tag} data-tone={item.state === "active" ? "warn" : item.state === "managing" ? "accent" : "good"}>{copy.states[item.state]}</span>
                      </span>
                    </button>
                    {openId === item.id ? (
                      <Detail copy={copy} common={common} store={store} item={item} today={today} date={date}
                        onEdit={() => open({ id: item.id })}
                        onAdd={(input) => update(addEvent(store, item.id, input))}
                        onRemove={(id) => { if (window.confirm(copy.removeEventConfirm)) update(removeEvent(store, id)); }} />
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : <p className={ui.empty}>{copy.noMatch}</p>}
          </section>
        </>
      )}
      <p className={ui.note}>{copy.disclaimer}</p>
    </EverydayFrame>
  );
}

function Summary({ copy, store, date, today, say }: { copy: HealthRecordCopy; store: Store; date: (value: string) => string; today: string; say: (message: string) => void }) {
  const text = summaryText(store, { ...copy.summary, title: `${copy.summary.title} (${date(today)})`, blood: copy.blood, formatDate: date });
  return (
    <>
      <textarea id="hr-summary-text" className={ui.input} readOnly rows={Math.min(18, text.split("\n").length + 1)} value={text} aria-label={copy.summaryTitle} />
      <p className={ui.note}>{copy.summaryNote}</p>
      <div className={ui.actions}>
        <button type="button" className={ui.button} onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            say(copy.summaryCopied);
          } catch {
            // No clipboard permission: select it, so the person can copy it by hand.
            (document.getElementById("hr-summary-text") as HTMLTextAreaElement | null)?.select();
          }
        }}>{copy.summaryCopy}</button>
      </div>
    </>
  );
}

function Detail({ copy, common, store, item, today, date, onEdit, onAdd, onRemove }: {
  copy: HealthRecordCopy; common: EverydayCopy; store: Store; item: Condition; today: string; date: (value: string) => string;
  onEdit: () => void; onAdd: (input: EventInput) => void; onRemove: (id: string) => void;
}) {
  const [day, setDay] = useState(today);
  const [kind, setKind] = useState<EventKind>("visit");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const events = eventsOf(store, item.id);
  const facts = [
    [copy.place, item.place], [copy.medicines, item.medicines], [copy.nextVisit, item.nextVisit ? date(item.nextVisit) : ""], [copy.memo, item.memo],
  ].filter(([, value]) => value);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim() || !isDay(day) || day > today) { setError(copy.invalidEvent); return; }
    onAdd({ date: day, kind, text });
    setText("");
    setError("");
  };
  return (
    <div className={ui.settingsBody} style={{ gap: 12 }}>
      {facts.map(([label, value]) => <p key={label} className={ui.body} style={{ whiteSpace: "pre-wrap" }}><strong>{label}</strong> {value}</p>)}
      <div className={ui.actions} data-start><button type="button" className={ui.ghost} onClick={onEdit}>{common.edit}</button></div>
      <h3 className={ui.cardTitle}>{copy.timeline}</h3>
      <form className={ui.settingsBody} style={{ gap: 8 }} onSubmit={submit} noValidate>
        <div className={ui.grid2} data-keep>
          <label className={ui.field}><span>{copy.date}</span>
            <input type="date" className={ui.input} value={day} max={today} onChange={(event) => setDay(event.target.value)} /></label>
          <label className={ui.field}><span>{copy.eventKind}</span>
            <select className={ui.input} value={kind} onChange={(event) => setKind(event.target.value as EventKind)}>
              {EVENT_KINDS.map((value) => <option key={value} value={value}>{copy.eventKinds[value]}</option>)}
            </select></label>
        </div>
        <textarea className={ui.input} maxLength={1000} value={text} placeholder={copy.eventPlaceholder} aria-label={copy.eventPlaceholder} onChange={(event) => setText(event.target.value)} />
        {error ? <p className={ui.error} role="alert">{error}</p> : null}
        <div className={ui.actions}><button className={ui.button}>{copy.addEvent}</button></div>
      </form>
      {events.length ? (
        <ul className={ui.list}>
          {events.map((event) => (
            <li key={event.id} className={ui.item}>
              <div className={ui.row}>
                <span className={ui.rowMain}>
                  <span className={ui.sub}>{date(event.date)} · {copy.eventKinds[event.kind]}</span>
                  <span style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{event.text}</span>
                </span>
                <button type="button" className={ui.remove} aria-label={`${common.remove}: ${date(event.date)}`} onClick={() => onRemove(event.id)}>×</button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** Year, and month and day when they are remembered. */
function PartialDateField({ id, label, hint, value, onChange, copy, localeTag }: {
  id: string; label: string; hint?: string; value: string[]; onChange: (value: string[]) => void; copy: HealthRecordCopy; localeTag: string;
}) {
  const [year, month, day] = value;
  const monthName = new Intl.DateTimeFormat(localeTag, { month: "short" });
  return (
    <fieldset className={ui.field}>
      <legend>{label}</legend>
      <div className={ui.grid3}>
        <input id={`${id}-year`} className={ui.input} inputMode="numeric" maxLength={4} autoComplete="off" aria-label={copy.year} placeholder={copy.year} value={year}
          onChange={(event) => onChange([event.target.value.replace(/\D/g, ""), month, day])} />
        <select id={`${id}-month`} className={ui.input} aria-label={copy.month} value={month} onChange={(event) => onChange([year, event.target.value, event.target.value ? day : ""])}>
          <option value="">{copy.month}</option>
          {Array.from({ length: 12 }, (_, index) => <option key={index} value={String(index + 1).padStart(2, "0")}>{monthName.format(new Date(2024, index, 1))}</option>)}
        </select>
        <select id={`${id}-day`} className={ui.input} aria-label={copy.day} value={day} disabled={!month} onChange={(event) => onChange([year, month, event.target.value])}>
          <option value="">{copy.day}</option>
          {Array.from({ length: 31 }, (_, index) => <option key={index} value={String(index + 1).padStart(2, "0")}>{index + 1}</option>)}
        </select>
      </div>
      {hint ? <small>{hint}</small> : null}
    </fieldset>
  );
}

const split = (value: string | undefined) => { const [year = "", month = "", day = ""] = (value ?? "").split("-"); return [year, month, day]; };

function ConditionForm({ copy, common, today, initial, localeTag, onSave, onClose, onRemove }: {
  copy: HealthRecordCopy; common: EverydayCopy; today: string; initial?: Condition; localeTag: string;
  onSave: (input: ConditionInput) => void; onClose: () => void; onRemove?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [kind, setKind] = useState<ConditionKind>(initial?.kind ?? "illness");
  const [state, setState] = useState<State>(initial?.state ?? "active");
  const [start, setStart] = useState(split(initial?.start ?? today));
  const [end, setEnd] = useState(split(initial?.end));
  const [part, setPart] = useState(initial?.part ?? "");
  const [place, setPlace] = useState(initial?.place ?? "");
  const [medicines, setMedicines] = useState(initial?.medicines ?? "");
  const [nextVisit, setNextVisit] = useState(initial?.nextVisit ?? "");
  const [memo, setMemo] = useState(initial?.memo ?? "");
  const [error, setError] = useState("");

  // A new record starts at today. Picking another year or month drops the parts of today that
  // were never chosen, so "July 2015" is not saved as today's day in July 2015.
  const changeStart = (next: string[]) => {
    const untouched = !initial && start.join("-") === today;
    setStart(untouched && next[0] !== start[0] ? [next[0], "", ""] : untouched && next[1] !== start[1] ? [next[0], next[1], ""] : next);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return setError(copy.invalidName);
    const from = joinDate(start[0], start[1], start[2]);
    if (!from || comparePartial(from, today) > 0) return setError(copy.invalidStart);
    const ended = state === "resolved" && end.some(Boolean);
    const until = ended ? joinDate(end[0], end[1], end[2]) : null;
    if (ended && (!until || comparePartial(until, from) < 0 || comparePartial(until, today) > 0)) return setError(copy.invalidEnd);
    onSave({ name, kind, state, start: from, ...(until ? { end: until } : {}), part, place, medicines, ...(isDay(nextVisit) ? { nextVisit } : {}), memo });
  };

  return (
    <form className={`${ui.card} ${ui.accent}`} onSubmit={submit} aria-label={initial ? common.edit : copy.add} noValidate>
      <h2 className={ui.cardTitle}>{initial ? `${common.edit}: ${initial.name}` : copy.add}</h2>
      <label className={ui.field}><span>{copy.name}</span>
        <input id="hr-name" className={ui.input} maxLength={60} autoComplete="off" autoFocus={!initial} value={name} placeholder={copy.namePlaceholder} onChange={(event) => setName(event.target.value)} /></label>
      <div className={ui.grid2} data-keep>
        <label className={ui.field}><span>{copy.kind}</span>
          <select id="hr-kind" className={ui.input} value={kind} onChange={(event) => setKind(event.target.value as ConditionKind)}>
            {CONDITION_KINDS.map((item) => <option key={item} value={item}>{copy.kinds[item]}</option>)}
          </select></label>
        <label className={ui.field}><span>{copy.state}</span>
          <select id="hr-state" className={ui.input} value={state} onChange={(event) => setState(event.target.value as State)}>
            {STATES.map((item) => <option key={item} value={item}>{copy.states[item]}</option>)}
          </select></label>
      </div>
      <PartialDateField id="hr-start" label={copy.start} hint={copy.startHint} value={start} onChange={changeStart} copy={copy} localeTag={localeTag} />
      {state === "resolved" ? <PartialDateField id="hr-end" label={copy.end} value={end} onChange={setEnd} copy={copy} localeTag={localeTag} /> : null}
      <div className={ui.grid2}>
        <label className={ui.field}><span>{copy.part}</span>
          <input id="hr-part" className={ui.input} maxLength={120} value={part} placeholder={copy.partPlaceholder} onChange={(event) => setPart(event.target.value)} /></label>
        <label className={ui.field}><span>{copy.place}</span>
          <input id="hr-place" className={ui.input} maxLength={120} value={place} onChange={(event) => setPlace(event.target.value)} /></label>
      </div>
      {state !== "resolved" || medicines ? (
        <label className={ui.field}><span>{copy.medicines}</span>
          <input id="hr-medicines" className={ui.input} maxLength={240} value={medicines} placeholder={copy.medicinesPlaceholder} onChange={(event) => setMedicines(event.target.value)} /></label>
      ) : null}
      <label className={ui.field}><span>{copy.nextVisit}</span>
        <input id="hr-next" type="date" className={ui.input} value={nextVisit} onChange={(event) => setNextVisit(event.target.value)} /></label>
      <label className={ui.field}><span>{copy.memo}</span>
        <textarea id="hr-memo" className={ui.input} maxLength={1000} value={memo} onChange={(event) => setMemo(event.target.value)} /></label>
      {error ? <p className={ui.error} role="alert">{error}</p> : null}
      <div className={ui.actions}>
        {onRemove ? <button type="button" className={ui.danger} onClick={onRemove}>{common.remove}</button> : null}
        <button type="button" className={ui.ghost} onClick={onClose}>{common.cancel}</button>
        <button className={ui.button}>{common.save}</button>
      </div>
    </form>
  );
}
