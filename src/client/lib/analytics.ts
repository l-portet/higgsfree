/**
 * Google Analytics events: which visits turn into someone using the app. Production only, like the GA tag in
 * `app/layout.tsx`. An event carries a provider's name at most, never a key, a prompt or a file.
 */
import type { ProviderId } from "@shared/types";
import { readJson, writeJson } from "./storage";
import { persistenceAsked } from "./storage-health";

/**
 * The GA tag's own `gtag()`: it reads `arguments` objects off `dataLayer`, so an array would be ignored. Queued
 * calls are sent once the tag loads. (`window.dataLayer` is typed by `@next/third-parties/google`.)
 */
function gtag(..._args: unknown[]): void {
  // eslint-disable-next-line prefer-rest-params
  (window.dataLayer ??= []).push(arguments);
}

function track(name: string, params: Record<string, string | number> = {}): void {
  if (process.env.NODE_ENV !== "production" || typeof window === "undefined") return;
  gtag("event", name, params);
}

/** A key saved for a provider that had none; `keyCount` counts every provider with a key, this one included. */
export function trackKeyAdded(provider: ProviderId, keyCount: number): void {
  track("key_added", { provider, key_count: keyCount });
}

const FIRST_GENERATION = "higgsfree.firstGeneration";

/**
 * The first finished run in this browser profile, sent once. A profile that finished a run before this event
 * existed is skipped: the first completion has always recorded `higgsfree.persist`. Call before `requestPersistence`.
 */
export function trackFirstGeneration(): void {
  if (readJson<string>(FIRST_GENERATION, "")) return;
  const generatedBefore = persistenceAsked();
  writeJson(FIRST_GENERATION, new Date().toISOString());
  if (!generatedBefore) track("first_generation");
}
