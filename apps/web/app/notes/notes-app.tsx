"use client";

import type React from "react";
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from "react";
import { LOCALE_TAGS, text, type Locale } from "@/lib/i18n";
import { fill } from "@/lib/plans";
import {
  addDays, buildAgenda, classifyTag, endOfMonth, findInlineTags, formatAmount, sumAmounts, hasQueryToken, readStoredTag, searchNotes, startOfMonth, startOfWeek,
  tagQueryToken, todayIn, toggleQueryToken, type DateRange, type Tag,
} from "@/lib/tags";
import {
  addTag, boxTags, createNote, exportNotes, ImportError, MAX_BODY_LENGTH, MAX_TAGS, mergeNotes, parseBackup, removeTag, sortNotes,
  updateNote, withInlineTags, type Note,
} from "@/lib/notes/model";
import {
  deleteNote, getSyncState, isStorageAvailable, loadBoards, loadNotes, requestPersistentStorage, saveBoard, saveCard, saveNote, saveNotes,
  type SyncState,
} from "@/lib/notes/store";
import {
  BOARD_STATUSES, boardColumns, boardTag, cardId, createBoard, isCardStatus, MAX_BOARD_NAME, MAX_BOARDS, renameBoard, setCardStatus,
  sortBoards, type Board, type BoardCard, type CardStatus,
} from "@/lib/notes/boards";
import { runBoardSync } from "@/lib/notes/boards-client";
import { disableSync, enableSync, fetchSyncUser, runSync, switchAccount, type SyncUser } from "@/lib/notes/sync-client";
import { SYNC_NOTE_LIMITS } from "@/lib/notes/sync";
import { listPublicNotes, publishNote, unpublishNote } from "@/lib/notes/public-client";
import { buildDirectory, directorySuggestions, PERSON_START, PLACE_START, typedDirectoryName, type DirectoryEntry } from "@/lib/notes/directory";
import { publicNotePath } from "@/lib/notes/public";
import { deviceTimeZone, formatDateTag, formatDay, formatTime, noteTitle, relativeDay } from "@/lib/notes/format";
import {
  currentSubscription, getReminderLead, pushSupport, PushSyncError, resubscribe, setReminderLead, subscribe, syncReminders,
  unsubscribe,
} from "@/lib/notes/push-client";
import { isReminderLead, REMINDER_LEAD_MINUTES, REMINDER_LEAD_OPTIONS, type ReminderLead } from "@/lib/notes/reminders";
import { GearIcon } from "@/components/app/app-frame";
import bar from "@/components/app/app-bar.module.css";
import styles from "./notes.module.css";

type View = "notes" | "agenda" | "people" | "places" | "boards";
type AgendaRange = "upcoming" | "week" | "month" | "all";
type Status = "loading" | "ready" | "unavailable";
type Toast = { message: string; undo?: Note };
type PushState = "hidden" | "needs-install" | "off" | "on" | "denied" | "busy";
/** Account sync on this device. "needs-switch": waiting for the user to confirm replacing this device's notes. */
type SyncPhase = "loading" | "off" | "on" | "busy" | "signed-out" | "other-account" | "needs-switch" | "offline" | "error";
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const SERVICE_WORKER_URL = "/notes/sw.js";
const SYNC_DEBOUNCE_MS = 1500;
const SYNC_INTERVAL_MS = 60_000;
const LOGIN_FOR_SYNC = "/account/login?next=%2Fnotes";
const SIGNUP_FOR_SYNC = "/account/signup?next=%2Fnotes";
const BOARD_COLUMN_LIMIT = 30;

function agendaRange(range: AgendaRange, today: string): DateRange | undefined {
  switch (range) {
    case "upcoming": return { from: today, to: "9999-12-31" };
    case "week": { const start = startOfWeek(today); return { from: start, to: addDays(start, 6) }; }
    case "month": return { from: startOfMonth(today), to: endOfMonth(today) };
    case "all": return undefined;
  }
}

