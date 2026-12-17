"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { GearIcon } from "@/components/app/app-frame";
import bar from "@/components/app/app-bar.module.css";
import { ResetButtons, SyncPanel } from "@/components/app/sync-panel";
import type { SyncCopy } from "@/lib/app-sync/copy";
import { useAppSync, type AppSync } from "@/lib/app-sync/use-app-sync";
import type { AccountBookCopy } from "./copy";
import {
  addMonths, bookBalance, cleanMemo, cleanUnit, formatMoney, MAX_UNIT, UNIT_PRESETS, entriesOf, envelope, monthOf, monthSummary, newBook, newId,
  parseAmount, parseBook, recordCheck, reconcile, removeEntry, setMiscBudget, ensureMisc,
  type Book, type Entry, type EntryKind, type MoneyUnit,
} from "./ledger";
import { accountBookAdapter } from "./records";
import styles from "./accountbook.module.css";

const STORAGE_KEY = "tagworks-accountbook";
const LOGIN_FOR_SYNC = "/account/login?next=%2Faccountbook";
type ComposerKind = Extract<EntryKind, "income" | "expense" | "miscUse">;

function localToday(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function loadBook(): Book | null {
  let saved: string | null = null;
  try {
    saved = window.localStorage.getItem(STORAGE_KEY);
    return saved ? parseBook(JSON.parse(saved)) ?? keepUnreadable(saved) : null;
  } catch {
    return saved ? keepUnreadable(saved) : null;
  }
}

/** Writes the book now (records pulled from the account); no book left means none is saved. */
function saveBook(book: Book | null) {
  try {
    if (book) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(book));
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch { /* storage full or blocked */ }
}

const emptyBook = () => null;

/** A saved book this version can't read is set aside, never overwritten by a new one. */
function keepUnreadable(saved: string): null {
  try { window.localStorage.setItem(`${STORAGE_KEY}-unreadable-${Date.now()}`, saved); } catch { /* ignore */ }
  return null;
}

/** Digits typed into an amount box, shown with group separators ("-" kept where allowed). */
function groupDigits(value: string, localeTag: string, allowNegative = false): string {
  const negative = allowNegative && value.trim().startsWith("-");
  const digits = value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 13);
  if (!digits) return negative ? "-" : "";
  return `${negative ? "-" : ""}${new Intl.NumberFormat(localeTag).format(Number(digits))}`;
}

