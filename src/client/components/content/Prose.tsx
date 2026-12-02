import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

/*
 * The building blocks of the plain-text pages (`/pay-per-clip`, `/higgsfield-alternative`, the home page's About
 * section). Server Components: every word is in the prerendered HTML, so crawlers that don't run JavaScript read
 * the same page people do. Type follows docs/DESIGN.md: `text-title` for the page title, `text-heading` for
 * sections, `text-lead` for reading text.
 */

/** A centred reading column. */
export function Article({ className, ...props }: ComponentProps<"article">) {
  return <article className={cn("mx-auto w-full max-w-[760px]", className)} {...props} />;
}

export function H1({ className, ...props }: ComponentProps<"h1">) {
  return <h1 className={cn("text-title text-balance", className)} {...props} />;
}

export function H2({ className, ...props }: ComponentProps<"h2">) {
  return <h2 className={cn("mt-12 text-heading text-balance", className)} {...props} />;
}

export function P({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("mt-3 text-lead text-pretty", className)} {...props} />;
}

export function List({ className, ...props }: ComponentProps<"ul">) {
  return <ul className={cn("mt-3 list-disc space-y-2 pl-5 text-lead marker:text-fg-faint", className)} {...props} />;
}

/** Bold lead-in for a list item: "**You make a few clips a month**, and …". */
export function Strong({ className, ...props }: ComponentProps<"strong">) {
  return <strong className={cn("font-medium text-fg", className)} {...props} />;
}

const LINK = "text-fg underline decoration-fg-faint underline-offset-4 transition-colors hover:decoration-fg";

/** An inline link: internal ones through next/link, external ones in a new tab. */
export function TextLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  if (href.startsWith("/")) {
    return (
      <Link href={href} className={cn(LINK, className)}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} target="_blank" rel="noreferrer" className={cn(LINK, className)}>
      {children}
    </a>
  );
}

/** Small print under a table or section: sources and dates. */
export function Note({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("mt-3 text-meta text-pretty", className)} {...props} />;
}
