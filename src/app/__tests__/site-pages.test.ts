/** The indexed pages: the sitemap and llms.txt read one list, and it must name every page that exists. */
import { existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SITE_PAGES } from "../site-pages";
import sitemap from "../sitemap";
import { GET } from "../llms.txt/route";

const APP = fileURLToPath(new URL("..", import.meta.url));
/** Views onto the visitor's own library, or a duplicate of `/`: `noindex`, so not listed. */
const UNLISTED = ["/video", "/favorites", "/settings"];

describe("site pages", () => {
  it("lists every page in the app but the unlisted views, each with a real date", () => {
    const pages = readdirSync(APP, { withFileTypes: true })
      .filter((d) => d.isDirectory() && existsSync(`${APP}/${d.name}/page.tsx`))
      .map((d) => `/${d.name}`);
    expect(SITE_PAGES.map((p) => p.path).sort()).toEqual(["/", ...pages.filter((p) => !UNLISTED.includes(p))].sort());
    for (const p of SITE_PAGES) {
      expect(p.updated, p.path).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(new Date(`${p.updated}T00:00:00Z`).getTime(), p.path).not.toBeNaN();
    }
  });

  it("the sitemap dates each page by its own text", () => {
    const urls = sitemap();
    expect(urls).toHaveLength(SITE_PAGES.length);
    expect(urls[0]).toMatchObject({ url: "https://higgsfree.com/", lastModified: SITE_PAGES[0]!.updated });
  });

  it("llms.txt links every page, as plain text", async () => {
    const res = GET();
    expect(res.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    const text = await res.text();
    expect(text.startsWith("# higgsfree\n\n> ")).toBe(true);
    for (const p of SITE_PAGES) expect(text).toContain(`](https://higgsfree.com${p.path === "/" ? "/" : p.path}): `);
    expect(text).toContain("kunal12203/higgsfree");
    expect(text).not.toMatch(/\$\d/); // no prices
  });
});