export function NotesApp({ locale, vapidPublicKey }: { locale: Locale; vapidPublicKey: string | null }) {
  const tx = useCallback((english: string, korean: string) => text(locale, english, korean), [locale]);
  const localeTag = LOCALE_TAGS[locale];

  const [status, setStatus] = useState<Status>("loading");
  const [notes, setNotes] = useState<Note[]>([]);
  const [today, setToday] = useState<string | null>(null);
  const [view, setView] = useState<View>("notes");
  const [range, setRange] = useState<AgendaRange>("upcoming");
  const [query, setQuery] = useState("");

  const [body, setBody] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [tagNotice, setTagNotice] = useState<string | null>(null);
  const [formNotice, setFormNotice] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  // The composer opens from the header's "New note" button (or Edit); the notes list is the main view.
  const [composerOpen, setComposerOpen] = useState(false);
  // Account sync, reminders, backup and install live behind the toolbar's Settings button.
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [toast, setToast] = useState<Toast | null>(null);
  const [installPrompt, setInstallPrompt] = useState<InstallPrompt | null>(null);
  const [iosHint, setIosHint] = useState(false);

  const [push, setPush] = useState<PushState>("hidden");
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [lead, setLead] = useState<ReminderLead>(REMINDER_LEAD_MINUTES as ReminderLead);

  const [syncPhase, setSyncPhase] = useState<SyncPhase>("loading");
  const [syncState, setSyncStateView] = useState<SyncState | null>(null);
  const [syncUser, setSyncUser] = useState<SyncUser | null | "offline">(null);
  /** Public notes of the signed-in account: note id → slug of tagworks.io/n/<slug>. */
  const [publicNotes, setPublicNotes] = useState<ReadonlyMap<string, string>>(new Map());
  const [sharingId, setSharingId] = useState<string | null>(null);
  // Boards (kanban): boards and each note's card, stored apart from the notes.
  const [boards, setBoards] = useState<Board[]>([]);
  const [cards, setCards] = useState<ReadonlyMap<string, BoardCard>>(new Map());
  const [boardId, setBoardId] = useState<string | null>(null);
  const [boardForm, setBoardForm] = useState<{ mode: "new" | "rename"; name: string } | null>(null);
  /** Columns showing every card (long columns show the first BOARD_COLUMN_LIMIT). */
  const [openColumns, setOpenColumns] = useState<ReadonlySet<CardStatus>>(new Set());
  const syncTimer = useRef<number | null>(null);
  const syncOwner = useRef<string | null>(null);

  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const tagInputRef = useRef<HTMLInputElement>(null);
  const askedPersistence = useRef(false);

  const context = useMemo(() => ({ today: today ?? "1970-01-01" }), [today]);

  // Today in the device's time zone; refreshed when the app comes back to the foreground.
  useEffect(() => {
    const refresh = () => setToday(todayIn(deviceTimeZone()));
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, []);

  useEffect(() => {
    if (!isStorageAvailable()) {
      setStatus("unavailable");
      return;
    }
    loadNotes()
      .then((loaded) => {
        setNotes(sortNotes(loaded));
        setStatus("ready");
      })
      .catch(() => setStatus("unavailable"));
    // Boards load on their own, so a problem there never keeps the notes from opening.
    loadBoards().then(showBoards).catch(() => undefined);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function showBoards(loaded: { boards: Board[]; cards: BoardCard[] }) {
    setBoards(sortBoards(loaded.boards));
    setCards(new Map(loaded.cards.map((card) => [cardId(card.boardId, card.noteId), card])));
  }

  // Offline support. Registered only in production builds so local development never serves stale files.
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register(SERVICE_WORKER_URL, { scope: "/notes", updateViaCache: "none" })
      .then(async () => {
        const registration = await navigator.serviceWorker.ready;
        // Files this page already loaded were fetched before the worker existed; hand them over for caching.
        const urls = performance.getEntriesByType("resource").map((entry) => entry.name)
          .filter((url) => url.startsWith(`${location.origin}/_next/static/`));
        registration.active?.postMessage({ type: "cache-urls", urls });
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) return;
    setIosHint(/iphone|ipad|ipod/i.test(navigator.userAgent));
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPrompt);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), toast.undo ? 8000 : 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => setLead(getReminderLead()), []);

  // Schedule reminders: only where the server is configured and the worker runs (production).
  useEffect(() => {
    if (!vapidPublicKey || process.env.NODE_ENV !== "production") return;
    const support = pushSupport();
    if (support === "needs-install") {
      setPush("needs-install");
      return;
    }
    if (support !== "supported") return;
    if (Notification.permission === "denied") {
      setPush("denied");
      return;
    }
    currentSubscription()
      .then((current) => {
        if (current && Notification.permission === "granted") {
          setSubscription(current);
          setPush("on");
        } else {
          setPush("off");
        }
      })
      .catch(() => setPush("off"));
  }, [vapidPublicKey]);

  // Keep the server's reminder list in step with the notes (debounced; skipped when unchanged).
  useEffect(() => {
    if (push !== "on" || !subscription || status !== "ready" || !vapidPublicKey) return;
    const timer = window.setTimeout(() => {
      syncReminders({ subscription, notes, timeZone: deviceTimeZone(), lang: locale, leadMinutes: lead }).catch(async (error) => {
        if (!(error instanceof PushSyncError) || error.status !== 403) return; // retried on the next change
        // Our token no longer matches (e.g. site data was cleared): subscribe again with a new one.
        const next = await resubscribe(subscription, vapidPublicKey).catch(() => null);
        if (next && next !== "denied") setSubscription(next);
        else {
          setSubscription(null);
          setPush(Notification.permission === "denied" ? "denied" : "off");
        }
      });
    }, 800);
    return () => window.clearTimeout(timer);
  }, [notes, subscription, push, status, locale, vapidPublicKey, lead]);

  // ---- Account sync ----------------------------------------------------------

  const reloadNotes = useCallback(async () => {
    setNotes(sortNotes(await loadNotes()));
  }, []);

  const sync = useCallback(async () => {
    const owner = syncOwner.current;
    if (!owner) return;
    setSyncPhase("busy");
    const outcome = await runSync(owner);
    if (syncOwner.current !== owner) return; // turned off or switched meanwhile
    // Boards follow the notes on their own endpoint; if that fails, the notes sync result still stands
    // and the board changes stay queued for the next run.
    if (outcome.status === "ok") await runBoardSync(owner);
    if (syncOwner.current !== owner) return;
    await reloadNotes().catch(() => undefined);
    await loadBoards().then(showBoards).catch(() => undefined);
    setSyncStateView(await getSyncState().catch(() => null));
    if (outcome.status === "ok") {
      setSyncPhase("on");
      if (outcome.limited) {
        setToast({
          message: fill(tx("Your account can keep up to {count} notes. Some notes stay only on this device.", "계정에는 메모를 {count}개까지 저장할 수 있어요. 일부 메모는 이 기기에만 있어요."), {
            count: SYNC_NOTE_LIMITS.free.toLocaleString(localeTag),
          }),
        });
      }
      return;
    }
    if (outcome.status === "other-account") {
      setSyncUser(await fetchSyncUser());
      setSyncPhase("other-account");
      return;
    }
    setSyncPhase(outcome.status);
  }, [localeTag, reloadNotes, tx]);

  /** Sync soon after a local change (several quick edits become one request). */
  const scheduleSync = useCallback(() => {
    if (!syncOwner.current) return;
    if (syncTimer.current) window.clearTimeout(syncTimer.current);
    syncTimer.current = window.setTimeout(() => {
      syncTimer.current = null;
      void sync();
    }, SYNC_DEBOUNCE_MS);
  }, [sync]);

  // Which notes are public, once we know who is signed in.
  const signedInId = syncUser && syncUser !== "offline" ? syncUser.id : null;
  useEffect(() => {
    if (!signedInId) { setPublicNotes(new Map()); return; }
    let cancelled = false;
    void listPublicNotes().then((list) => {
      if (!cancelled && list) setPublicNotes(new Map(list.map((item) => [item.noteId, item.slug])));
    });
    return () => { cancelled = true; };
  }, [signedInId]);

  // On start: read this device's sync setting and check who is signed in.
  useEffect(() => {
    if (status !== "ready") return;
    let cancelled = false;
    (async () => {
      const [state, user] = await Promise.all([getSyncState().catch(() => null), fetchSyncUser()]);
      if (cancelled) return;
      setSyncStateView(state);
      setSyncUser(user);
      if (!state?.enabled || !state.owner) {
        setSyncPhase("off");
        return;
      }
      if (user === "offline") {
        syncOwner.current = state.owner; // retried when the connection comes back
        setSyncPhase("offline");
        return;
      }
      if (!user) {
        setSyncPhase("signed-out");
        return;
      }
      if (user.id !== state.owner) {
        setSyncPhase("other-account");
        return;
      }
      syncOwner.current = state.owner;
      void sync();
    })();
    return () => { cancelled = true; };
  }, [status, sync]);

  // While syncing is on: catch up when the app comes back, when the connection returns, and every minute.
  useEffect(() => {
    const onWake = () => {
      if (document.visibilityState === "visible" && syncOwner.current) void sync();
    };
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("online", onWake);
    const timer = window.setInterval(onWake, SYNC_INTERVAL_MS);
    return () => {
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("online", onWake);
      window.clearInterval(timer);
    };
  }, [sync]);

  async function turnOnSync() {
    setSyncPhase("busy");
    const user = await fetchSyncUser();
    setSyncUser(user);
    if (user === "offline") {
      setSyncPhase("off");
      setToast({ message: tx("You are offline. Try again when you are connected.", "오프라인이에요. 연결된 뒤 다시 시도해 주세요.") });
      return;
    }
    if (!user) {
      setSyncPhase("off");
      return;
    }
    try {
      if ((await enableSync(user)) === "needs-switch") {
        setSyncPhase("needs-switch");
        return;
      }
    } catch {
      setSyncPhase("error");
      return;
    }
    syncOwner.current = user.id;
    setSyncStateView(await getSyncState().catch(() => null));
    await sync();
  }

  async function confirmSwitch() {
    const user = syncUser;
    if (!user || user === "offline") return;
    setSyncPhase("busy");
    try {
      await switchAccount(user);
    } catch {
      setSyncPhase("error");
      return;
    }
    setNotes([]);
    showBoards({ boards: [], cards: [] });
    closeComposer();
    syncOwner.current = user.id;
    await sync();
  }

  async function turnOffSync() {
    syncOwner.current = null;
    if (syncTimer.current) window.clearTimeout(syncTimer.current);
    await disableSync().catch(() => undefined);
    setSyncStateView(await getSyncState().catch(() => null));
    setSyncPhase("off");
  }

  const filtered = useMemo(
    () => (today ? searchNotes(notes, query, { today, timeZone: deviceTimeZone() }) : notes),
    [notes, query, today],
  );
  const agenda = useMemo(() => (today ? buildAgenda(filtered, agendaRange(range, today)) : []), [filtered, range, today]);
  const preview = useMemo(() => (tagInput.trim() ? classifyTag(tagInput, context) : null), [tagInput, context]);

  const describeTag = useCallback((tag: Tag) => {
    if (tag.kind === "date" && today) return formatDateTag(tag, localeTag, today);
    if (tag.kind === "amount") return formatAmount(tag, localeTag);
    if (tag.kind === "person" || tag.kind === "place") return tag.label;
    return `#${tag.label}`;
  }, [localeTag, today]);

  // Tags written in the text ("#여행", "#[내일 3시]", "#[12,000원]"), shown while typing.
  const inlineTags = useMemo(() => {
    if (!today) return [];
    const seen = new Set(tags);
    return findInlineTags(body, context).map((item) => item.tag).filter((tag) => !seen.has(tag.key) && seen.add(tag.key));
  }, [body, tags, context, today]);
  const totals = useMemo(() => sumAmounts(filtered), [filtered]);
  // People (@민수) and places (📍강남역) across all notes, most recently used first.
  const people = useMemo(() => buildDirectory(notes, "person"), [notes]);
  const places = useMemo(() => buildDirectory(notes, "place"), [notes]);
  // While typing "@…" or "📍…" in the tag box: names already used in other notes.
  const typedName = typedDirectoryName(tagInput);
  const suggestions = useMemo(() => {
    if (!typedName) return [];
    return directorySuggestions(typedName.kind === "person" ? people : places, typedName.text, new Set(tags));
  }, [typedName?.kind, typedName?.text, people, places, tags]); // eslint-disable-line react-hooks/exhaustive-deps

  const dayLabel = useCallback((date: string) => {
    if (!today) return date;
    const relative = relativeDay(date, today);
    const day = formatDay(date, localeTag, today);
    if (relative === "today") return `${tx("Today", "오늘")} · ${day}`;
    if (relative === "tomorrow") return `${tx("Tomorrow", "내일")} · ${day}`;
    if (relative === "yesterday") return `${tx("Yesterday", "어제")} · ${day}`;
    return day;
  }, [localeTag, today, tx]);

  // ---- Composer ------------------------------------------------------------

  function commitTagInput(current: string[] = tags): string[] {
    if (!tagInput.trim()) return current;
    const result = addTag(current, tagInput, context);
    if (result.ok) {
      setTags(result.tags);
      setTagInput("");
      setTagNotice(null);
      return result.tags;
    }
    if (result.reason === "duplicate") {
      setTagInput("");
      setTagNotice(tx("This tag is already added.", "이미 추가한 태그예요."));
    } else if (result.reason === "limit") {
      setTagNotice(fill(tx("You can add up to {count} tags.", "태그는 {count}개까지 붙일 수 있어요."), { count: MAX_TAGS }));
    }
    return current;
  }

  /** "＋ Person" / "＋ Place": starts a person or place tag in the tag box. */
  function startDirectoryTag(prefix: string) {
    setTagInput(prefix);
    setTagNotice(null);
    setTimeout(() => {
      const input = tagInputRef.current;
      if (!input) return;
      input.focus();
      input.setSelectionRange(prefix.length, prefix.length);
    }, 0);
  }

  /** Adds a suggested person or place as it is already written in other notes. */
  function addSuggested(entry: DirectoryEntry<Note>) {
    const result = addTag(tags, entry.label, context);
    if (result.ok) setTags(result.tags);
    setTagInput("");
    setTagNotice(null);
    tagInputRef.current?.focus();
  }

  function onTagKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return; // Korean IME: wait for the syllable to finish
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      commitTagInput();
    } else if (event.key === "Backspace" && tagInput === "" && tags.length) {
      setTags(tags.slice(0, -1));
    }
  }

  function onComposerKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
    // Escape closes an untouched composer; typed text is never thrown away by a stray key.
    if (!body.trim() && !tags.length && !tagInput.trim()) {
      event.preventDefault();
      closeComposer();
    }
  }

  function onBodyKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  function resetComposer() {
    setBody("");
    setTags([]);
    setTagInput("");
    setTagNotice(null);
    setFormNotice(null);
    setEditingId(null);
  }

  function closeComposer() {
    resetComposer();
    setComposerOpen(false);
  }

  function focusComposer() {
    window.requestAnimationFrame(() => {
      bodyRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
      bodyRef.current?.focus();
    });
  }

  function openComposer() {
    // "New note" while editing starts a fresh note.
    if (editingId) resetComposer();
    setView("notes");
    setSettingsOpen(false);
    setComposerOpen(true);
    focusComposer();
  }

  async function persist(note: Note) {
    try {
      await saveNote(note);
    } catch {
      setToast({ message: tx("Could not save. Check your browser's storage settings.", "저장하지 못했어요. 브라우저 저장소 설정을 확인해 주세요.") });
      return false;
    }
    if (!askedPersistence.current) {
      askedPersistence.current = true;
      void requestPersistentStorage();
    }
    return true;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status !== "ready" || !today) return;
    const finalTags = commitTagInput();
    // Text tags join the typed ones; "#[내일 3시]" in the text is pinned to its date.
    const draft = withInlineTags({ body, tags: finalTags }, context);
    const existing = editingId ? notes.find((note) => note.id === editingId) : undefined;
    // A note deleted on another device while being edited here comes back under the same id.
    const note = existing ? updateNote(existing, draft) : createNote(draft, editingId ?? crypto.randomUUID());
    if (!note) {
      setFormNotice(tx("Write something or add a tag first.", "내용을 적거나 태그를 붙여 주세요."));
      return;
    }
    if (note !== existing && !(await persist(note))) return;
    setNotes((current) => sortNotes([note, ...current.filter((item) => item.id !== note.id)]));
    closeComposer();
    if (note !== existing) {
      scheduleSync();
      setToast({ message: existing ? tx("Note updated.", "메모를 수정했어요.") : tx("Note saved.", "메모를 저장했어요.") });
      // A public note's link shows the note as it is now.
      if (publicNotes.has(note.id)) {
        void publishNote(note).then((result) => {
          if (result.status !== "ok") setToast({ message: tx("Saved here, but the public link still shows the previous version. Try again later.", "저장했지만 공개 링크에는 아직 이전 내용이 보여요. 잠시 후 다시 수정해 주세요.") });
        });
      }
    }
  }

  // ---- Public links (tagworks.io/n/<slug>) ---------------------------------

  async function shareLink(slug: string, note: Note) {
    const url = `${window.location.origin}${publicNotePath(slug)}`;
    if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
      try { await navigator.share({ title: noteTitle(note.body, 60) || "TagWorks Notes", url }); return; }
      catch (error) { if ((error as Error).name === "AbortError") return; }
    }
    try {
      await navigator.clipboard.writeText(url);
      setToast({ message: tx("Link copied. Anyone with it can read this note.", "링크를 복사했어요. 링크가 있으면 누구나 이 메모를 볼 수 있어요.") });
    } catch {
      setToast({ message: url });
    }
  }

  async function makePublic(note: Note) {
    if (!signedInId) {
      setToast({ message: tx("Log in to make a note public and share its link.", "로그인하면 메모를 공개하고 링크로 공유할 수 있어요.") });
      return;
    }
    setSharingId(note.id);
    const result = await publishNote(note);
    setSharingId(null);
    if (result.status === "ok") {
      setPublicNotes((current) => new Map(current).set(note.id, result.slug));
      await shareLink(result.slug, note);
      return;
    }
    setToast({ message: result.status === "limit"
      ? tx("You can have up to 100 public notes. Make one private first.", "공개 메모는 100개까지예요. 다른 메모를 비공개로 바꾼 뒤 다시 시도해 주세요.")
      : result.status === "signed-out"
        ? tx("Log in to make a note public and share its link.", "로그인하면 메모를 공개하고 링크로 공유할 수 있어요.")
        : tx("Could not make the note public. Try again.", "메모를 공개하지 못했어요. 다시 시도해 주세요.") });
  }

  async function makePrivate(note: Note) {
    setSharingId(note.id);
    const done = await unpublishNote(note.id);
    setSharingId(null);
    if (!done) { setToast({ message: tx("Could not make the note private. Try again.", "메모를 비공개로 바꾸지 못했어요. 다시 시도해 주세요.") }); return; }
    setPublicNotes((current) => { const next = new Map(current); next.delete(note.id); return next; });
    setToast({ message: tx("The note is private. Its link no longer opens.", "메모를 비공개로 바꿨어요. 이제 링크로 열리지 않아요.") });
  }

  /** Opens a note in the composer. From a board, the board stays in view (stay = true). */
  function startEdit(note: Note, stay = false) {
    setEditingId(note.id);
    setBody(note.body);
    setTags(boxTags(note, context));
    setTagInput("");
    setTagNotice(null);
    setFormNotice(null);
    if (!stay) setView("notes");
    setSettingsOpen(false);
    setComposerOpen(true);
    focusComposer();
  }

  // ---- Boards ----------------------------------------------------------------
  // Only where a note sits is saved here; the note's text and tags are never changed.

  const storageError = () => setToast({ message: tx("Could not save. Check your browser's storage settings.", "저장하지 못했어요. 브라우저 저장소 설정을 확인해 주세요.") });
  const currentBoard = boards.find((board) => board.id === boardId) ?? boards[0] ?? null;

  async function submitBoardForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!boardForm) return;
    const board = boardForm.mode === "rename" && currentBoard
      ? renameBoard(currentBoard, boardForm.name)
      : createBoard(boardForm.name, crypto.randomUUID());
    if (!board) return;
    if (boardForm.mode === "new" && boards.length >= MAX_BOARDS) {
      setToast({ message: fill(tx("You can have up to {count} boards.", "보드는 {count}개까지 만들 수 있어요."), { count: MAX_BOARDS }) });
      return;
    }
    if (board !== currentBoard) {
      try { await saveBoard(board); } catch { storageError(); return; }
      setBoards((current) => sortBoards([...current.filter((item) => item.id !== board.id), board]));
      scheduleSync();
    }
    setBoardId(board.id);
    setBoardForm(null);
    setOpenColumns(new Set());
  }

  async function changeStatus(board: Board, note: Note, value: string) {
    if (!isCardStatus(value)) return;
    const key = cardId(board.id, note.id);
    const card = setCardStatus(cards.get(key), board.id, note.id, value);
    if (!card || card === cards.get(key)) return;
    try { await saveCard(card); } catch { storageError(); return; }
    setCards((current) => new Map(current).set(key, card));
    scheduleSync();
  }

  /** A new note that already carries the board's tag; the board stays in view. */
  function writeOnBoard(tagKey: string) {
    resetComposer();
    setTags([tagKey]);
    setSettingsOpen(false);
    setComposerOpen(true);
    focusComposer();
  }

  async function remove(note: Note) {
    try {
      await deleteNote(note.id);
    } catch {
      setToast({ message: tx("Could not save. Check your browser's storage settings.", "저장하지 못했어요. 브라우저 저장소 설정을 확인해 주세요.") });
      return;
    }
    setNotes((current) => current.filter((item) => item.id !== note.id));
    if (editingId === note.id) closeComposer();
    // A deleted note's public link closes too (undo brings the note back private).
    const wasPublic = publicNotes.has(note.id);
    if (wasPublic) {
      void unpublishNote(note.id);
      setPublicNotes((current) => { const next = new Map(current); next.delete(note.id); return next; });
    }
    setToast({ message: wasPublic ? tx("Note deleted. Its public link is closed.", "메모를 삭제했어요. 공개 링크도 닫혔어요.") : tx("Note deleted.", "메모를 삭제했어요."), undo: note });
    scheduleSync();
  }

  async function undoDelete(deleted: Note) {
    setToast(null);
    // Restoring is a new edit, so it wins over the deletion on other devices too.
    const note = { ...deleted, updatedAt: new Date().toISOString() };
    if (await persist(note)) {
      setNotes((current) => sortNotes([note, ...current.filter((item) => item.id !== note.id)]));
      scheduleSync();
    }
  }

  // ---- Backup --------------------------------------------------------------

  function exportBackup() {
    const blob = new Blob([exportNotes(notes)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `tagworks-notes-${today ?? "backup"}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const incoming = parseBackup(await file.text());
      const result = mergeNotes(notes, incoming);
      await saveNotes(result.changed);
      setNotes(result.notes);
      scheduleSync();
      setToast({
        message: fill(tx("Imported {added} new and {updated} updated notes.", "새 메모 {added}개, 갱신 {updated}개를 가져왔어요."), {
          added: result.added, updated: result.updated,
        }),
      });
    } catch (error) {
      const code = error instanceof ImportError ? error.code : null;
      setToast({
        message: code === "newer_version"
          ? tx("This backup was made by a newer version. Reload the page and try again.", "더 새 버전에서 만든 백업이에요. 페이지를 새로고침한 뒤 다시 시도해 주세요.")
          : code
            ? tx("This file is not a TagWorks Notes backup.", "TagWorks 노트 백업 파일이 아니에요.")
            : tx("Could not save. Check your browser's storage settings.", "저장하지 못했어요. 브라우저 저장소 설정을 확인해 주세요."),
      });
    }
  }

  async function enablePush() {
    if (!vapidPublicKey) return;
    setPush("busy");
    try {
      const result = await subscribe(vapidPublicKey);
      if (result === "denied") {
        setPush(Notification.permission === "denied" ? "denied" : "off");
        return;
      }
      await syncReminders({ subscription: result, notes, timeZone: deviceTimeZone(), lang: locale, leadMinutes: lead, force: true });
      setSubscription(result);
      setPush("on");
      setToast({ message: fill(tx("Reminders are on: {when}.", "알림을 켰어요: {when}"), { when: leadLabel(lead) }) });
    } catch {
      setPush("off");
      setToast({ message: tx("Could not turn on reminders. Try again later.", "알림을 켜지 못했어요. 잠시 후 다시 시도해 주세요.") });
    }
  }

  function leadLabel(minutes: number): string {
    if (minutes === 0) return tx("at the start time", "정시에");
    if (minutes === 60) return tx("1 hour before", "1시간 전");
    if (minutes === 1440) return tx("1 day before", "하루 전");
    return fill(tx("{minutes} minutes before", "{minutes}분 전"), { minutes });
  }

  function changeLead(value: string) {
    const next = Number(value);
    if (!isReminderLead(next)) return;
    setReminderLead(next);
    setLead(next); // the sync effect re-sends every reminder with the new time
  }

  function mapUrl(place: string): string {
    return locale === "ko"
      ? `https://map.naver.com/p/search/${encodeURIComponent(place)}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
  }

  async function disablePush() {
    if (!subscription) return;
    setPush("busy");
    await unsubscribe(subscription).catch(() => undefined);
    setSubscription(null);
    setPush("off");
  }

  async function install() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice.catch(() => null);
    setInstallPrompt(null);
  }

  // ---- Pieces ----------------------------------------------------------------

  /** Non-date tags for an agenda line, minus those already readable in its title. */
  function agendaTags(note: Note): string {
    const title = noteTitle(note.body).toLowerCase();
    return note.tags.map(readStoredTag).filter((tag) => tag.kind !== "date").map(describeTag)
      .filter((label) => !title.includes(label.toLowerCase())).join(" ");
  }

  function kindClass(tag: Tag): string {
    switch (tag.kind) {
      case "date": return ` ${styles.dateChip}`;
      case "amount": return ` ${styles.amountChip}`;
      case "person": return ` ${styles.personChip}`;
      case "place": return ` ${styles.placeChip}`;
      default: return "";
    }
  }

  /** The note text with its #tags shown like the chips ("#[2026-12-10 15:00]" → "12월 10일 (목) 오후 3:00"). */
  function renderBody(text: string) {
    const parts: React.ReactNode[] = [];
    let last = 0;
    for (const item of findInlineTags(text, context)) {
      if (item.start > last) parts.push(text.slice(last, item.start));
      parts.push(
        <mark key={item.start} className={`${styles.inlineMark}${item.tag.kind === "amount" ? ` ${styles.inlineAmount}` : item.tag.kind === "person" ? ` ${styles.inlinePerson}` : item.tag.kind === "place" ? ` ${styles.inlinePlace}` : ""}`} title={text.slice(item.start, item.end)}>
          {describeTag(item.tag)}
        </mark>,
      );
      last = item.end;
    }
    if (last < text.length) parts.push(text.slice(last));
    return parts;
  }

  function tagChip(key: string, options: { removable?: boolean } = {}) {
    const tag = readStoredTag(key);
    const label = describeTag(tag);
    const className = `${styles.chip}${kindClass(tag)}`;
    if (options.removable) {
      return (
        <li key={key} className={className}>
          <span title={tag.key}>{label}</span>
          <button type="button" className={styles.chipRemove} onClick={() => setTags(removeTag(tags, key))}
            aria-label={fill(tx("Remove tag {tag}", "{tag} 태그 빼기"), { tag: label })}>×</button>
        </li>
      );
    }
    // In a note: clicking a tag filters by it (a date tag filters by its day).
    const token = tag.kind === "date" ? tag.date : tagQueryToken(tag.key);
    const active = hasQueryToken(query, token);
    return (
      <li key={key}>
        <button type="button" className={`${className}${active ? ` ${styles.chipActive}` : ""}`} title={tag.key}
          aria-pressed={active} onClick={() => setQuery(toggleQueryToken(query, token))}>{label}</button>
        {tag.kind === "place" ? (
          <a className={styles.mapLink} href={mapUrl(tag.name)} target="_blank" rel="noopener noreferrer"
            aria-label={fill(tx("Open {place} in maps", "{place} 지도 열기"), { place: tag.name })}>{tx("Map", "지도")} ↗</a>
        ) : null}
      </li>
    );
  }

  /** People or Places: each name with how many notes mention it and the latest few. */
  function directoryView(kind: "person" | "place", entries: DirectoryEntry<Note>[]) {
    const person = kind === "person";
    return (
      <section aria-label={person ? tx("People", "인물") : tx("Places", "장소")}>
        <p className={styles.directoryHint}>
          {person
            ? tx("Tag a person with @name (e.g. @Sam), or tap “@ Person” under the tag box.", "@이름(예: @민수)으로 인물을 태그하거나, 태그 칸 아래 “@ 인물”을 눌러 보세요.")
            : tx("Tag a place with 📍name or “place: name”, or tap “📍 Place” under the tag box.", "📍이름이나 “장소: 이름”으로 장소를 태그하거나, 태그 칸 아래 “📍 장소”를 눌러 보세요.")}
        </p>
        {entries.length === 0 ? (
          <div className={styles.emptyCard}>
            <p className={styles.emptyTitle}>{person ? tx("No people tagged yet.", "아직 태그한 인물이 없어요.") : tx("No places tagged yet.", "아직 태그한 장소가 없어요.")}</p>
            <button type="button" className={styles.primary} onClick={() => { openComposer(); startDirectoryTag(person ? PERSON_START : PLACE_START); }}>
              + {person ? tx("Write a note with a person", "인물 태그로 메모 쓰기") : tx("Write a note with a place", "장소 태그로 메모 쓰기")}
            </button>
          </div>
        ) : (
          <ul className={styles.directory}>
            {entries.map((entry) => (
              <li key={entry.key} className={styles.directoryEntry}>
                <div className={styles.directoryHead}>
                  <span className={`${styles.chip} ${person ? styles.personChip : styles.placeChip}`}>{entry.label}</span>
                  <span className={styles.meta}>{fill(tx("{count} notes", "메모 {count}개"), { count: entry.notes.length })}</span>
                  {!person ? (
                    <a className={styles.mapLink} href={mapUrl(entry.name)} target="_blank" rel="noopener noreferrer"
                      aria-label={fill(tx("Open {place} in maps", "{place} 지도 열기"), { place: entry.name })}>{tx("Map", "지도")} ↗</a>
                  ) : null}
                  <button type="button" className={`${styles.link} ${styles.directoryAll}`}
                    onClick={() => { setQuery(tagQueryToken(entry.key)); setView("notes"); }}>{tx("See all", "모두 보기")} →</button>
                </div>
                <ul className={styles.directoryNotes}>
                  {entry.notes.slice(0, 3).map((note) => (
                    <li key={note.id}>
                      <button type="button" className={styles.directoryNote} onClick={() => startEdit(note)}>
                        <span>{noteTitle(note.body) || tx("(no text)", "(내용 없음)")}</span>
                        <time className={styles.meta} dateTime={note.updatedAt}>{editedFormat.format(new Date(note.updatedAt))}</time>
                      </button>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  }

  function statusLabel(status: CardStatus): string {
    switch (status) {
      case "todo": return tx("To do", "할 일");
      case "in_progress": return tx("In progress", "진행 중");
      case "in_review": return tx("In review", "검토 대기");
      case "done": return tx("Done", "완료");
    }
  }

  /** Boards: each board shows the notes tagged with its name, in four columns. */
  function boardsView() {
    const board = currentBoard;
    const tag = board ? boardTag(board.name) : null;
    const tagLabel = tag ? describeTag(tag) : "";
    // Like People and Places, a board reads all notes (the search box does not narrow it).
    const columns = board ? boardColumns(board, notes, cards) : [];
    const total = columns.reduce((sum, column) => sum + column.items.length, 0);
    const form = boardForm ? (
      <form className={styles.boardForm} onSubmit={submitBoardForm}
        onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); setBoardForm(null); } }}>
        <label className={styles.srOnly} htmlFor="board-name">{tx("Board name", "보드 이름")}</label>
        <input id="board-name" value={boardForm.name} maxLength={MAX_BOARD_NAME} autoComplete="off" autoFocus
          placeholder={tx("Board name = tag, e.g. work", "보드 이름 = 태그 (예: 업무)")}
          onChange={(event) => setBoardForm({ ...boardForm, name: event.target.value })} />
        <button type="submit" className={styles.primary} disabled={!boardForm.name.trim()}>
          {boardForm.mode === "rename" ? tx("Save name", "이름 저장") : tx("Create board", "보드 만들기")}
        </button>
        <button type="button" className={styles.secondary} onClick={() => setBoardForm(null)}>{tx("Cancel", "취소")}</button>
      </form>
    ) : null;
    return (
      <section aria-label={tx("Boards", "보드")}>
        <p className={styles.directoryHint}>
          {board && tag
            ? fill(tx("Notes tagged {tag} show up here. Move them from To do to Done; to take a note off, remove {tag} from it.", "{tag} 태그가 붙은 메모가 여기에 모여요. 할 일에서 완료까지 옮기고, 보드에서 빼려면 메모에서 {tag} 태그를 지우세요."), { tag: tagLabel })
            : tx("A board collects the notes tagged with its name. Name a board “work” and every note tagged #work shows up on it.", "보드는 이름과 같은 태그가 붙은 메모를 모아 보여 줘요. 보드 이름을 “업무”로 만들면 #업무 메모가 모두 보여요.")}
        </p>
        {!board ? (
          form ?? (
            <div className={styles.emptyCard}>
              <p className={styles.emptyTitle}>{tx("No boards yet.", "아직 보드가 없어요.")}</p>
              <button type="button" className={styles.primary} onClick={() => setBoardForm({ mode: "new", name: "" })}>+ {tx("New board", "새 보드")}</button>
            </div>
          )
        ) : (
          <>
            <div className={styles.boardBar}>
              <label className={styles.boardPicker}>
                <span className={styles.srOnly}>{tx("Board", "보드")}</span>
                <select value={board.id} onChange={(event) => { setBoardId(event.target.value); setBoardForm(null); setOpenColumns(new Set()); }}>
                  {boards.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
              <button type="button" className={styles.secondary} onClick={() => setBoardForm({ mode: "rename", name: board.name })}>{tx("Rename", "이름 바꾸기")}</button>
              <button type="button" className={styles.secondary} onClick={() => setBoardForm({ mode: "new", name: "" })}>+ {tx("New board", "새 보드")}</button>
              {tag ? (
                <button type="button" className={styles.primary} onClick={() => writeOnBoard(tag.key)}>
                  + {fill(tx("Note with {tag}", "{tag} 메모 쓰기"), { tag: tagLabel })}
                </button>
              ) : null}
            </div>
            {form}
            {total === 0 ? (
              <div className={styles.emptyCard}>
                <p className={styles.emptyTitle}>{fill(tx("No notes tagged {tag} yet.", "아직 {tag} 태그가 붙은 메모가 없어요."), { tag: tagLabel })}</p>
                <p>{fill(tx("Add {tag} to a note, or write a new one from here.", "메모에 {tag} 태그를 붙이거나 여기서 새 메모를 써 보세요."), { tag: tagLabel })}</p>
              </div>
            ) : (
              <div className={styles.kanban}>
                {columns.map((column) => {
                  const open = openColumns.has(column.status);
                  const shown = open ? column.items : column.items.slice(0, BOARD_COLUMN_LIMIT);
                  return (
                    <section key={column.status} className={styles.column} aria-labelledby={`column-${column.status}`}>
                      <h2 id={`column-${column.status}`} className={styles.columnTitle}>
                        {statusLabel(column.status)} <span className={styles.meta}>{column.items.length}</span>
                      </h2>
                      {column.items.length === 0 ? <p className={styles.columnEmpty}>{tx("No cards", "카드 없음")}</p> : (
                        <ul className={styles.cards}>
                          {shown.map(({ note, status }) => {
                            const title = noteTitle(note.body) || tx("(no text)", "(내용 없음)");
                            const otherTags = note.tags.filter((key) => key.toLocaleLowerCase() !== tag?.key.toLocaleLowerCase()).slice(0, 4);
                            return (
                              <li key={note.id} className={`${styles.card}${note.id === editingId ? ` ${styles.noteEditing}` : ""}`}>
                                <button type="button" className={styles.cardOpen} onClick={() => startEdit(note, true)}
                                  aria-label={fill(tx("Open “{note}”", "“{note}” 열기"), { note: title })}>{title}</button>
                                {otherTags.length ? (
                                  <p className={styles.cardTags}>{otherTags.map((key) => describeTag(readStoredTag(key))).join(" · ")}</p>
                                ) : null}
                                <label className={styles.cardActions}>
                                  <span className={styles.srOnly}>{fill(tx("Status of “{note}”", "“{note}” 상태"), { note: title })}</span>
                                  <select value={status} onChange={(event) => void changeStatus(board, note, event.target.value)}>
                                    {BOARD_STATUSES.map((value) => <option key={value} value={value}>{statusLabel(value)}</option>)}
                                  </select>
                                </label>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                      {column.items.length > BOARD_COLUMN_LIMIT ? (
                        <button type="button" className={`${styles.link} ${styles.columnMore}`} aria-expanded={open}
                          onClick={() => setOpenColumns((current) => { const next = new Set(current); if (open) next.delete(column.status); else next.add(column.status); return next; })}>
                          {open ? tx("Show fewer", "접기") : fill(tx("Show all {count}", "{count}개 모두 보기"), { count: column.items.length })}
                        </button>
                      ) : null}
                    </section>
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>
    );
  }

  function syncSection() {
    const user = syncUser && syncUser !== "offline" ? syncUser : null;
    const account = user?.email ?? syncState?.email ?? "";
    const owner = syncState?.email ?? "";
    const on = syncPhase === "on" || (syncPhase === "busy" && Boolean(syncOwner.current));
    const lastSynced = syncState?.lastSyncedAt ? editedFormat.format(new Date(syncState.lastSyncedAt)) : null;
    let message: React.ReactNode;
    let actions: React.ReactNode = null;
    switch (syncPhase) {
      case "loading":
        message = "…";
        break;
      case "off":
        if (user) {
          message = fill(tx("Sync with {email} to see the same notes on your other devices.", "{email} 계정과 동기화하면 다른 기기에서도 같은 메모를 볼 수 있어요."), { email: user.email ?? "" });
          actions = <button type="button" className={styles.primary} onClick={turnOnSync}>{tx("Turn on sync", "동기화 켜기")}</button>;
        } else {
          message = syncUser === "offline"
            ? tx("You can turn on sync when you are online.", "인터넷에 연결되면 동기화를 켤 수 있어요.")
            : tx("Log in to keep your notes in step across devices.", "로그인하면 여러 기기에서 메모를 맞춰 쓸 수 있어요.");
          actions = syncUser === "offline" ? null : <a className={styles.primary} href={LOGIN_FOR_SYNC}>{tx("Log in to sync", "로그인하고 동기화")}</a>;
        }
        break;
      case "on":
      case "busy":
        message = syncPhase === "busy"
          ? tx("Syncing…", "동기화하는 중…")
          : lastSynced
            ? fill(tx("{email} · last synced {time}", "{email} · 마지막 동기화 {time}"), { email: account, time: lastSynced })
            : account;
        actions = on ? (
          <>
            <button type="button" className={styles.secondary} onClick={() => void sync()} disabled={syncPhase === "busy"}>{tx("Sync now", "지금 동기화")}</button>
            <button type="button" className={styles.secondary} onClick={turnOffSync} disabled={syncPhase === "busy"}>{tx("Turn off", "끄기")}</button>
          </>
        ) : null;
        break;
      case "offline":
        message = tx("You are offline. Changes will sync when you are back online.", "오프라인이에요. 연결되면 바뀐 내용을 자동으로 맞춰요.");
        actions = <button type="button" className={styles.secondary} onClick={turnOffSync}>{tx("Turn off", "끄기")}</button>;
        break;
      case "error":
        message = tx("Could not sync. Try again in a moment.", "동기화하지 못했어요. 잠시 후 다시 시도해 주세요.");
        actions = (
          <>
            <button type="button" className={styles.secondary} onClick={() => (syncOwner.current ? void sync() : void turnOnSync())}>{tx("Try again", "다시 시도")}</button>
            <button type="button" className={styles.secondary} onClick={turnOffSync}>{tx("Turn off", "끄기")}</button>
          </>
        );
        break;
      case "signed-out":
        message = tx("You are logged out, so sync is paused. Log in again to continue.", "로그아웃돼서 동기화를 멈췄어요. 다시 로그인하면 이어서 맞춰요.");
        actions = (
          <>
            <a className={styles.primary} href={LOGIN_FOR_SYNC}>{tx("Log in", "로그인")}</a>
            <button type="button" className={styles.secondary} onClick={turnOffSync}>{tx("Turn off", "끄기")}</button>
          </>
        );
        break;
      case "other-account":
      case "needs-switch":
        message = syncPhase === "needs-switch" || !syncState?.enabled
          ? fill(tx("The notes on this device are synced with {owner}. To use {email} instead, this device's notes are removed and {email}'s notes are downloaded. Notes not yet synced would be lost, so export a backup first.", "이 기기의 메모는 {owner} 계정과 동기화돼 있어요. {email} 계정으로 바꾸면 이 기기의 메모를 지우고 {email} 계정의 메모를 받아요. 아직 동기화하지 않은 메모는 사라지니 먼저 백업을 내보내 두세요."), { owner, email: account })
          : fill(tx("You are logged in as {email}, but this device syncs with {owner}. Sync is paused.", "지금 {email} 계정으로 로그인돼 있지만, 이 기기는 {owner} 계정과 동기화하고 있어요. 동기화를 멈췄어요."), { owner, email: account });
        actions = (
          <>
            <button type="button" className={styles.secondary} onClick={exportBackup} disabled={!notes.length}>{tx("Export backup", "백업 내보내기")}</button>
            {user ? <button type="button" className={`${styles.secondary} ${styles.danger}`} onClick={confirmSwitch}>{fill(tx("Remove and switch to {email}", "지우고 {email}(으)로 바꾸기"), { email: account })}</button> : null}
            <button type="button" className={styles.secondary} onClick={syncPhase === "needs-switch" ? () => setSyncPhase("off") : turnOffSync}>{tx("Cancel", "취소")}</button>
          </>
        );
        break;
    }
    return (
      <section className={styles.reminders} aria-label={tx("Account sync", "계정 동기화")}>
        <p className={styles.remindersTitle}>
          <strong>{tx("Account sync", "계정 동기화")}</strong>
          <span className={on ? styles.on : undefined}>{on ? tx("On", "켜짐") : syncPhase === "loading" ? "…" : tx("Off", "꺼짐")}</span>
        </p>
        <p role="status">{message}</p>
        {actions ? <div className={styles.footerActions}>{actions}</div> : null}
        <p className={styles.help}>
          {tx("With sync on, your notes (including their text) are stored in your TagWorks account. If the same note is edited on two devices, the later edit is kept.", "동기화를 켜면 메모 내용이 TagWorks 계정(서버)에 저장돼요. 같은 메모를 두 기기에서 고치면 나중에 고친 내용만 남아요.")}
        </p>
      </section>
    );
  }

  const editedFormat = useMemo(() => new Intl.DateTimeFormat(localeTag, { dateStyle: "medium", timeStyle: "short" }), [localeTag]);

  const syncNeedsAttention = ["signed-out", "other-account", "needs-switch", "error"].includes(syncPhase);

  return (
    <div className={styles.app}>
      <div className={`${bar.bar} ${styles.notesBar}`}>
        <h1 className={`${bar.title} ${styles.title}`}>{tx("Notes", "노트")}</h1>
        <nav className={styles.tabs} aria-label={tx("View", "보기")}>
          <button type="button" aria-pressed={view === "notes" && !settingsOpen} onClick={() => { setView("notes"); setSettingsOpen(false); }}>{tx("Notes", "메모")}</button>
          <button type="button" aria-pressed={view === "agenda" && !settingsOpen} onClick={() => { setView("agenda"); setSettingsOpen(false); }}>{tx("Agenda", "일정")}</button>
          <button type="button" aria-pressed={view === "people" && !settingsOpen} onClick={() => { setView("people"); setSettingsOpen(false); }}>{tx("People", "인물")}</button>
          <button type="button" aria-pressed={view === "places" && !settingsOpen} onClick={() => { setView("places"); setSettingsOpen(false); }}>{tx("Places", "장소")}</button>
          <button type="button" aria-pressed={view === "boards" && !settingsOpen} onClick={() => { setView("boards"); setSettingsOpen(false); }}>{tx("Boards", "보드")}</button>
        </nav>
        <button type="button" className={bar.primary} onClick={openComposer} disabled={status !== "ready"}
          aria-controls="note-composer" aria-expanded={composerOpen} aria-label={tx("New note", "새 메모")}>
          <span aria-hidden="true">+</span><span className={bar.primaryLabel}>{tx("New note", "새 메모")}</span>
        </button>
        <button type="button" className={bar.settingsButton} aria-pressed={settingsOpen} aria-controls="note-settings"
          onClick={() => { setSettingsOpen((open) => !open); if (!settingsOpen) closeComposer(); }}
          aria-label={syncNeedsAttention ? tx("Settings (sync needs attention)", "설정 (동기화 확인 필요)") : tx("Settings", "설정")}>
          <GearIcon />
          {syncNeedsAttention ? <span className={bar.attention} aria-hidden="true" /> : null}
        </button>
      </div>

      <main className={styles.main}>
        {status === "unavailable" ? (
          <p className={styles.alert} role="alert">
            {tx("This browser cannot store notes (private browsing may block it), so notes will not be saved.", "이 브라우저에서는 메모를 저장할 수 없어요(사생활 보호 모드 등). 적은 메모가 남지 않아요.")}
          </p>
        ) : null}

        {settingsOpen ? (
          <section id="note-settings" className={styles.settings} aria-labelledby="note-settings-title">
            <div className={styles.composerHead}>
              <h2 id="note-settings-title" className={styles.settingsTitle}>{tx("Settings", "설정")}</h2>
              <button type="button" className={styles.closeButton} onClick={() => setSettingsOpen(false)} aria-label={tx("Close", "닫기")}>×</button>
            </div>
          {status === "ready" ? syncSection() : null}
          {push !== "hidden" ? (
            <section className={styles.reminders} aria-label={tx("Schedule reminders", "일정 알림")}>
              <p className={styles.remindersTitle}>
                <strong>{tx("Schedule reminders", "일정 알림")}</strong>
                <span className={push === "on" ? styles.on : undefined}>
                  {push === "on" ? tx("On", "켜짐") : push === "busy" ? "…" : tx("Off", "꺼짐")}
                </span>
              </p>
              <p>
                {push === "needs-install"
                  ? tx("On iPhone, add Notes to your Home Screen first, then turn on reminders.", "iPhone에서는 먼저 홈 화면에 추가한 뒤 알림을 켤 수 있어요.")
                  : push === "denied"
                    ? tx("Notifications are blocked for this site. Allow them in your browser settings.", "이 사이트의 알림이 차단돼 있어요. 브라우저 설정에서 허용해 주세요.")
                    : tx("Get a notification for notes with a time.", "시간이 있는 메모의 알림을 받아 보세요.")}
              </p>
              {push === "off" || push === "on" || push === "busy" ? (
                <>
                  <label className={styles.leadPicker}>
                    <span>{tx("When", "알림 시점")}</span>
                    <select value={lead} onChange={(event) => changeLead(event.target.value)} disabled={push === "busy"}>
                      {REMINDER_LEAD_OPTIONS.map((minutes) => <option key={minutes} value={minutes}>{leadLabel(minutes)}</option>)}
                    </select>
                  </label>
                  <div className={styles.footerActions}>
                    {push === "on"
                      ? <button type="button" className={styles.secondary} onClick={disablePush}>{tx("Turn off", "끄기")}</button>
                      : <button type="button" className={styles.primary} onClick={enablePush} disabled={push === "busy"}>{tx("Turn on reminders", "알림 켜기")}</button>}
                  </div>
                  <p className={styles.help}>
                    {tx("To send reminders, only the times of your notes are stored on our server, never their text.", "알림을 보내려고 일정 시각만 서버에 저장해요. 메모 내용은 보내지 않아요.")}
                  </p>
                </>
              ) : null}
          </section>
        ) : null}
        <p>
          {syncOwner.current && syncState?.enabled
            ? tx("Notes are saved in this browser and synced with your account.", "메모는 이 브라우저에 저장되고 계정과 동기화돼요.")
            : tx("Notes are saved only in this browser on this device. Export a backup now and then.", "메모는 이 기기의 이 브라우저에만 저장돼요. 가끔 백업을 내보내 두세요.")}
        </p>
        <div className={styles.footerActions}>
          <button type="button" className={styles.secondary} onClick={exportBackup} disabled={!notes.length}>{tx("Export backup", "백업 내보내기")}</button>
          <button type="button" className={styles.secondary} onClick={() => importRef.current?.click()} disabled={status !== "ready"}>{tx("Import backup", "백업 가져오기")}</button>
          <input ref={importRef} type="file" accept="application/json,.json" hidden onChange={importBackup} />
          {installPrompt ? <button type="button" className={styles.secondary} onClick={install}>{tx("Install app", "앱으로 설치")}</button> : null}
        </div>
        {iosHint ? <p>{tx("On iPhone, tap Share → Add to Home Screen to use Notes like an app.", "iPhone에서는 공유 → 홈 화면에 추가를 누르면 앱처럼 쓸 수 있어요.")}</p> : null}
          </section>
        ) : null}

        {composerOpen ? (
        <form id="note-composer" className={styles.composer} onSubmit={onSubmit} onKeyDown={onComposerKeyDown}
          aria-label={editingId ? tx("Editing a note", "메모 수정 중") : tx("New note", "새 메모")}>
          <div className={styles.composerHead}>
            <p className={styles.editing}>{editingId ? tx("Editing a note", "메모 수정 중") : tx("New note", "새 메모")}</p>
            <button type="button" className={styles.closeButton} onClick={closeComposer} aria-label={tx("Close", "닫기")}>×</button>
          </div>
          <label className={styles.srOnly} htmlFor="note-body">{tx("Note", "메모 내용")}</label>
          <textarea id="note-body" ref={bodyRef} value={body} maxLength={MAX_BODY_LENGTH} rows={4}
            placeholder={tx("Write a note…", "메모를 적어 보세요…")}
            onChange={(event) => { setBody(event.target.value); setFormNotice(null); }} onKeyDown={onBodyKeyDown} />

          <div className={styles.tagBox}>
            {tags.length ? <ul className={styles.chips} aria-label={tx("Tags", "태그")}>{tags.map((key) => tagChip(key, { removable: true }))}</ul> : null}
            <label className={styles.srOnly} htmlFor="note-tag">{tx("Add a tag", "태그 추가")}</label>
            <input id="note-tag" ref={tagInputRef} className={styles.tagInput} value={tagInput} autoComplete="off" enterKeyHint="done"
              placeholder={tx("Add a tag: travel, tomorrow 3pm, $12", "태그 추가: 여행, 내일 3시, 12,000원")}
              onChange={(event) => { setTagInput(event.target.value); setTagNotice(null); }} onKeyDown={onTagKeyDown}
              aria-describedby="note-tag-help" />
          </div>
          <div className={styles.quickTags}>
            <button type="button" className={`${styles.quickTag} ${styles.quickPerson}`} onClick={() => startDirectoryTag(PERSON_START)}>
              <span aria-hidden="true">@</span> {tx("Person", "인물")}
            </button>
            <button type="button" className={`${styles.quickTag} ${styles.quickPlace}`} onClick={() => startDirectoryTag(PLACE_START)}>
              <span aria-hidden="true">📍</span> {tx("Place", "장소")}
            </button>
            {suggestions.length ? (
              <ul className={styles.suggestions} aria-label={typedName?.kind === "person" ? tx("People you have tagged", "태그한 인물") : tx("Places you have tagged", "태그한 장소")}>
                {suggestions.map((entry) => (
                  <li key={entry.key}>
                    <button type="button" className={`${styles.chip}${typedName?.kind === "person" ? ` ${styles.personChip}` : ` ${styles.placeChip}`}`}
                      onMouseDown={(event) => event.preventDefault()} onClick={() => addSuggested(entry)}>{entry.label}</button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <p id="note-tag-help" className={styles.help} aria-live="polite">
            {tagNotice
              ?? (preview
                ? preview.kind === "date"
                  ? fill(tx("Adds a date tag: {date}", "날짜 태그로 추가: {date}"), { date: describeTag(preview) })
                  : preview.kind === "amount"
                    ? fill(tx("Adds an amount tag: {amount}", "금액 태그로 추가: {amount}"), { amount: describeTag(preview) })
                    : preview.kind === "person"
                      ? fill(tx("Adds a person tag: {tag}", "인물 태그로 추가: {tag}"), { tag: describeTag(preview) })
                      : preview.kind === "place"
                        ? fill(tx("Adds a place tag: {tag}", "장소 태그로 추가: {tag}"), { tag: describeTag(preview) })
                        : fill(tx("Adds the tag {tag}", "태그로 추가: {tag}"), { tag: describeTag(preview) })
                : tx("Press Enter to add. “tomorrow 3pm” is a date, “$12” an amount, “@Sam” a person, “place: Central Park” a place. #tags in the text work too.", "Enter로 추가해요. “내일 3시”는 날짜, “12,000원”은 금액, “@민수”는 사람, “장소: 강남역”은 장소 태그가 돼요. 본문에 #태그를 써도 돼요."))}
          </p>
          {inlineTags.length ? (
            <div className={styles.inlineTags}>
              <span>{tx("From the text:", "본문 태그:")}</span>
              <ul className={styles.chips}>
                {inlineTags.map((tag) => (
                  <li key={tag.key} className={`${styles.chip} ${styles.inlineChip}${kindClass(tag)}`}>
                    {describeTag(tag)}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {formNotice ? <p className={styles.formNotice} role="alert">{formNotice}</p> : null}
          <div className={styles.actions}>
            <button type="button" className={styles.secondary} onClick={closeComposer}>{tx("Cancel", "취소")}</button>
            <button type="submit" className={styles.primary} disabled={status !== "ready"}>
              {editingId ? tx("Save changes", "수정 저장") : tx("Save note", "메모 저장")}
            </button>
          </div>
        </form>
        ) : null}

        {settingsOpen ? null : <>
        {notes.length ? <section className={styles.search} role="search">
          <label className={styles.srOnly} htmlFor="note-search">{tx("Search notes", "메모 검색")}</label>
          <div className={styles.searchRow}>
            <input id="note-search" type="search" value={query} autoComplete="off" spellCheck={false} aria-describedby="note-search-tip"
              placeholder={tx("Search: travel|work -done week", "검색: 여행|업무 -완료 이번주")} onChange={(event) => setQuery(event.target.value)} />
            <span className={styles.tip}>
              <button type="button" className={styles.tipButton} aria-label={tx("How to search", "검색 방법")}>?</button>
              <span id="note-search-tip" role="tooltip" className={styles.tipText}>
                {tx("A space means all tags, | means any of them, and - leaves one out.", "띄어쓰기는 모두 포함, |는 하나라도 포함, -는 제외예요.")}{" "}
                {tx("Dates: today, tomorrow, week, month, 2026-12. Written: created:month. People @name, places place:name.", "날짜: 오늘, 내일, 이번주, 이번달, 2026-12 · 작성일: 작성:이번달 · 사람 @이름 · 장소 장소:이름")}
              </span>
            </span>
          </div>
          {query ? (
            <p className={styles.searchStatus} role="status">
              {fill(tx("{count} notes", "메모 {count}개"), { count: filtered.length })}{" "}
              <button type="button" className={styles.link} onClick={() => setQuery("")}>{tx("Clear search", "검색 지우기")}</button>
            </p>
          ) : null}
        </section> : null}

        {status === "loading" || !today ? (
          <p className={styles.empty}>{tx("Loading notes…", "메모를 불러오는 중…")}</p>
        ) : view === "notes" ? (
          <section aria-label={tx("Notes", "메모")}>
            {totals.totals.length ? (
              <p className={styles.totals}>
                <span>{query ? tx("Total for these notes", "검색된 메모의 금액 합계") : tx("Total", "금액 합계")}</span>
                <strong>{totals.totals.map((amount) => formatAmount(amount, localeTag)).join(" · ")}</strong>
                <span className={styles.meta}>{fill(tx("{count} notes", "메모 {count}개"), { count: totals.notes })}</span>
              </p>
            ) : null}
            {filtered.length === 0 ? (
              notes.length === 0 ? (
                composerOpen ? null : (
                  <div className={styles.emptyCard}>
                    <p className={styles.emptyTitle}>{tx("You have no notes yet.", "아직 등록된 메모가 없어요.")}</p>
                    <p>{tx("Write your first note. Add tags like “tomorrow 3pm” or “$12” and it shows up on your agenda or in totals too.", "첫 메모를 등록해 보세요. “내일 3시”, “12,000원” 같은 태그를 붙이면 일정과 금액 합계로도 정리돼요.")}</p>
                    <button type="button" className={styles.primary} onClick={openComposer}>+ {tx("Write your first note", "첫 메모 등록하기")}</button>
                    {syncPhase === "off" && syncUser === null ? (
                      <p className={styles.syncHint}>
                        {tx("Notes stay in this browser.", "메모는 이 브라우저에만 저장돼요.")}{" "}
                        <a href={SIGNUP_FOR_SYNC}>{tx("Create a free account to sync across devices.", "무료 계정을 만들면 여러 기기에서 동기화돼요.")}</a>
                      </p>
                    ) : null}
                  </div>
                )
              ) : <p className={styles.empty}>{tx("No notes match this search.", "검색에 맞는 메모가 없어요.")}</p>
            ) : (
              <ul className={styles.list}>
                {filtered.map((note) => (
                  <li key={note.id} className={`${styles.note}${note.id === editingId ? ` ${styles.noteEditing}` : ""}`}>
                    {note.body ? <p className={styles.noteBody}>{renderBody(note.body)}</p> : null}
                    {note.tags.length ? <ul className={styles.chips}>{note.tags.map((key) => tagChip(key))}</ul> : null}
                    <div className={styles.noteFooter}>
                      <time dateTime={note.updatedAt} className={styles.meta}>
                        {editedFormat.format(new Date(note.updatedAt))}
                        {publicNotes.has(note.id) ? <span className={styles.publicBadge}>{tx("Public", "공개")}</span> : null}
                      </time>
                      <span className={styles.noteActions}>
                        {publicNotes.has(note.id) ? (
                          <>
                            <button type="button" className={styles.link} onClick={() => void shareLink(publicNotes.get(note.id)!, note)}>{tx("Share link", "링크 공유")}</button>
                            <button type="button" className={styles.link} disabled={sharingId === note.id} onClick={() => void makePrivate(note)}>{tx("Make private", "비공개로")}</button>
                          </>
                        ) : (
                          <button type="button" className={styles.link} disabled={sharingId === note.id} onClick={() => void makePublic(note)}
                            title={tx("Anyone with the link can read it, and it shows up in TagWorks search.", "링크가 있으면 누구나 볼 수 있고, TagWorks 검색에도 나와요.")}>
                            {sharingId === note.id ? tx("Sharing…", "공개 중…") : tx("Make public", "공개")}
                          </button>
                        )}
                        <button type="button" className={styles.link} onClick={() => startEdit(note)}>{tx("Edit", "수정")}</button>
                        <button type="button" className={`${styles.link} ${styles.danger}`} onClick={() => remove(note)}>{tx("Delete", "삭제")}</button>
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : view === "people" || view === "places" ? (
          directoryView(view === "people" ? "person" : "place", view === "people" ? people : places)
        ) : view === "boards" ? (
          boardsView()
        ) : (
          <section aria-label={tx("Agenda", "일정")}>
            <div className={styles.rangeTabs} role="group" aria-label={tx("Period", "기간")}>
              {([
                ["upcoming", tx("Upcoming", "다가오는 일정")],
                ["week", tx("This week", "이번 주")],
                ["month", tx("This month", "이번 달")],
                ["all", tx("All", "전체")],
              ] as const).map(([value, label]) => (
                <button key={value} type="button" aria-pressed={range === value} onClick={() => setRange(value)}>{label}</button>
              ))}
            </div>
            {push === "off" ? (
              <p className={styles.reminderHint}>
                {tx("Get a notification for notes with a time.", "시간이 있는 메모의 알림을 받아 보세요.")}{" "}
                <button type="button" className={styles.link} onClick={enablePush}>{tx("Turn on reminders", "알림 켜기")}</button>
              </p>
            ) : null}
            {agenda.length === 0 ? (
              <p className={styles.empty}>
                {tx("Nothing scheduled. Add a date tag such as “tomorrow 3pm” to a note.", "일정이 없어요. 메모에 “내일 3시” 같은 날짜 태그를 붙여 보세요.")}
              </p>
            ) : (
              <ol className={styles.agenda}>
                {agenda.map((day) => (
                  <li key={day.date} className={day.date < today ? styles.past : undefined}>
                    <h2 className={`${styles.day}${day.date === today ? ` ${styles.today}` : ""}`}>
                      <time dateTime={day.date}>{dayLabel(day.date)}</time>
                    </h2>
                    <ul className={styles.items}>
                      {day.items.map((item) => (
                        <li key={`${item.note.id}-${item.tagKey}`}>
                          <button type="button" className={styles.item} onClick={() => startEdit(item.note)}>
                            <span className={styles.time}>{item.time ? formatTime(item.time, localeTag) : tx("All day", "종일")}</span>
                            <span className={styles.itemText}>
                              {noteTitle(item.note.body) || <em>{tx("(no text)", "(내용 없음)")}</em>}
                              {agendaTags(item.note) ? <span className={styles.itemTags}>{agendaTags(item.note)}</span> : null}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            )}
          </section>
        )}
        </>}
      </main>


      {toast ? (
        <div className={styles.toast} role="status">
          <span>{toast.message}</span>
          {toast.undo ? <button type="button" onClick={() => undoDelete(toast.undo!)}>{tx("Undo", "되돌리기")}</button> : null}
        </div>
      ) : null}
    </div>
  );
}