export function AccountBookApp({ copy, syncCopy, localeTag }: { copy: AccountBookCopy; syncCopy: SyncCopy; localeTag: string }) {
  // undefined while reading the device; null when there is no book yet (setup).
  const [book, setBook] = useState<Book | null | undefined>(undefined);
  const [today, setToday] = useState("");
  const [month, setMonth] = useState("");
  const [composer, setComposer] = useState<ComposerKind | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const day = localToday();
    setToday(day);
    setMonth(monthOf(day));
    setBook(loadBook());
  }, []);

  // Books this month's misc budget once the book is there (also after records arrive from the account).
  useEffect(() => {
    if (!book || !today) return;
    const next = ensureMisc(book, monthOf(today));
    if (next !== book) setBook(next);
  }, [book, today]);

  // Opt-in account sync (settings): every change below is sent as record changes when it is on.
  const sync = useAppSync<Book | null>({
    app: "accountbook", storageKey: STORAGE_KEY, state: book, setState: setBook, adapter: accountBookAdapter,
    empty: emptyBook, load: loadBook, save: saveBook,
  });

  useEffect(() => {
    // Only a book is written; the saved copy is removed only by "Delete everything".
    if (!book) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(book));
    } catch { /* storage full or blocked: the screen still works for this visit */ }
  }, [book]);

  const say = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 2600);
  }, []);

  // The person's own unit; books from before units could be set show the language's default.
  const defaultUnit: MoneyUnit = useMemo(() => ({ symbol: copy.unit, position: "after" }), [copy.unit]);
  const unit = book?.unit ?? defaultUnit;
  const money = useCallback((value: number) => formatMoney(value, unit, localeTag), [unit, localeTag]);
  const signed = useCallback((value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${money(Math.abs(value))}`, [money]);
  const monthName = useCallback((value: string, style: "long" | "short" = "long") => {
    const [year, mon] = value.split("-").map(Number);
    const date = new Date(year, mon - 1, 1);
    return new Intl.DateTimeFormat(localeTag, style === "long" ? { year: "numeric", month: "long" } : { month: "long" }).format(date);
  }, [localeTag]);
  const dayName = useCallback((value: string) => {
    const [year, mon, day] = value.split("-").map(Number);
    return new Intl.DateTimeFormat(localeTag, { month: "short", day: "numeric", weekday: "short" }).format(new Date(year, mon - 1, day));
  }, [localeTag]);

  if (book === undefined) {
    return (
      <div className={bar.app} style={{ "--app-width": "720px" } as CSSProperties}>
        <div className={bar.bar}><h1 className={bar.title}><Mark />{copy.title}</h1></div>
        <main className={styles.main}><p className={styles.muted}>{copy.loading}</p></main>
      </div>
    );
  }

  if (book === null) {
    return (
      <div className={bar.app} style={{ "--app-width": "720px" } as CSSProperties}>
        <div className={bar.bar}><h1 className={bar.title}><Mark />{copy.title}</h1></div>
        <main className={styles.main}>
          <Setup copy={copy} localeTag={localeTag} defaultUnit={defaultUnit} onStart={(start, budget, chosen) => {
            const day = today || localToday();
            setBook(newBook(start, day, budget, chosen));
          }} />
          {/* A book kept in the account (from another device) can be brought here before starting a new one. */}
          <SyncPanel copy={syncCopy} sync={sync} loginHref={LOGIN_FOR_SYNC} localeTag={localeTag}
            styles={{ group: `${styles.card} ${styles.syncCard}`, note: styles.note, actions: styles.actions, button: styles.button, ghost: styles.ghost }} />
        </main>
      </div>
    );
  }

  const currentMonth = monthOf(today);
  const balance = bookBalance(book);
  const env = envelope(book, currentMonth);
  const summary = monthSummary(book, month);
  const entries = entriesOf(book, month);
  const firstMonth = monthOf(book.startDate);

  const addEntry = (kind: ComposerKind, amount: number, memo: string, date: string) => {
    setBook({ ...book, entries: [...book.entries, { id: newId(), date, kind, amount, memo }] });
    setComposer(null);
    setMonth(monthOf(date));
  };

  const remove = (entry: Entry) => {
    if (!window.confirm(entry.kind === "misc" ? copy.removeMiscConfirm : copy.removeConfirm)) return;
    setBook(removeEntry(book, entry.id));
  };

  const settings = (
    <Settings copy={copy} syncCopy={syncCopy} sync={sync} localeTag={localeTag} book={book} unit={unit}
      onSave={(start, startDate, budget, chosen) => {
        setBook(setMiscBudget({ ...book, startBalance: start, startDate, unit: chosen }, budget, currentMonth));
        say(copy.saved);
        setSettingsOpen(false);
      }}
      onImport={(next) => { setBook(ensureMisc(next, currentMonth)); setSettingsOpen(false); say(copy.imported); }}
      onReset={() => {
        try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
        setBook(null);
        setSettingsOpen(false);
      }}
      onError={say}
    />
  );

  return (
    <div className={bar.app} style={{ "--app-width": "720px" } as CSSProperties}>
      <div className={bar.bar}>
        <h1 className={bar.title}><Mark />{copy.title}</h1>
        <button type="button" className={bar.primary} aria-expanded={composer !== null} aria-controls="accountbook-composer"
          onClick={() => { setSettingsOpen(false); setComposer((value) => (value ? null : "expense")); }}>
          <span aria-hidden="true">+</span><span className={bar.primaryLabel}>{copy.add}</span>
        </button>
        <button type="button" className={bar.settingsButton} aria-pressed={settingsOpen} aria-controls="app-settings"
          aria-label={copy.settings} onClick={() => { setComposer(null); setSettingsOpen((value) => !value); }}>
          <GearIcon />
        </button>
      </div>

      {settingsOpen ? (
        <section id="app-settings" className={bar.settings} aria-labelledby="app-settings-title">
          <div className={bar.settingsHead}>
            <h2 id="app-settings-title" className={bar.settingsTitle}>{copy.settings}</h2>
            <button type="button" className={bar.close} onClick={() => setSettingsOpen(false)} aria-label={copy.close}>×</button>
          </div>
          {settings}
        </section>
      ) : (
        <main className={styles.main}>
          {composer ? (
            <Composer key={composer} copy={copy} localeTag={localeTag} kind={composer} today={today}
              onKind={setComposer} onCancel={() => setComposer(null)} onSave={addEntry} />
          ) : null}

          <section className={styles.hero} aria-label={copy.balance}>
            <p className={styles.heroLabel}>{copy.balance}</p>
            <p className={styles.heroValue} data-negative={balance < 0}>{signed(balance).replace(/^\+/, "")}</p>
            <p className={styles.heroHint}>{copy.balanceHint}</p>
          </section>

          <section className={styles.card} aria-labelledby="envelope-title">
            <div className={styles.cardHead}>
              <h2 id="envelope-title" className={styles.cardTitle}>
                <span aria-hidden="true">✉</span> {copy.envelopeTitle.replace("{month}", monthName(currentMonth, "short"))}
              </h2>
              {env.state !== "none" ? (
                <button type="button" className={styles.ghost} onClick={() => { setComposer("miscUse"); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                  + {copy.logMisc}
                </button>
              ) : null}
            </div>
            {env.state === "none" ? (
              <p className={styles.muted}>{copy.stateNone}</p>
            ) : (
              <>
                <div className={styles.meter} data-state={env.state} role="meter" aria-valuemin={0} aria-valuemax={env.budget}
                  aria-valuenow={Math.min(env.used, env.budget)} aria-label={copy.used}>
                  <span style={{ width: `${Math.round(env.ratio * 100)}%` }} />
                </div>
                <dl className={styles.figures}>
                  <div><dt>{copy.budget}</dt><dd>{money(env.budget)}</dd></div>
                  <div><dt>{copy.used}</dt><dd>{money(env.used)}</dd></div>
                  <div><dt>{copy.left}</dt><dd data-negative={env.left < 0}>{signed(env.left).replace(/^\+/, "")}</dd></div>
                </dl>
                <p className={styles.state} data-state={env.state}>
                  {{
                    fresh: copy.stateFresh, ok: copy.stateOk, tight: copy.stateTight, empty: copy.stateEmpty,
                    over: copy.stateOver.replace("{n}", money(-env.left)),
                  }[env.state]}
                </p>
                <p className={styles.note}>{copy.envelopeNote}</p>
              </>
            )}
          </section>

          <Reconcile copy={copy} localeTag={localeTag} book={book} money={money} signed={signed} dayName={dayName}
            onRecord={(bank, align) => {
              setBook(recordCheck(book, bank, today, align));
              say(align ? copy.aligned : copy.checked);
            }} />

          <section className={styles.card} aria-labelledby="month-title">
            <div className={styles.monthNav}>
              <button type="button" className={styles.navButton} aria-label={copy.prevMonth}
                disabled={month <= firstMonth && !book.entries.some((entry) => monthOf(entry.date) < month)}
                onClick={() => setMonth(addMonths(month, -1))}>‹</button>
              <h2 id="month-title" className={styles.cardTitle}>{monthName(month)}</h2>
              <button type="button" className={styles.navButton} aria-label={copy.nextMonth}
                disabled={month >= currentMonth} onClick={() => setMonth(addMonths(month, 1))}>›</button>
            </div>
            <dl className={styles.figures}>
              <div><dt>{copy.income}</dt><dd className={styles.plus}>{signed(summary.income)}</dd></div>
              <div><dt>{copy.expense}</dt><dd className={styles.minus}>{signed(-summary.expense)}</dd></div>
              <div><dt>{copy.misc}</dt><dd className={styles.minus}>{signed(-summary.misc)}</dd></div>
            </dl>
            {entries.length === 0 ? (
              <p className={styles.empty}>{copy.listEmpty}</p>
            ) : (
              <ul className={styles.list}>
                {entries.map((entry) => (
                  <li key={entry.id} className={styles.row} data-kind={entry.kind}>
                    <span className={styles.kind} data-kind={entry.kind}>{copy[entry.kind]}</span>
                    <span className={styles.rowMain}>
                      <span className={styles.memo}>
                        {entry.memo || (entry.kind === "misc" ? `${monthName(monthOf(entry.date), "short")} ${copy.budget}`
                          : entry.kind === "adjust" ? copy.checkTitle : copy[entry.kind])}
                      </span>
                      <span className={styles.day}>{dayName(entry.date)}</span>
                    </span>
                    <span className={styles.amount} data-kind={entry.kind} title={entry.kind === "miscUse" ? copy.miscUseNote : undefined}>
                      {entry.kind === "miscUse" ? `(${money(entry.amount)})`
                        : entry.kind === "adjust" ? signed(entry.amount)
                        : signed(entry.kind === "income" ? entry.amount : -entry.amount)}
                    </span>
                    <button type="button" className={styles.remove} aria-label={copy.remove} title={copy.remove} onClick={() => remove(entry)}>×</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </main>
      )}
      <p className={styles.toast} role="status" aria-live="polite" data-visible={Boolean(notice)}>{notice}</p>
    </div>
  );
}

function Mark() {
  return <span className={styles.mark} aria-hidden="true">₩</span>;
}

function AmountInput({ id, value, onChange, localeTag, allowNegative = false, autoFocus = false, required = true }: {
  id: string; value: string; onChange: (value: string) => void; localeTag: string; allowNegative?: boolean; autoFocus?: boolean; required?: boolean;
}) {
  return (
    <input id={id} className={styles.input} inputMode={allowNegative ? "text" : "numeric"} autoComplete="off" required={required}
      autoFocus={autoFocus} value={value} onChange={(event) => onChange(groupDigits(event.target.value, localeTag, allowNegative))} />
  );
}

function Setup({ copy, localeTag, defaultUnit, onStart }: {
  copy: AccountBookCopy; localeTag: string; defaultUnit: MoneyUnit; onStart: (start: number, budget: number, unit: MoneyUnit) => void;
}) {
  const [unit, setUnit] = useState<MoneyUnit>(defaultUnit);
  const [start, setStart] = useState("");
  const [budget, setBudget] = useState("");
  const [error, setError] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const startValue = parseAmount(start, { allowNegative: true, allowZero: true });
    const budgetValue = budget.trim() ? parseAmount(budget, { allowZero: true }) : 0;
    if (startValue === null || budgetValue === null) { setError(copy.invalidAmount); return; }
    onStart(startValue, budgetValue, cleanUnit(unit, defaultUnit));
  };
  return (
    <form className={styles.card} onSubmit={submit}>
      <h2 className={styles.setupTitle}>{copy.setupTitle}</h2>
      <p className={styles.setupBody}>{copy.setupBody}</p>
      <UnitField id="ab-unit" copy={copy} localeTag={localeTag} unit={unit} onChange={setUnit} />
      <label className={styles.field} htmlFor="ab-start">
        <span>{copy.startBalance}</span>
        <AmountInput id="ab-start" value={start} onChange={setStart} localeTag={localeTag} allowNegative autoFocus />
        <small>{copy.startBalanceHint}</small>
      </label>
      <label className={styles.field} htmlFor="ab-budget">
        <span>{copy.miscBudget}</span>
        <AmountInput id="ab-budget" value={budget} onChange={setBudget} localeTag={localeTag} required={false} />
        <small>{copy.miscBudgetHint}</small>
      </label>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      <button className={styles.button}>{copy.start}</button>
    </form>
  );
}

function Composer({ copy, localeTag, kind, today, onKind, onCancel, onSave }: {
  copy: AccountBookCopy; localeTag: string; kind: ComposerKind; today: string;
  onKind: (kind: ComposerKind) => void; onCancel: () => void; onSave: (kind: ComposerKind, amount: number, memo: string, date: string) => void;
}) {
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");
  const [date, setDate] = useState(today);
  const [error, setError] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = parseAmount(amount);
    if (value === null) { setError(copy.invalidAmount); return; }
    onSave(kind, value, cleanMemo(memo), /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : today);
  };
  return (
    <form id="accountbook-composer" className={`${styles.card} ${styles.composer}`} onSubmit={submit} aria-label={copy.composerTitle}>
      <div className={styles.kinds} role="radiogroup" aria-label={copy.composerTitle}>
        {(["expense", "income", "miscUse"] as const).map((item) => (
          <button key={item} type="button" role="radio" aria-checked={kind === item} className={styles.kindButton} data-kind={item}
            onClick={() => onKind(item)}>{copy[item]}</button>
        ))}
      </div>
      {kind === "miscUse" ? <p className={styles.note}>{copy.miscUseNote}</p> : null}
      <div className={styles.composerGrid}>
        <label className={styles.field} htmlFor="ab-amount">
          <span>{copy.amount}</span>
          <AmountInput id="ab-amount" value={amount} onChange={setAmount} localeTag={localeTag} autoFocus />
        </label>
        <label className={styles.field} htmlFor="ab-date">
          <span>{copy.date}</span>
          <input id="ab-date" type="date" className={styles.input} value={date} max={today} onChange={(event) => setDate(event.target.value)} />
        </label>
      </div>
      <label className={styles.field} htmlFor="ab-memo">
        <span>{copy.memo}</span>
        <input id="ab-memo" className={styles.input} value={memo} maxLength={80} placeholder={copy.memoPlaceholder} onChange={(event) => setMemo(event.target.value)} />
      </label>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      <div className={styles.actions}>
        <button type="button" className={styles.ghost} onClick={onCancel}>{copy.cancel}</button>
        <button className={styles.button}>{copy.save}</button>
      </div>
    </form>
  );
}

function Reconcile({ copy, localeTag, book, money, signed, dayName, onRecord }: {
  copy: AccountBookCopy; localeTag: string; book: Book;
  money: (value: number) => string; signed: (value: number) => string; dayName: (value: string) => string;
  onRecord: (bank: number, align: boolean) => void;
}) {
  const [bank, setBank] = useState("");
  const [compared, setCompared] = useState<number | null>(null);
  const [error, setError] = useState("");
  const result = compared === null ? null : reconcile(book, compared);
  const last = book.checks[book.checks.length - 1];
  const compare = (event: FormEvent) => {
    event.preventDefault();
    const value = parseAmount(bank, { allowNegative: true, allowZero: true });
    if (value === null) { setError(copy.invalidAmount); setCompared(null); return; }
    setError("");
    setCompared(value);
  };
  const record = (align: boolean) => {
    if (compared === null) return;
    onRecord(compared, align);
    setCompared(null);
    setBank("");
  };
  return (
    <section className={styles.card} aria-labelledby="check-title">
      <h2 id="check-title" className={styles.cardTitle}><span aria-hidden="true">⇄</span> {copy.checkTitle}</h2>
      <p className={styles.note}>{copy.checkBody}</p>
      <form className={styles.checkForm} onSubmit={compare}>
        <label className={styles.field} htmlFor="ab-bank">
          <span>{copy.bankLabel}</span>
          <AmountInput id="ab-bank" value={bank} onChange={(value) => { setBank(value); setCompared(null); }} localeTag={localeTag} allowNegative />
        </label>
        <button className={styles.button}>{copy.compare}</button>
      </form>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}
      {result ? (
        <div className={styles.result} data-state={result.state}>
          <dl className={styles.figures}>
            <div><dt>{copy.bankLabel}</dt><dd>{money(result.bank)}</dd></div>
            <div><dt>{copy.book}</dt><dd>{money(result.book)}</dd></div>
            <div><dt>{copy.gap}</dt><dd data-negative={result.gap < 0}>{signed(result.gap)}</dd></div>
          </dl>
          <p className={styles.state} data-state={result.state === "short" ? "over" : "ok"}>
            {result.state === "match" ? copy.match
              : (result.state === "left" ? copy.leftMsg : copy.shortMsg).replace("{n}", money(Math.abs(result.gap)))}
          </p>
          <div className={styles.actions}>
            <button type="button" className={styles.ghost} onClick={() => record(false)}>{copy.saveCheck}</button>
            {result.gap !== 0 ? <button type="button" className={styles.button} onClick={() => record(true)}>{copy.align}</button> : null}
          </div>
        </div>
      ) : last ? (
        <p className={styles.muted}>{copy.lastCheck.replace("{date}", dayName(last.date)).replace("{n}", signed(last.bank - last.book))}</p>
      ) : null}
    </section>
  );
}

function Settings({ copy, syncCopy, sync, localeTag, book, unit: savedUnit, onSave, onImport, onReset, onError }: {
  copy: AccountBookCopy; syncCopy: SyncCopy; sync: AppSync; localeTag: string; book: Book; unit: MoneyUnit;
  onSave: (start: number, startDate: string, budget: number, unit: MoneyUnit) => void;
  onImport: (book: Book) => void; onReset: () => void; onError: (message: string) => void;
}) {
  const number = new Intl.NumberFormat(localeTag);
  const [start, setStart] = useState(number.format(book.startBalance));
  const [startDate, setStartDate] = useState(book.startDate);
  const [budget, setBudget] = useState(book.miscBudget ? number.format(book.miscBudget) : "");
  const [unit, setUnit] = useState<MoneyUnit>(savedUnit);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const startValue = parseAmount(start, { allowNegative: true, allowZero: true });
    const budgetValue = budget.trim() ? parseAmount(budget, { allowZero: true }) : 0;
    if (startValue === null || budgetValue === null || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) { setError(copy.invalidAmount); return; }
    onSave(startValue, startDate, budgetValue, cleanUnit(unit, savedUnit));
  };

  const exportFile = () => {
    const blob = new Blob([JSON.stringify(book, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `accountbook-${localToday()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    let next: Book | null = null;
    try { next = parseBook(JSON.parse(await file.text())); } catch { next = null; }
    if (fileRef.current) fileRef.current.value = "";
    if (!next) { onError(copy.importFailed); return; }
    if (window.confirm(copy.importConfirm)) onImport(next);
  };

  return (
    <div className={styles.settingsBody}>
      <form className={styles.settingsForm} onSubmit={submit}>
        <UnitField id="ab-set-unit" copy={copy} localeTag={localeTag} unit={unit} onChange={setUnit} />
        <div className={styles.composerGrid}>
          <label className={styles.field} htmlFor="ab-set-start">
            <span>{copy.startBalance}</span>
            <AmountInput id="ab-set-start" value={start} onChange={setStart} localeTag={localeTag} allowNegative />
          </label>
          <label className={styles.field} htmlFor="ab-set-date">
            <span>{copy.startDate}</span>
            <input id="ab-set-date" type="date" className={styles.input} value={startDate} onChange={(event) => setStartDate(event.target.value)} />
          </label>
        </div>
        <label className={styles.field} htmlFor="ab-set-budget">
          <span>{copy.miscBudget}</span>
          <AmountInput id="ab-set-budget" value={budget} onChange={setBudget} localeTag={localeTag} required={false} />
          <small>{copy.miscHint}</small>
        </label>
        {error ? <p className={styles.error} role="alert">{error}</p> : null}
        <div className={styles.actions}><button className={styles.button}>{copy.save}</button></div>
      </form>

      <SyncPanel copy={syncCopy} sync={sync} loginHref={LOGIN_FOR_SYNC} localeTag={localeTag}
        styles={{ group: styles.settingsGroup, note: styles.note, actions: styles.actions, button: styles.button, ghost: styles.ghost }} />

      <div className={styles.settingsGroup}>
        <h3>{copy.backup}</h3>
        <p className={styles.note}>{copy.storageNote}</p>
        <div className={styles.actions}>
          <button type="button" className={styles.ghost} onClick={exportFile}>{copy.exportFile}</button>
          <button type="button" className={styles.ghost} onClick={() => fileRef.current?.click()}>{copy.importFile}</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(event) => importFile(event.target.files?.[0])} />
        </div>
      </div>

      <div className={styles.settingsGroup}>
        <ResetButtons copy={syncCopy} sync={sync} resetConfirm={copy.resetConfirm} resetLabel={copy.reset} className={styles.danger} onReset={onReset} />
      </div>
    </div>
  );
}

