// TagWorks Notes service worker (scope /notes).
// Notes themselves live in IndexedDB. This worker keeps the app shell available
// offline and shows schedule reminders (web push).
// Bump VERSION to drop old caches after a change to this file.
const VERSION = "v4";
const CACHE = `tagworks-notes-${VERSION}`;
const SHELL = ["/notes", "/notes/manifest.webmanifest", "/brand/tagworks-mark.svg", "/brand/icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      // Only our own caches: other tagworks.io apps share this origin.
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("tagworks-notes-") && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

// The page hands over the static files it loaded before this worker took control.
self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "cache-urls" || !Array.isArray(data.urls)) return;
  const urls = data.urls.filter((url) => typeof url === "string" && new URL(url).origin === self.location.origin && new URL(url).pathname.startsWith("/_next/static/"));
  event.waitUntil(caches.open(CACHE).then((cache) => Promise.all(urls.map((url) => cache.add(url).catch(() => undefined)))));
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // The app page: network first so updates arrive, cache when offline.
  if (request.mode === "navigate" && (url.pathname === "/notes" || url.pathname.startsWith("/notes/"))) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put("/notes", copy));
          }
          return response;
        })
        .catch(() => caches.match("/notes").then((cached) => cached || Response.error())),
    );
    return;
  }

  // Build output has content-hashed names and never changes: cache first.
  if (url.pathname.startsWith("/_next/static/") || SHELL.includes(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })),
    );
  }
});

// ---- Schedule reminders ---------------------------------------------------------
// The server only knows reminder keys ("<note id>|<date tag>") and times; the
// note text is read here, on the device. Key format: lib/notes/reminders.ts.

const NOTES_DB = "tagworks-notes";
const LOCALE_TAGS = { en: "en-US", ko: "ko-KR", ja: "ja-JP", es: "es-ES", de: "de-DE", zh: "zh-CN" };
const TEXT = {
  en: { app: "TagWorks Notes", untitled: "(no text)", soon: "You have something coming up soon.", now: "Now" },
  ko: { app: "TagWorks 노트", untitled: "(내용 없음)", soon: "곧 일정이 있어요.", now: "지금" },
  ja: { app: "TagWorks ノート", untitled: "（本文なし）", soon: "まもなく予定があります。", now: "まもなく" },
  es: { app: "TagWorks Notas", untitled: "(sin texto)", soon: "Tienes algo pronto.", now: "Ahora" },
  de: { app: "TagWorks Notizen", untitled: "(kein Text)", soon: "Gleich steht etwas an.", now: "Jetzt" },
  zh: { app: "TagWorks 笔记", untitled: "（无内容）", soon: "你马上有一个日程。", now: "现在" },
};

/** All notes by id. Never creates the database: if it is missing, there is nothing to show. */
function readNotes() {
  return new Promise((resolve) => {
    let request;
    try {
      request = indexedDB.open(NOTES_DB);
    } catch {
      resolve(new Map());
      return;
    }
    request.onupgradeneeded = () => request.transaction.abort();
    request.onerror = () => resolve(new Map());
    request.onsuccess = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("notes")) {
        db.close();
        resolve(new Map());
        return;
      }
      const all = db.transaction("notes", "readonly").objectStore("notes").getAll();
      all.onsuccess = () => {
        db.close();
        resolve(new Map(all.result.map((note) => [note.id, note])));
      };
      all.onerror = () => {
        db.close();
        resolve(new Map());
      };
    };
  });
}

/** When the note's date tag happens, on this device's clock (wall-clock key, device time zone). */
function startsAt(tagKey) {
  const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(tagKey);
  return match ? new Date(+match[1], +match[2] - 1, +match[3], +match[4], +match[5]).getTime() : NaN;
}

/** "30분 후", "1시간 후", "내일" — whatever lead time the page chose. */
function relative(minutes, lang, text) {
  if (!(minutes > 1)) return text.now;
  const format = new Intl.RelativeTimeFormat(LOCALE_TAGS[lang] || "en-US", { numeric: "auto" });
  if (minutes < 60) return format.format(Math.round(minutes), "minute");
  if (minutes < 1440 - 30) return format.format(Math.round(minutes / 60), "hour");
  return format.format(Math.round(minutes / 1440), "day");
}

