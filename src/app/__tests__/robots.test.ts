/** What a crawler may fetch: the pages, and the styles and fonts they need to look right, but not the build's scripts. */
import { describe, expect, it } from "vitest";
import robots from "../robots";

const rules = robots().rules as { allow: string[]; disallow: string[] };

/** The longest rule that matches `path` (`*` is any run of characters, a final `$` the end), as Google reads them. */
function longest(patterns: string[], path: string): number {
  const matching = patterns.filter((p) => {
    const body = p.replace(/\$$/, "").replace(/[.+?^${}()|[\]\\]/g, "\\$&").replaceAll("*", ".*");
    return new RegExp(`^${body}${p.endsWith("$") ? "$" : ""}`).test(path);
  });
  return Math.max(-1, ...matching.map((p) => p.length));
}
const allowed = (path: string): boolean => longest(rules.allow, path) >= longest(rules.disallow, path);

describe("robots.txt", () => {
  it("lets crawlers load the pages, their styles and their fonts", () => {
    for (const path of [
      "/",
      "/video-editing",
      "/llms.txt",
      "/_next/static/chunks/1j8367_4r2m85.css",
      "/_next/static/immutable/chunks/0clk1rfe-z_lw.css",
      "/_next/static/media/4a0b7dd978568ff2-s.p.woff2",
      "/_next/static/immutable/media/4a0b7dd978568ff2-s.p.woff2",
    ]) {
      expect(allowed(path), path).toBe(true);
    }
  });

  it("keeps the build's scripts, the settings and the IndexNow key out", () => {
    for (const path of ["/_next/static/immutable/chunks/06b8u-a2qnsw3.js", "/_next/data/x.json", "/settings", "/5d0b1f26.txt"]) {
      expect(allowed(path), path).toBe(false);
    }
  });
});