/** Money unit: quick picks, or type your own; shown before or after amounts. */
function UnitField({ id, copy, localeTag, unit, onChange }: {
  id: string; copy: AccountBookCopy; localeTag: string; unit: MoneyUnit; onChange: (unit: MoneyUnit) => void;
}) {
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{copy.unitLabel}</label>
      <div className={styles.unitRow}>
        <input id={id} className={`${styles.input} ${styles.unitInput}`} value={unit.symbol} maxLength={MAX_UNIT} autoComplete="off"
          onChange={(event) => onChange({ ...unit, symbol: event.target.value })} />
        <div className={styles.presets}>
          {UNIT_PRESETS.map((preset) => (
            <button key={preset.symbol} type="button" className={styles.preset} aria-pressed={unit.symbol === preset.symbol}
              onClick={() => onChange(preset)}>{preset.symbol}</button>
          ))}
        </div>
      </div>
      <div className={styles.unitRow}>
        <div className={styles.position} role="radiogroup" aria-label={copy.unitLabel}>
          {(["before", "after"] as const).map((position) => (
            <button key={position} type="button" role="radio" aria-checked={unit.position === position} className={styles.kindButton}
              onClick={() => onChange({ ...unit, position })}>{position === "before" ? copy.unitBefore : copy.unitAfter}</button>
          ))}
        </div>
        <span className={styles.preview}>{copy.unitPreview.replace("{n}", formatMoney(12000, cleanUnit(unit, unit), localeTag))}</span>
      </div>
      <small>{copy.unitHint}</small>
    </div>
  );
}