function formatTime(tagKey, lang) {
  const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(tagKey);
  if (!match) return "";
  const date = new Date(Date.UTC(+match[1], +match[2] - 1, +match[3], +match[4], +match[5]));
  return new Intl.DateTimeFormat(LOCALE_TAGS[lang] || "en-US", { timeZone: "UTC", hour: "numeric", minute: "2-digit" }).format(date);
}

// Amount keys ("KRW 12000", "USD 12.50") read as money; anything else is a #tag.
// Key format: lib/tags/amount.ts.
const AMOUNT_DIGITS = { KRW: 0, USD: 2, EUR: 2, JPY: 0, GBP: 2, CNY: 2 };
function describeOtherTag(key, lang) {
  if (key.startsWith("@") || key.startsWith("📍")) return key; // person, place
  const match = /^(KRW|USD|EUR|JPY|GBP|CNY) (\d+(?:\.\d+)?)$/.exec(key);
  if (!match) return `#${key}`;
  const digits = AMOUNT_DIGITS[match[1]];
  return new Intl.NumberFormat(LOCALE_TAGS[lang] || "en-US", {
    style: "currency", currency: match[1], minimumFractionDigits: digits, maximumFractionDigits: digits,
  }).format(Number(match[2]));
}

// Same as noteTitle in lib/notes/format.ts.
function firstLine(body) {
  const line = (body || "").split("\n").find((item) => item.trim()) || "";
  const clean = line
    .replace(/#\[\d{4}[-./]\d{1,2}[-./]\d{1,2}(?:[ T]+\d{1,2}:\d{2})?\]/g, "")
    .replace(/#\[([^\]\n]{1,50})\]/g, "$1")
    .replace(/(@|📍)\[([^\]\n]{1,50})\]/gu, "$1$2")
    .replace(/\s{2,}/g, " ")
    .trim();
  return clean.length > 80 ? `${clean.slice(0, 79)}…` : clean;
}

async function showReminders(payload) {
  const lang = TEXT[payload && payload.lang] ? payload.lang : "en";
  const text = TEXT[lang];
  const reminders = payload && Array.isArray(payload.reminders) ? payload.reminders : [];
  const notes = await readNotes();
  let shown = 0;
  for (const reminder of reminders) {
    const split = typeof reminder.key === "string" ? reminder.key.indexOf("|") : -1;
    if (split <= 0) continue;
    const note = notes.get(reminder.key.slice(0, split));
    const tagKey = reminder.key.slice(split + 1);
    // Deleted, or the time was changed after the last sync: stay quiet.
    if (!note || !Array.isArray(note.tags) || !note.tags.includes(tagKey)) continue;
    const start = startsAt(tagKey);
    const minutes = (start - Date.now()) / 60000;
    const title = firstLine(note.body);
    // Tags already readable in the title ("@민수", "📍강남역") are not repeated below it.
    const otherTags = note.tags.filter((tag) => !/^\d{4}-\d{2}-\d{2}/.test(tag))
      .map((tag) => describeOtherTag(tag, lang))
      .filter((label) => !title.toLowerCase().includes(label.toLowerCase()))
      .join(" ");
    await self.registration.showNotification(title || text.untitled, {
      body: [`${relative(minutes, lang, text)} · ${formatTime(tagKey, lang)}`, otherTags].filter(Boolean).join("\n"),
      tag: reminder.key,
      icon: "/brand/icon-192.png",
      badge: "/brand/icon-192.png",
      lang,
      timestamp: Number.isFinite(start) ? start : Date.now(),
      data: { url: "/notes" },
    });
    shown += 1;
  }
  // Browsers require every push to show something.
  if (shown === 0) {
    await self.registration.showNotification(text.app, { body: text.soon, tag: "tagworks-notes-reminder", icon: "/brand/icon-192.png", data: { url: "/notes" } });
  }
}

self.addEventListener("push", (event) => {
  let payload = null;
  try {
    payload = event.data ? event.data.json() : null;
  } catch {
    payload = null;
  }
  event.waitUntil(showReminders(payload));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      const open = windows.find((client) => new URL(client.url).pathname.startsWith("/notes"));
      return open ? open.focus() : self.clients.openWindow("/notes");
    }),
  );
});
