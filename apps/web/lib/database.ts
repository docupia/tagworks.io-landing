import postgres, { type Sql } from "postgres";
import { getAnalyticsDatabaseUrl, getDatabaseUrl } from "@/lib/env";

declare global {
  // eslint-disable-next-line no-var
  var tagworksSql: Sql | undefined;
  var tagworksAnalyticsSql: Sql | undefined;
}

/**
 * How long a query may take before the client is thrown away. The database roles
 * cancel statements after 15s (ingest) and 10s (analytics), so a query still
 * pending past this deadline is waiting on a dead socket. Vercel freezes idle
 * function instances, and a connection that went quiet that way never answers;
 * without this deadline every request on that instance hangs until the 300s limit.
 */
export const QUERY_DEADLINE_MS = 20_000;

type Slot = "tagworksSql" | "tagworksAnalyticsSql";

export class QueryDeadlineError extends Error {
  constructor() {
    super(`Database query did not answer within ${QUERY_DEADLINE_MS / 1000}s; the connection was reset.`);
    this.name = "QueryDeadlineError";
  }
}

/** Drops the shared client so the next query opens a fresh connection. */
function recycle(slot: Slot, client: Sql) {
  if (globalThis[slot] === client) globalThis[slot] = undefined;
  client.end({ timeout: 0 }).catch(() => undefined);
}

/**
 * Wraps a query's then() so it rejects after the deadline and recycles the client.
 * Only awaiting changes: a query used as a fragment inside another query, or its
 * helpers (.values(), .execute()…), behave exactly as before.
 */
function withDeadline<T extends object>(query: T, slot: Slot, client: Sql): T {
  return new Proxy(query, {
    get(target, property, receiver) {
      if (property !== "then") return Reflect.get(target, property, receiver);
      const then = Reflect.get(target, "then", target) as PromiseLike<unknown>["then"];
      return (onFulfilled?: (value: unknown) => unknown, onRejected?: (reason: unknown) => unknown) => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const deadline = new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            recycle(slot, client);
            reject(new QueryDeadlineError());
          }, QUERY_DEADLINE_MS);
        });
        const answer = new Promise((resolve, reject) => then.call(target, resolve, reject));
        return Promise.race([answer, deadline])
          .finally(() => clearTimeout(timer))
          .then(onFulfilled, onRejected);
      };
    },
  });
}

/** A client whose tagged-template queries carry the deadline. */
function guarded(client: Sql, slot: Slot): Sql {
  return new Proxy(client, {
    apply(target, thisArg, args: unknown[]) {
      const result = Reflect.apply(target as unknown as (...a: unknown[]) => unknown, thisArg, args);
      const first = args[0];
      const isTemplate = Array.isArray(first) && "raw" in (first as object);
      return isTemplate && result && typeof result === "object" ? withDeadline(result as object, slot, client) : result;
    },
  });
}

/**
 * max_pipeline 0: one query at a time on a connection. By default postgres.js sends queries
 * without parameters back to back before the first answer arrives. That is a poor fit for
 * Supabase's transaction pooler and the likely cause of /admin queries that never got an answer
 * and ran into the deadline above (2026-12-23). 1 is not enough: the driver would still send a second query behind the first.
 */
export const CONNECTION_OPTIONS = {
  max: 1,
  max_pipeline: 0,
  idle_timeout: 20,
  connect_timeout: 10,
  prepare: false,
  ssl: "require",
} as const;

function open(slot: Slot, url: string) {
  if (!globalThis[slot]) globalThis[slot] = postgres(url, CONNECTION_OPTIONS);
  return guarded(globalThis[slot]!, slot);
}

export const getDatabase = () => open("tagworksSql", getDatabaseUrl());

export const getAnalyticsDatabase = () => open("tagworksAnalyticsSql", getAnalyticsDatabaseUrl());
