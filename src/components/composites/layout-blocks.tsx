import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/primitives/table";
import { cn } from "@/lib/utils";
import { CopyButton } from "./copy-button";

/** A page section ("room"): ruled top, generous padding, a heading and an optional intro. */
export function Room({
  id,
  title,
  intro,
  className,
  children,
}: {
  id: string;
  title: React.ReactNode;
  intro?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn("border-t py-20 max-nav:py-14", className)}>
      <h2 id={`${id}-title`} className="mb-3 text-[clamp(1.75rem,2.8vw,2.5rem)] leading-[1.1] font-semibold tracking-[-0.025em]">
        {title}
      </h2>
      {intro && <p className="mb-9 max-w-[62ch] leading-relaxed text-muted-foreground">{intro}</p>}
      {children}
    </section>
  );
}

/** Page title with a lead paragraph (and optional extra content) on the right. */
export function PageHead({ title, children }: { title: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,7fr)_minmax(0,5fr)] items-end gap-12 pt-6 pb-12 max-nav:grid-cols-1 max-nav:gap-4 max-nav:pb-8">
      <h1 className="text-[clamp(2.4rem,4.6vw,4rem)] leading-none font-semibold tracking-[-0.03em] text-balance">{title}</h1>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 text-[1.0625rem] leading-relaxed text-muted-foreground">{children}</div>
    </div>
  );
}

/** A code block in the site's mono style, with an optional copy button. */
export function CodeBlock({ code, copy = false, label, className }: { code: string; copy?: boolean; label?: string; className?: string }) {
  return (
    <div className={cn("relative", className)}>
      <pre aria-label={label} className={cn("lg-scroll-fade-x rounded-xl bg-code px-4.5 py-4 font-mono text-[13px] leading-relaxed", copy && "pt-13")}>
        <code>{code}</code>
      </pre>
      {copy && <CopyButton text={code} variant="outline" size="sm" className="absolute top-2.5 right-2.5 bg-case" aria-label={label ? `Copy ${label}` : "Copy code"} />}
    </div>
  );
}

/** Measurement table: mono, right-aligned numbers; scrolls sideways on narrow screens. */
export function ReportTable({ head, rows, numeric = [] }: { head: string[]; rows: React.ReactNode[][]; numeric?: number[] }) {
  // Prose cells wrap; numeric cells stay on one line, right-aligned.
  const cell = (i: number) => cn("py-3 pr-4 pl-0 align-top whitespace-normal", numeric.includes(i) && "text-right font-mono whitespace-nowrap tabular-nums");
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          {head.map((h, i) => <TableHead key={h} scope="col" className={cn(cell(i), "h-auto text-muted-foreground")}>{h}</TableHead>)}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row, r) => (
          <TableRow key={r} className="hover:bg-transparent">
            {row.map((value, i) => <TableCell key={i} className={cell(i)}>{value}</TableCell>)}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function Note({ className, ...props }: React.ComponentProps<"p">) {
  return <p className={cn("mt-4 max-w-[58ch] text-[13px] leading-normal text-muted-foreground", className)} {...props} />;
}
