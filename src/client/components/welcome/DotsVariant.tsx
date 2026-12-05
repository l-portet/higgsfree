import { useMemo } from "react";
import { cn } from "@/lib/cn";
import { DialogDescription, DialogTitle } from "@/components/ui/Dialog";
import type { VariantProps } from "../WelcomeDialog";
import { usd } from "./data";
import { Chip, DARK_PATTERNS } from "./parts";

/** 48 × 25 = 1,200 dots: one per credit of Higgsfield's Plus plan, the first with Seedance 2.5. */
const COLS = 48;
const ROWS = 25;

/** A 5 × 7 dot font, just the characters the two panels spell. */
const FONT: Record<string, string[]> = {
  "?": ["01110", "10001", "00001", "00010", "00100", "00000", "00100"],
  $: ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  ".": ["0", "0", "0", "0", "0", "1", "1"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
};

/** The cells `text` lights at `scale`, centred on the grid (plus an optional small prefix glyph, top-left of it). */
function glyphCells(text: string, scale: number, prefix?: string): Set<number> {
  const cells = new Set<number>();
  const glyphs = [...text].map((c) => FONT[c]).filter((g): g is string[] => g !== undefined);
  const pre = prefix ? FONT[prefix] : undefined;
  const width = glyphs.reduce((w, g) => w + ((g[0]?.length ?? 0) + 1) * scale, 0) - scale + (pre ? (pre[0]?.length ?? 0) + 1 : 0);
  let x = Math.floor((COLS - width) / 2);
  const y0 = Math.floor((ROWS - 7 * scale) / 2);
  const put = (g: string[], gx: number, gy: number, s: number) =>
    g.forEach((row, r) =>
      [...row].forEach((bit, c) => {
        if (bit !== "1") return;
        for (let dy = 0; dy < s; dy++) for (let dx = 0; dx < s; dx++) cells.add((gy + r * s + dy) * COLS + gx + c * s + dx);
      }),
    );
  if (pre) {
    put(pre, x, y0, 1);
    x += (pre[0]?.length ?? 0) + 1;
  }
  for (const g of glyphs) {
    put(g, x, y0, scale);
    x += ((g[0]?.length ?? 0) + 1) * scale;
  }
  return cells;
}

/** Each dot's brightness: the glyph full, a halftone halo around it, the rest at `base`. */
function shade(cells: Set<number>, base: number): number[] {
  return Array.from({ length: COLS * ROWS }, (_, i) => {
    if (cells.has(i)) return 1;
    const x = i % COLS;
    const y = Math.floor(i / COLS);
    let near = 9;
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && cells.has(ny * COLS + nx)) near = Math.min(near, Math.hypot(dx, dy));
      }
    return near <= 1 ? Math.max(base, 0.34) : near <= 2.3 ? Math.max(base, 0.17) : base;
  });
}

function Matrix({ cells, base, tone, scan }: { cells: Set<number>; base: number; tone: "them" | "us"; scan?: boolean }) {
  const levels = useMemo(() => shade(cells, base), [cells, base]);
  const lit = tone === "them" ? "#f87171" : "#5dfd8c";
  return (
    <div className="relative overflow-hidden">
      <svg viewBox={`0 0 ${COLS * 10} ${ROWS * 10}`} className="block w-full" aria-hidden="true">
        {levels.map((v, i) => {
          const x = i % COLS;
          const y = Math.floor(i / COLS);
          const d = Math.hypot(x - COLS / 2, (y - ROWS / 2) * 1.6);
          const on = v === 1;
          return (
            <circle
              key={i}
              cx={x * 10 + 5}
              cy={y * 10 + 5}
              r={on ? 3.6 : 2.6}
              fill={on || v > base ? lit : "#ffffff"}
              opacity={on ? 1 : v}
              style={{
                transformBox: "fill-box",
                transformOrigin: "center",
                animation: `welcome-dot 520ms cubic-bezier(0.2,0.8,0.2,1) ${Math.round(d * 22 + (on ? 380 : 0))}ms both`,
                filter: on ? `drop-shadow(0 0 4px ${lit})` : undefined,
              }}
            />
          );
        })}
      </svg>
      {scan ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1/5 animate-[welcome-scan_4.5s_cubic-bezier(0.5,0,0.5,1)_1.2s_infinite] bg-[linear-gradient(180deg,transparent,rgba(10,10,11,0.85)_70%,transparent)]"
        />
      ) : null}
    </div>
  );
}

function Panel({ tone, head, big, line, children }: { tone: "them" | "us"; head: string; big: string; line: string; children: React.ReactNode }) {
  return (
    <section className={cn("flex flex-col rounded-[20px] border bg-[#0c0c0e] p-3.5", tone === "them" ? "border-white/[0.06]" : "border-accent/20 shadow-[0_0_40px_-20px_rgba(93,253,140,0.6)]")}>
      <div className={cn("font-mono text-[11px] uppercase tracking-[0.14em]", tone === "them" ? "text-[#fca5a5]" : "text-accent")}>{head}</div>
      <div className="mt-3">{children}</div>
      <div className="mt-3 text-[17px] font-semibold tracking-[-0.01em] text-fg tabular-nums">{big}</div>
      <p className="mt-0.5 text-caption">{line}</p>
    </section>
  );
}

/** C: Higgsfield's Plus plan as 1,200 dots, one per credit, asking how many a clip takes; higgsfree's clip spelled in dots. */
export function DotsVariant({ n }: VariantProps) {
  const question = useMemo(() => glyphCells("?", 3), []);
  const price = useMemo(() => {
    const p = n ? usd(n.clipOpenRouter).replace("$", "") : "";
    return glyphCells(p, 2, p ? "$" : undefined);
  }, [n]);

  return (
    <>
      <DialogTitle>How higgsfree works</DialogTitle>
      <DialogDescription>What does one Seedance 2.5 clip cost? On one side, you can&apos;t tell.</DialogDescription>

      <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
        <Panel
          tone="them"
          head="Higgsfield"
          big={n ? `${n.plan.credits.toLocaleString("en-US")} credits for $${n.plan.monthly}/mo` : "Credits for a monthly fee"}
          line={`${n && n.plan.credits === COLS * ROWS ? "One dot per credit." : "The plan's credits, as dots."} How many a clip takes isn't published.`}
        >
          <Matrix cells={question} base={0.22} tone="them" scan />
        </Panel>
        <Panel
          tone="us"
          head="higgsfree"
          big={n ? `${usd(n.clipOpenRouter)} for one clip` : "One clip, one price"}
          line="Seedance 2.5, 5 s, 720p, at OpenRouter's list price. Nothing on top."
        >
          <Matrix cells={price} base={0.07} tone="us" />
        </Panel>
      </div>

      <div className="mt-3 flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2">
        <span className="text-label text-danger">Dark patterns</span>
        {DARK_PATTERNS.map((d) => (
          <Chip key={d} tone="them" className="self-start">
            {d}
          </Chip>
        ))}
      </div>
    </>
  );
}
