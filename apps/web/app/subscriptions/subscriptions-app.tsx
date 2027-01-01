"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { BackupGroup, EverydayFrame, loadSaved, localToday, saveTo, useToast } from "@/components/app/everyday";
import type { EverydayCopy } from "@/components/app/everyday-copy";
import ui from "@/components/app/everyday.module.css";
import { ResetButtons, SyncPanel } from "@/components/app/sync-panel";
import { fill, type SyncCopy } from "@/lib/app-sync/copy";
import { useAppSync } from "@/lib/app-sync/use-app-sync";
import type { SubscriptionsCopy } from "./copy";
import { subscriptionsAdapter } from "./records";
import { findService, HIDING_PLACES, QUICK_PICKS, type Service } from "./services";
import { findSubscriptions, type Found } from "./statement";
import {
  active, addSubscription, cancelled, candidates, CATEGORIES, cleanUrl, CURRENCIES, CYCLES, emptyStore, formatMoney, isDate, keep, markCancelled, markToCancel,
  nextBilling, daysBetween, onTrial, parseAmount, parseRate, parseStore, rebase, removeSubscription, restore, setUsage, toBase, totals, upcoming,
  updateSubscription, USAGES, yearlyCost,
  type Candidate, type Category, type Currency, type Cycle, type Reason, type Store, type Subscription, type SubscriptionInput, type Usage,
} from "./subscriptions";

const STORAGE_KEY = "tagworks-subscriptions";
const LOGIN_FOR_SYNC = "/account/login?next=%2Fsubscriptions";
const COLORS = { main: "#0891b2", dark: "#155e75", soft: "#ecfeff", line: "#a5f3fc" };

/** The form: closed, a new subscription (maybe pre-filled), or one being edited. */
type Draft = { id?: string; initial: Partial<Subscription>; from?: "finder" } | null;

