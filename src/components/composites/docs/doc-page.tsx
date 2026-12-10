import Link from "next/link";
import { Alert, AlertDescription, AlertTitle } from "@/components/primitives/alert";
import { cn } from "@/lib/utils";
import { neighbours, type DocLink } from "./nav";

import { TocColumn, TocDisclosure, type TocItem } from "./toc";

export type { TocItem };

/** Article typography for plain HTML children; CodeBlock and ReportTable keep their own styles. */
const prose = cn(
  "text-base leading-[1.7]",
  "[&_h2]:mt-12 [&_h2]:mb-3 [&_h2]:scroll-mt-24 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:tracking-[-0.02em]",
  "[&_h3]:mt-8 [&_h3]:mb-2 [&_h3]:scroll-mt-24 [&_h3]:text-lg [&_h3]:font-semibold",
  "[&_p]:mb-4 [&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-6 [&_li]:mb-1.5",
  "[&_a]:underline [&_a:hover]:text-ray-deep dark:[&_a:hover]:text-ray",
  "[&_:is(p,li,td,aside)>code]:rounded-md [&_:is(p,li,td,aside)>code]:bg-code [&_:is(p,li,td,aside)>code]:px-1.5 [&_:is(p,li,td,aside)>code]:py-0.5 [&_:is(p,li,td,aside)>code]:font-mono [&_:is(p,li,td,aside)>code]:text-[0.875em]",
  "[&_div:has(>pre)]:mb-5 [&_div:has(>table)]:mb-6",
);

/** One docs article: title, lede, body, previous/next in sidebar order, and "On this page". */
export function DocPage({
  href,
  title,
  lede,
  toc,
  children,
}: {
  href: string;
  title: string;
  lede: React.ReactNode;
  toc: TocItem[];
  children: React.ReactNode;
}) {
  const { previous, next } = neighbours(href);
  return (
    <>
      <article className="max-w-[70ch] min-w-0">
        <h1 className="mt-1 mb-4 text-[clamp(2.2rem,4vw,3rem)] leading-[1.05] font-semibold tracking-[-0.03em] text-balance">{title}</h1>
        <p className="mb-8 text-lg leading-relaxed text-muted-foreground">{lede}</p>
        {toc.length > 1 && <TocDisclosure toc={toc} />}
        <div className={prose}>{children}</div>
        <nav aria-label="Previous and next page" className="mt-14 flex justify-between gap-4 border-t pt-6">
          {previous ? <Pager link={previous} rel="Previous" /> : <span />}
          {next && <Pager link={next} rel="Next" className="text-right" />}
        </nav>
      </article>
      <TocColumn toc={toc} />
    </>
  );
}

function Pager({ link, rel, className }: { link: DocLink; rel: "Previous" | "Next"; className?: string }) {
  return (
    <Link href={link.href} className={cn("grid gap-0.5 no-underline hover:text-ray-deep dark:hover:text-ray", className)}>
      <small className="text-muted-foreground">{rel}</small>
      {link.label}
    </Link>
  );
}

/** A boxed aside with a bold lead-in. */
export function Callout({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Alert className="my-6 rounded-xl bg-case px-4.5 py-4 text-[15px]">
      <AlertTitle className="font-semibold">{title}</AlertTitle>
      <AlertDescription className="text-foreground">{children}</AlertDescription>
    </Alert>
  );
}
