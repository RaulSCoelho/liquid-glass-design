import Link from "next/link";
import { buttonVariants } from "@/components/primitives/button";
import { Case } from "@/components/composites/case";
import { Collection } from "@/components/composites/home/collection";
import { ComparePane } from "@/components/composites/home/compare-pane";
import { BackendMode, HeroSpecimen } from "@/components/composites/home/hero-specimen";
import { InstallCommand } from "@/components/composites/install-command";
import { Note, ReportTable, Room } from "@/components/composites/layout-blocks";
import { Wrap } from "@/components/composites/wrap";
import { cn } from "@/lib/utils";

const spec = [
  ["Material", "clear · n 1.50 · thickness 22"],
  ["Profile", "squircle · bezel 18 px"],
  ["Light", "−65° · specular 0.50"],
] as const;

const steps = [
  ["Install the skill", "One command adds it to your agent’s skills folder. Agents that read Agent Skills pick it up."],
  ["Ask for glass", "Describe the surface. The agent follows the skill’s contract, mounts the shared engine and keeps your content outside the filtered layer."],
  ["Verify", "The skill ships its own pixel checks and benchmarks, so the agent proves the refraction instead of assuming it."],
] as const;

// cn, as the Button primitive does: CVA alone keeps the base border-transparent next to border-border.
const quiet = cn(buttonVariants({ variant: "outline", size: "lg", className: "h-10 rounded-[10px] bg-transparent px-4" }));

export default function Home() {
  return (
    <Wrap>
      <HeroSpecimen>
        <div>
          <h1 id="hero-title" className="mb-5 text-[clamp(2.4rem,4.6vw,4rem)] leading-none font-semibold tracking-[-0.03em] text-balance">
            Glass that bends light.
          </h1>
          <p className="mb-7 max-w-[36ch] text-lg leading-normal text-muted-foreground">
            <strong className="font-semibold text-foreground">Liquid Glass Design</strong> is an agent skill that gives your AI coding agent a real refraction engine for the web: pixels are displaced through Snell’s law, not blurred.
          </p>
          <dl aria-label="Specimen details" className="mb-7 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5 border-y py-3.5 text-sm">
            {spec.map(([term, value]) => (
              <div key={term} className="contents">
                <dt className="text-muted-foreground">{term}</dt>
                <dd className="font-mono tabular-nums">{value}</dd>
              </div>
            ))}
            <dt className="text-muted-foreground">Backend</dt>
            <dd className="font-mono" aria-live="polite"><BackendMode /></dd>
          </dl>
          <InstallCommand />
          <div className="mt-3.5 flex flex-wrap gap-2.5">
            <Link className={quiet} href="/playground/">Open the playground</Link>
            <a className={quiet} href="#use">How agents use it</a>
          </div>
        </div>
      </HeroSpecimen>

      <Room id="collection" title="The collection" intro="27 component recipes, each mounted by the same engine. Pick a drawer; every case is live.">
        <Collection />
        <p className="mt-6"><Link href="/components/" className="font-medium">Browse all 27 recipes</Link></p>
      </Room>

      <Room id="compare" title="Not a blur" intro="Glassmorphism frosts what is behind it. Refraction moves it: lines stay sharp and curve at the rim, the way a real lens bends them.">
        <div className="grid grid-cols-2 gap-6 max-nav:grid-cols-1">
          {[
            [false, "Blur fallback", "What most “glass” is. The skill keeps it for browsers and preferences that need it."],
            [true, "Refraction", "Displacement maps traced from Snell’s law over the shape’s distance field."],
          ].map(([refract, title, text]) => (
            <div key={String(title)}>
              <Case plate="target" className="aspect-4/3"><ComparePane refract={refract as boolean} /></Case>
              <h3 className="mt-3.5 mb-1 text-[15px] font-semibold">{title}</h3>
              <p className="text-sm leading-normal text-muted-foreground">{text}</p>
            </div>
          ))}
        </div>
      </Room>

      <Room id="report" title="Condition report" intro="Measured with the benchmark that ships with the skill. Windows, Chrome 159 headless, medians of three rounds.">
        <ReportTable
          head={["Surfaces", "Cold mount", "Remount", "Light change"]}
          numeric={[1, 2, 3]}
          rows={[
            ["1", "99.4 ms", "50.0 ms", "83.2 ms"],
            ["10", "156.5 ms", "50.0 ms", "149.8 ms"],
            ["100", "552.2 ms", "109.3 ms", "438.2 ms"],
          ]}
        />
        <Note>
          Times are rounded to whole frames because the fixture waits for one animation frame. Engine core: 15.6 KiB gzip; the WebGL2 backend (4.2 KiB) loads only when a surface needs it. Firefox, physical Safari and mobile devices are not yet validated. <Link href="/performance/">Full report</Link>
        </Note>
      </Room>

      <Room id="use" title="How agents use it">
        <div className="grid grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-14 max-nav:grid-cols-1 max-nav:gap-8">
          <ol className="m-0 grid list-none gap-5.5 p-0">
            {steps.map(([title, text]) => (
              <li key={title} className="grid gap-1.5">
                <b>{title}</b>
                <span className="leading-normal text-muted-foreground">{text}</span>
              </li>
            ))}
          </ol>
          <pre aria-label="Example prompt" className="m-0 rounded-[14px] border bg-case p-5 font-mono text-sm leading-relaxed whitespace-pre-wrap">
            Use the liquid-glass-design skill to turn the top navigation into a glass tab bar with an active indicator and hover echo. Keep the links native, start in the fallback, and verify refraction with real pixels in Chromium.
          </pre>
        </div>
      </Room>
    </Wrap>
  );
}