export function SubscriptionsApp({ copy, common, syncCopy, localeTag, baseCurrency }: {
  copy: SubscriptionsCopy; common: EverydayCopy; syncCopy: SyncCopy; localeTag: string; baseCurrency: Currency;
}) {
  const [store, setStore] = useState<Store | undefined>(undefined);
  const [today, setToday] = useState("");
  const [draft, setDraft] = useState<Draft>(null);
  const [finder, setFinder] = useState(false);
  const [statement, setStatement] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notice, say] = useToast();

  const empty = useCallback(() => emptyStore(baseCurrency), [baseCurrency]);
  const load = useCallback(() => loadSaved(STORAGE_KEY, parseStore, empty), [empty]);
  const save = useCallback((next: Store) => { if (!saveTo(STORAGE_KEY, next)) say(common.notSaved); }, [common.notSaved, say]);

  useEffect(() => {
    setToday(localToday());
    setStore(load());
    // A tab left open overnight moves on to the new day.
    const wake = () => { if (document.visibilityState === "visible") setToday(localToday()); };
    document.addEventListener("visibilitychange", wake);
    return () => document.removeEventListener("visibilitychange", wake);
  }, [load]);

  // Opt-in account sync (settings): every change below is sent as record changes when it is on.
  const sync = useAppSync<Store>({ app: "subscriptions", storageKey: STORAGE_KEY, state: store, setState: setStore, adapter: subscriptionsAdapter, empty, load, save });

  useEffect(() => { if (store) save(store); }, [save, store]);

  const money = useCallback((value: number, currency: Currency) => formatMoney(value, currency, localeTag), [localeTag]);
  const day = useCallback((value: string) => {
    const [year, month, date] = value.split("-").map(Number);
    return new Intl.DateTimeFormat(localeTag, { month: "short", day: "numeric", ...(value.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }) }).format(new Date(year, month - 1, date));
  }, [localeTag, today]);

  if (!store || !today) {
    return <EverydayFrame title={copy.title} mark="↻" colors={COLORS} copy={common}><p className={ui.note}>{common.loading}</p></EverydayFrame>;
  }

  const { settings } = store;
  const live = active(store);
  const gone = cancelled(store);
  const total = totals(live, settings);
  const list = candidates(store, today);
  const soon = upcoming(store, today);
  const unrated = live.filter((sub) => !sub.usage).length;
  /** A year's cost in words: the base currency, plus anything without a rate. */
  const yearly = (subs: Subscription[]) => {
    const sum = totals(subs, settings);
    return [...(sum.yearly > 0 || !sum.apart.length ? [money(sum.yearly, settings.base)] : []), ...sum.apart.map((item) => money(item.yearly, item.currency))].join(" + ");
  };
  const when = (days: number) => (days === 0 ? copy.today : fill(copy.inDays, { n: days }));

  const open = (next: Draft) => { setSettingsOpen(false); setDraft(next); window.scrollTo({ top: 0 }); };
  const pick = (service: Service) => open({ initial: { name: service.name, category: service.category, url: service.url } });
  const submit = (input: SubscriptionInput) => {
    setStore(draft?.id ? updateSubscription(store, draft.id, input) : addSubscription(store, input));
    setDraft(null);
    say(common.saved);
  };
  const cancelSub = (sub: Subscription) => { setStore(markCancelled(store, sub.id, today)); setDraft(null); say(copy.cancelCheck); };

  return (
    <EverydayFrame title={copy.title} mark="↻" colors={COLORS} copy={common} notice={notice}
      addLabel={copy.add} adding={draft !== null} onAdd={() => (draft ? setDraft(null) : open({ initial: {} }))}
      settingsOpen={settingsOpen} onSettings={(value) => { setDraft(null); setSettingsOpen(value); }}
      settings={(
        <>
          <MoneySettings copy={copy} common={common} store={store} onSave={(next) => { setStore({ ...store, settings: next }); say(common.saved); }} />
          <SyncPanel copy={syncCopy} sync={sync} loginHref={LOGIN_FOR_SYNC} localeTag={localeTag}
            styles={{ group: ui.settingsGroup, note: ui.note, actions: ui.actions, button: ui.button, ghost: ui.ghost }} />
          <BackupGroup copy={common} note={copy.storageNote} name="subscriptions" store={store} parse={parseStore} onError={say}
            onImport={(next) => { setStore(next); setSettingsOpen(false); say(common.imported); }} />
          <div className={ui.settingsGroup}>
            <ResetButtons copy={syncCopy} sync={sync} resetConfirm={common.resetConfirm} resetLabel={common.reset} className={ui.danger}
              onReset={() => { setStore(empty()); setSettingsOpen(false); }} />
          </div>
        </>
      )}>
      {draft ? (
        <SubscriptionForm key={draft.id ?? `new-${draft.initial.name ?? ""}`} copy={copy} common={common} draft={draft} today={today} base={settings.base}
          onSave={submit} onClose={() => setDraft(null)}
          onCancelSub={draft.id && !store.subs.find((sub) => sub.id === draft.id)?.cancelledOn ? () => cancelSub(store.subs.find((sub) => sub.id === draft.id)!) : undefined}
          onRemove={draft.id ? () => {
            if (!window.confirm(copy.removeConfirm)) return;
            setStore(removeSubscription(store, draft.id!));
            setDraft(null);
          } : undefined} />
      ) : null}

      {store.subs.length === 0 ? (
        <section className={ui.card}>
          <h2 className={ui.lead}>{copy.emptyTitle}</h2>
          <p className={ui.body}>{copy.emptyBody}</p>
          <p className={ui.note}>{copy.quickPick}</p>
          <div className={ui.chips}>
            {QUICK_PICKS.map((service) => <button key={service.name} type="button" className={ui.chip} onClick={() => pick(service)}>{service.name}</button>)}
          </div>
        </section>
      ) : (
        <section className={ui.hero} aria-label={copy.heroMonth}>
          <p className={ui.heroLabel}>{copy.heroMonth}</p>
          <p className={ui.heroValue} data-testid="monthly">{money(total.yearly / 12, settings.base)}</p>
          <p className={ui.heroHint}>{fill(copy.heroYear, { n: money(total.yearly, settings.base) })} · {fill(copy.heroCount, { n: live.length })}</p>
          {total.apart.length ? (
            <p className={ui.heroHint}>
              {fill(copy.apart, { list: total.apart.map((item) => money(item.yearly / 12, item.currency)).join(", ") })}{" "}
              <button type="button" className={ui.heroLink} onClick={() => { setDraft(null); setSettingsOpen(true); }}>{copy.rateLink}</button>
            </p>
          ) : null}
        </section>
      )}

      {live.length ? (
        <section className={`${ui.card} ${ui.accent}`} aria-labelledby="sub-candidates">
          <h2 id="sub-candidates" className={ui.cardTitle}>{copy.candTitle}</h2>
          {list.length ? <p className={ui.note}>{fill(copy.candSaving, { n: yearly(list.map((item) => item.sub)) })}</p> : <p className={ui.note}>{copy.candNone}</p>}
          {list.length ? (
            <ul className={ui.list}>
              {list.map((item) => (
                <li key={item.sub.id} className={ui.item} data-candidate={item.sub.name}>
                  <div className={ui.row}>
                    <span className={ui.name}>{item.sub.name}</span>
                    <Cost sub={item.sub} copy={copy} money={money} settings={settings} />
                  </div>
                  <div className={ui.tags}>
                    {item.reasons.map((reason) => (
                      <span key={reason} className={ui.tag} data-tone={reason === "overlap" || reason === "yearlySoon" || reason === "trialEnding" ? "warn" : "bad"}>
                        {reasonText(reason, item, copy, today)}
                      </span>
                    ))}
                  </div>
                  <div className={ui.actions} data-start>
                    {item.sub.url ? <a className={ui.button} href={item.sub.url} target="_blank" rel="noopener noreferrer">{copy.openPage}</a> : null}
                    <button type="button" className={ui.ghost} onClick={() => cancelSub(item.sub)}>{copy.done}</button>
                    <button type="button" className={ui.ghost} onClick={() => setStore(keep(store, item.sub.id, today))}>{copy.keepIt}</button>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
          {unrated ? <p className={ui.note}>{fill(copy.unrated, { n: unrated })}</p> : null}
        </section>
      ) : null}

      <section className={ui.card} aria-labelledby="sub-finder">
        <div className={ui.cardHead}>
          <h2 id="sub-finder" className={ui.cardTitle}>{copy.findTitle}</h2>
          <button type="button" className={ui.ghost} aria-expanded={finder} onClick={() => setFinder((value) => !value)}>{finder ? common.close : copy.findOpen}</button>
        </div>
        {finder ? (
          <Finder copy={copy} text={statement} onText={setStatement} store={store} today={today} money={money} day={day}
            onAdd={(item) => open({ from: "finder", initial: {
              name: item.name, category: item.category, url: item.url, amount: item.amount, cycle: item.cycle,
              ...(item.currency ? { currency: item.currency } : {}), ...(item.date ? { billing: item.date } : {}),
            } })} />
        ) : <p className={ui.note}>{copy.findTeaser}</p>}
      </section>

      {live.length ? (
        <section className={ui.card} aria-labelledby="sub-upcoming">
          <h2 id="sub-upcoming" className={ui.cardTitle}>{copy.upTitle}</h2>
          {soon.length ? (
            <ul className={ui.list}>
              {soon.map(({ sub, date, inDays }) => (
                <li key={sub.id} className={ui.item}>
                  <div className={ui.row}>
                    <span className={ui.rowMain}>
                      <span className={ui.name}>{sub.name}</span>
                      <span className={ui.sub}>{[day(date), when(inDays), sub.payment, onTrial(sub, today) ? copy.firstCharge : ""].filter(Boolean).join(" · ")}</span>
                    </span>
                    <span className={ui.amount}>{money(sub.amount, sub.currency)}</span>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className={ui.empty}>{copy.upNone}</p>}
        </section>
      ) : null}

      {live.length ? (
        <section className={ui.card} aria-labelledby="sub-list">
          <h2 id="sub-list" className={ui.cardTitle}>{copy.listTitle}</h2>
          {CATEGORIES.map((category) => {
            const subs = live.filter((sub) => sub.category === category)
              .sort((a, b) => (toBase(yearlyCost(b), b.currency, settings) ?? 0) - (toBase(yearlyCost(a), a.currency, settings) ?? 0) || a.name.localeCompare(b.name));
            return subs.length ? (
              <div key={category}>
                <h3 className={ui.sub}>{copy.categories[category]} · {subs.length}</h3>
                <ul className={ui.list}>
                  {subs.map((sub) => (
                    <li key={sub.id} className={ui.item} data-sub={sub.name}>
                      <button type="button" className={ui.rowButton} aria-label={`${common.edit}: ${sub.name}`} onClick={() => open({ id: sub.id, initial: sub })}>
                        <span className={ui.row}>
                          <span className={ui.rowMain}>
                            <span className={ui.name}>{sub.name}</span>
                            <span className={ui.sub}>{[day(nextBilling(sub, today)), sub.payment, sub.account].filter(Boolean).join(" · ")}</span>
                          </span>
                          <Cost sub={sub} copy={copy} money={money} settings={settings} />
                        </span>
                      </button>
                      <div className={ui.chips} role="group" aria-label={`${copy.usageLabel}: ${sub.name}`}>
                        {USAGES.map((usage) => (
                          <button key={usage} type="button" className={ui.chip} aria-pressed={sub.usage === usage}
                            onClick={() => setStore(setUsage(store, sub.id, sub.usage === usage ? undefined : usage))}>{copy.usages[usage]}</button>
                        ))}
                        {onTrial(sub, today) ? <span className={ui.tag} data-tone="warn">{copy.trialBadge}</span> : null}
                        {!sub.toCancel ? <button type="button" className={ui.chip} onClick={() => setStore(markToCancel(store, sub.id))}>{copy.toCancel}</button> : null}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null;
          })}
        </section>
      ) : null}

      {gone.length ? (
        <section className={ui.card} aria-labelledby="sub-cancelled">
          <h2 id="sub-cancelled" className={ui.cardTitle}>{copy.cancelledTitle}</h2>
          <p className={ui.note}>{fill(copy.cancelledSaving, { n: yearly(gone) })}</p>
          <ul className={ui.list}>
            {gone.map((sub) => (
              <li key={sub.id} className={ui.item}>
                <div className={ui.row}>
                  <span className={ui.rowMain}>
                    <span className={ui.name}>{sub.name}</span>
                    <span className={ui.sub}>{fill(copy.cancelledOn, { date: day(sub.cancelledOn!) })}</span>
                  </span>
                  <span className={ui.row}>
                    <button type="button" className={ui.ghost} onClick={() => setStore(restore(store, sub.id))}>{copy.restore}</button>
                    <button type="button" className={ui.remove} aria-label={`${common.remove}: ${sub.name}`}
                      onClick={() => { if (window.confirm(copy.removeConfirm)) setStore(removeSubscription(store, sub.id)); }}>×</button>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </EverydayFrame>
  );
}

function reasonText(reason: Reason, { sub }: Candidate, copy: SubscriptionsCopy, today: string): string {
  const days = daysBetween(today, nextBilling(sub, today));
  if (reason === "trialEnding" && days === 0) return copy.trialToday;
  return fill(copy.reasons[reason], { n: days, category: copy.categories[sub.category] });
}

/** What is charged, with the yearly cost in the base currency underneath. */
function Cost({ sub, copy, money, settings }: {
  sub: Subscription; copy: SubscriptionsCopy; money: (value: number, currency: Currency) => string; settings: Store["settings"];
}) {
  const year = toBase(yearlyCost(sub), sub.currency, settings);
  return (
    <span className={ui.amount}>
      {money(sub.amount, sub.currency)}
      <small>{copy.cycles[sub.cycle]} · {fill(copy.perYear, { n: year === null ? money(yearlyCost(sub), sub.currency) : money(year, settings.base) })}</small>
    </span>
  );
}

function Finder({ copy, text, onText, store, today, money, day, onAdd }: {
  copy: SubscriptionsCopy; text: string; onText: (text: string) => void; store: Store; today: string;
  money: (value: number, currency: Currency) => string; day: (value: string) => string; onAdd: (item: Found) => void;
}) {
  const [asked, setAsked] = useState("");
  // Recomputed when the list changes, so one just added shows as listed.
  const found = useMemo(() => (asked ? findSubscriptions(asked, store, today) : []), [asked, store, today]);
  return (
    <>
      <p className={ui.note}>{copy.findBody}</p>
      <form className={ui.field} onSubmit={(event) => { event.preventDefault(); setAsked(text); }}>
        <textarea id="sub-statement" className={ui.input} rows={6} value={text} placeholder={copy.findPlaceholder} aria-label={copy.findTitle}
          onChange={(event) => onText(event.target.value)} />
        <div className={ui.actions}><button className={ui.button} disabled={!text.trim()}>{copy.findRun}</button></div>
      </form>
      {asked && !found.length ? <p className={ui.empty} role="status">{copy.findNone}</p> : null}
      {found.length ? (
        <ul className={ui.list}>
          {found.map((item) => (
            <li key={item.name} className={ui.item} data-found={item.name}>
              <div className={ui.row}>
                <span className={ui.rowMain}>
                  <span className={ui.name}>{item.name}</span>
                  <span className={ui.sub}>
                    {[money(item.amount, item.currency ?? store.settings.base), copy.cycles[item.cycle], fill(copy.findCount, { n: item.count }), item.date ? day(item.date) : ""].filter(Boolean).join(" · ")}
                  </span>
                </span>
                {item.listed ? <span className={ui.tag} data-tone="good">{copy.findListed}</span>
                  : <button type="button" className={ui.ghost} onClick={() => onAdd(item)}>{copy.findAdd}</button>}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      <p className={ui.note}>{copy.findPlaces}</p>
      <div className={ui.chips}>
        {HIDING_PLACES.map((place) => <a key={place.name} className={ui.ghost} href={place.url} target="_blank" rel="noopener noreferrer">{place.name}</a>)}
      </div>
    </>
  );
}

function SubscriptionForm({ copy, common, draft, today, base, onSave, onClose, onCancelSub, onRemove }: {
  copy: SubscriptionsCopy; common: EverydayCopy; draft: NonNullable<Draft>; today: string; base: Currency;
  onSave: (input: SubscriptionInput) => void; onClose: () => void; onCancelSub?: () => void; onRemove?: () => void;
}) {
  const { initial } = draft;
  const [name, setName] = useState(initial.name ?? "");
  const [category, setCategory] = useState<Category>(initial.category ?? "other");
  const [amount, setAmount] = useState(initial.amount === undefined ? "" : String(initial.amount));
  const [currency, setCurrency] = useState<Currency>(initial.currency ?? base);
  const [cycle, setCycle] = useState<Cycle>(initial.cycle ?? "month");
  const [billing, setBilling] = useState(initial.billing ?? today);
  const [trial, setTrial] = useState(initial.trial === true);
  const [usage, setUsageValue] = useState<Usage | "">(initial.usage ?? "");
  const [payment, setPayment] = useState(initial.payment ?? "");
  const [account, setAccount] = useState(initial.account ?? "");
  const [url, setUrl] = useState(initial.url ?? "");
  const [memo, setMemo] = useState(initial.memo ?? "");
  const [error, setError] = useState("");

  // Typing a known service's name fills in its kind and page, unless they were set by hand.
  const nameDone = () => {
    const service = findService(name);
    if (!service) return;
    if (category === "other") setCategory(service.category);
    if (!url) setUrl(service.url);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = parseAmount(amount);
    if (!name.trim()) return setError(copy.invalidName);
    if (value === null) return setError(copy.invalidAmount);
    if (!isDate(billing)) return setError(copy.invalidDate);
    if (url.trim() && !cleanUrl(url)) return setError(copy.invalidUrl);
    onSave({ name, category, amount: value, currency, cycle, billing, ...(trial ? { trial: true } : {}), ...(usage ? { usage } : {}), payment, account, url, memo });
  };

  return (
    <form className={`${ui.card} ${ui.accent}`} onSubmit={submit} aria-label={draft.id ? common.edit : copy.add} noValidate>
      <h2 className={ui.cardTitle}>{draft.id ? `${common.edit}: ${initial.name}` : copy.add}</h2>
      {!draft.id && !draft.from ? (
        <datalist id="sub-services">{QUICK_PICKS.map((service) => <option key={service.name} value={service.name} />)}</datalist>
      ) : null}
      <div className={ui.grid2}>
        <label className={ui.field}><span>{copy.name}</span>
          <input id="sub-name" className={ui.input} list="sub-services" autoComplete="off" maxLength={60} autoFocus={!initial.name} value={name} placeholder="Netflix"
            onChange={(event) => setName(event.target.value)} onBlur={nameDone} /></label>
        <label className={ui.field}><span>{copy.category}</span>
          <select id="sub-category" className={ui.input} value={category} onChange={(event) => setCategory(event.target.value as Category)}>
            {CATEGORIES.map((item) => <option key={item} value={item}>{copy.categories[item]}</option>)}
          </select></label>
      </div>
      <div className={ui.grid2} data-keep>
        <label className={ui.field}><span>{copy.amount}</span>
          <input id="sub-amount" className={ui.input} inputMode="decimal" autoComplete="off" autoFocus={Boolean(initial.name) && initial.amount === undefined} value={amount}
            onChange={(event) => setAmount(event.target.value)} /></label>
        <label className={ui.field}><span>{copy.currency}</span>
          <select id="sub-currency" className={ui.input} value={currency} onChange={(event) => setCurrency(event.target.value as Currency)}>
            {CURRENCIES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select></label>
        <label className={ui.field}><span>{copy.cycle}</span>
          <select id="sub-cycle" className={ui.input} value={cycle} onChange={(event) => setCycle(event.target.value as Cycle)}>
            {CYCLES.map((item) => <option key={item} value={item}>{copy.cycles[item]}</option>)}
          </select></label>
        <label className={ui.field}><span>{trial ? copy.billingTrial : copy.billing}</span>
          <input id="sub-billing" type="date" className={ui.input} value={billing} onChange={(event) => setBilling(event.target.value)} /></label>
      </div>
      <p className={ui.note}>{copy.billingHint}</p>
      <label className={ui.check}><input type="checkbox" checked={trial} onChange={(event) => setTrial(event.target.checked)} />{copy.trial}</label>
      <label className={ui.field}><span>{copy.usageLabel}</span>
        <select id="sub-usage" className={ui.input} value={usage} onChange={(event) => setUsageValue(event.target.value as Usage | "")}>
          <option value="">{copy.usageUnset}</option>
          {USAGES.map((item) => <option key={item} value={item}>{copy.usages[item]}</option>)}
        </select></label>
      <details className={ui.more} open={Boolean(initial.payment || initial.account || initial.memo)}>
        <summary>{copy.more}</summary>
        <div>
          <label className={ui.field}><span>{copy.payment}</span>
            <input className={ui.input} maxLength={80} autoComplete="off" value={payment} onChange={(event) => setPayment(event.target.value)} />
            <small>{copy.paymentHint}</small></label>
          <label className={ui.field}><span>{copy.account}</span>
            <input className={ui.input} maxLength={80} autoComplete="off" value={account} onChange={(event) => setAccount(event.target.value)} /></label>
          <label className={ui.field}><span>{copy.url}</span>
            <input id="sub-url" className={ui.input} inputMode="url" maxLength={300} autoComplete="off" value={url} placeholder="https://" onChange={(event) => setUrl(event.target.value)} />
            <small>{copy.urlHint}</small></label>
          <label className={ui.field}><span>{copy.memo}</span>
            <input className={ui.input} maxLength={300} value={memo} onChange={(event) => setMemo(event.target.value)} /></label>
        </div>
      </details>
      {error ? <p className={ui.error} role="alert">{error}</p> : null}
      <div className={ui.actions}>
        {onRemove ? <button type="button" className={ui.danger} onClick={onRemove}>{common.remove}</button> : null}
        {onCancelSub ? <button type="button" className={ui.ghost} onClick={onCancelSub}>{copy.done}</button> : null}
        <button type="button" className={ui.ghost} onClick={onClose}>{common.cancel}</button>
        <button className={ui.button}>{common.save}</button>
      </div>
    </form>
  );
}

function MoneySettings({ copy, common, store, onSave }: {
  copy: SubscriptionsCopy; common: EverydayCopy; store: Store; onSave: (settings: Store["settings"]) => void;
}) {
  const [settings, setSettings] = useState(store.settings);
  const [texts, setTexts] = useState<Partial<Record<Currency, string>>>({});
  const [error, setError] = useState("");
  const used = CURRENCIES.filter((currency) => currency !== settings.base && (settings.rates[currency] || store.subs.some((sub) => sub.currency === currency)));
  const shown = (currency: Currency) => texts[currency] ?? (settings.rates[currency] ? String(settings.rates[currency]) : "");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const rates: Store["settings"]["rates"] = {};
    for (const currency of used) {
      const text = shown(currency).trim();
      if (!text) continue;
      const rate = parseRate(text);
      if (rate === null) { setError(copy.invalidRate); return; }
      rates[currency] = rate;
    }
    setError("");
    setTexts({});
    const next = { base: settings.base, rates };
    setSettings(next);
    onSave(next);
  };
  return (
    <form className={ui.settingsGroup} onSubmit={submit}>
      <h3>{copy.ratesTitle}</h3>
      <label className={ui.field}><span>{copy.baseLabel}</span>
        <select id="sub-base" className={ui.input} value={settings.base} onChange={(event) => { setSettings(rebase(settings, event.target.value as Currency)); setTexts({}); }}>
          {CURRENCIES.map((item) => <option key={item} value={item}>{item}</option>)}
        </select></label>
      {used.map((currency) => (
        <label key={currency} className={ui.field}><span>{`1 ${currency} = ? ${settings.base}`}</span>
          <input id={`sub-rate-${currency}`} className={ui.input} inputMode="decimal" autoComplete="off" value={shown(currency)}
            onChange={(event) => setTexts({ ...texts, [currency]: event.target.value })} /></label>
      ))}
      <p className={ui.note}>{copy.ratesHint}</p>
      {error ? <p className={ui.error} role="alert">{error}</p> : null}
      <div className={ui.actions}><button className={ui.button}>{common.save}</button></div>
    </form>
  );
}
