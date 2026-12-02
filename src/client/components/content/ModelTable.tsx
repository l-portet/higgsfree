import type { ExampleClip, Price } from "@/lib/model-guides";
import { cn } from "@/lib/cn";

/** "$0.63"; image prices keep up to three decimals ("$0.134", "$0.003"). "Not listed" when the provider publishes none. */
export function priceText(p: Price | undefined, opts: { fine?: boolean } = {}): string {
  if (p === undefined) return "—";
  if (p === "unpriced") return "Not listed";
  const digits = opts.fine ? 3 : 2;
  return `$${p.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: digits })}`;
}

/** "5 s, 720p, with sound". */
export function clipText(c: ExampleClip): string {
  return [`${c.duration} s`, c.resolution, c.audio ? "with sound" : "no sound"].filter(Boolean).join(", ");
}

/** "a 5-second 720p Kling 3.0 Standard clip with sound", for a sentence. */
export function clipPhrase(c: ExampleClip, name?: string): string {
  return ["a", `${c.duration}-second`, c.resolution, name, "clip", c.audio ? "with sound" : "without sound"].filter(Boolean).join(" ");
}

export interface ModelTableRow {
  key: string;
  cells: string[];
}

/**
 * A plain table of models: the first column names the model, the last one is a price (right-aligned). Server
 * Component, styled like `PriceTable`.
 */
export function ModelTable({ head, rows, className }: { head: string[]; rows: ModelTableRow[]; className?: string }) {
  const last = head.length - 1;
  return (
    <div className={cn("mt-4 overflow-x-auto rounded-card border border-border bg-panel", className)}>
      <table className="w-full min-w-[480px] border-collapse text-left">
        <thead>
          <tr className="border-b border-border">
            {head.map((h, i) => (
              <th key={h} scope="col" className={cn("px-4 py-3 text-label", i === last && "text-right")}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b border-border last:border-b-0">
              {r.cells.map((c, i) =>
                i === 0 ? (
                  <th key={i} scope="row" className="px-4 py-2.5 text-body font-medium text-fg">
                    {c}
                  </th>
                ) : (
                  <td key={i} className={cn("px-4 py-2.5 text-body text-fg-muted", i === last && "text-right tabular-nums whitespace-nowrap")}>
                    {c}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
