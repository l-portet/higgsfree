import type { ClipCell, ClipTable } from "@/lib/clip-prices";
import { cn } from "@/lib/cn";
import { formatUsd } from "@/lib/format";
import { PROVIDER_NAME } from "@/lib/providers";

function lowest(table: ClipTable, i: number): number | undefined {
  const prices = table.rows.map((r) => r.cells[i]).filter((c): c is number => typeof c === "number");
  return prices.length > 1 ? Math.min(...prices) : undefined;
}

function cellText(cell: ClipCell): string {
  if (cell === null) return "—";
  if (cell === "unpriced") return "No price";
  return formatUsd(cell);
}

/**
 * One model family's per-clip prices: a row per provider, a column per clip. The lowest price in each column is
 * set in the foreground colour (and said so to screen readers); "—" means the provider doesn't offer that clip.
 *
 * The scrolling box is `relative` so it also contains the `sr-only` "(lowest)" labels, which are absolutely positioned:
 * without it they escape the scroller and make the whole page as wide as the table on a phone.
 */
export function PriceTable({ table }: { table: ClipTable }) {
  const lows = table.columns.map((_, i) => lowest(table, i));
  return (
    <figure className="mt-6">
      <figcaption className="mb-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="text-heading">{table.title}</span>
        <span className="text-meta">{table.caption}</span>
      </figcaption>
      <div className={cn("relative overflow-x-auto rounded-card border border-border bg-panel", table.columns.length === 1 && "max-w-[420px]")}>
        <table className={cn("w-full border-collapse text-left", table.columns.length > 2 && "min-w-[600px]")}>
          <thead>
            <tr className="border-b border-border">
              <th scope="col" className="px-4 py-3 text-label">
                Provider
              </th>
              {table.columns.map((c) => (
                <th key={c.key} scope="col" className="px-4 py-3 text-right text-label">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row) => (
              <tr key={row.provider} className="border-b border-border last:border-b-0">
                <th scope="row" className="px-4 py-2.5 text-body font-medium whitespace-nowrap text-fg">
                  {PROVIDER_NAME[row.provider]}
                </th>
                {row.cells.map((cell, i) => {
                  const isLow = typeof cell === "number" && lows[i] !== undefined && cell - (lows[i] ?? 0) < 0.005;
                  return (
                    <td key={table.columns[i]?.key ?? i} className={cn("px-4 py-2.5 text-right text-body tabular-nums", isLow ? "font-medium text-fg" : "text-fg-muted")}>
                      {cellText(cell)}
                      {isLow ? <span className="sr-only"> (lowest)</span> : null}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
