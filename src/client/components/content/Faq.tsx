import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

export interface FaqItem {
  q: string;
  a: ReactNode;
}

/**
 * Questions as native `<details>`: closed by default, open without JavaScript, and fully in the prerendered HTML
 * (answers included), so a crawler reads every answer the page holds.
 */
export function Faq({ items }: { items: FaqItem[] }) {
  return (
    <div className="mt-4 divide-y divide-border border-y border-border">
      {items.map(({ q, a }) => (
        <details key={q} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-3.5 [&::-webkit-details-marker]:hidden">
            <h3 className="text-body font-medium text-fg">{q}</h3>
            <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-fg-subtle transition-transform duration-200 group-open:rotate-180" />
          </summary>
          <div className="pb-4 text-body text-pretty text-fg-muted [&_p+p]:mt-2">{a}</div>
        </details>
      ))}
    </div>
  );
}
