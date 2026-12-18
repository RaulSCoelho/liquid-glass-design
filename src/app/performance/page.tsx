import type { Metadata } from "next";
import { CodeBlock, Note, PageHead, ReportTable, Room } from "@/components/composites/layout-blocks";
import { Wrap } from "@/components/composites/wrap";
import { repoUrl } from "@/lib/site";

export const metadata: Metadata = { title: "Performance" };

// Every number comes from skills/liquid-glass-design/references/desempenho.md and validacao.md.
const environment = [
  ["Browser", "Chrome 159 headless"],
  ["System", "Windows"],
  ["Rounds", "3 · medians"],
  ["Workload", "1–100 surfaces"],
] as const;

const cost = [
  ["1", "99.4", "50.0", "33.3", "83.2", "66.6", "16.8"],
  ["10", "156.5", "50.0", "33.1", "149.8", "99.8", "16.8"],
  ["20", "211.1", "50.1", "33.1", "183.2", "116.6", "16.8"],
  ["50", "389.6", "68.3", "37.3", "245.7", "199.7", "16.8"],
  ["100", "552.2", "109.3", "42.9", "438.2", "421.7", "33.4"],
];

const weight = [
  [<><code>mountGlass</code> (colours, scene, elastic, union included)</>, "37.5 KiB", "15.6 KiB", "14.2 KiB", "webgl.mjs · 4.2 KiB gzip"],
  [<><code>motion.mjs</code> only</>, "3.6 KiB", "1.7 KiB", "1.6 KiB", "—"],
  ["Tabs", "42.6 KiB", "17.7 KiB", "16.0 KiB", "webgl.mjs"],
  ["All components", "50.7 KiB", "20.4 KiB", "18.4 KiB", "webgl.mjs"],
];

const gpu = [
  ["1", "16.8 ms", "32 ms", "50 ms"],
  ["10", "16.7 ms", "30 ms", "67 ms"],
  ["20", "33.3 ms", "59 ms", "66 ms"],
  ["100", "99.9 ms", "176 ms", "283 ms"],
];

const checks = [
  ["Colour, elastic, fusion, scene, tabs, switch, slider, morph", "pass", "pass"],
  ["SVG and GPU parity, context loss and restore", "2.18% diff", "2.46% diff"],
  ["Recipes, keyboard, playground export and import", "pass", "pass"],
  ["Live-backdrop refraction (SVG Backdrop)", "pass", "not rendered"],
];

const gaps = [
  ["Firefox performance data", "The reference performance tables have no Firefox measurements. Later automated checks exercised the fallback and keyboard interaction."],
  ["Physical Safari, iOS and Android devices", "Playwright WebKit on Windows is not Safari on macOS or iOS."],
  ["Presented FPS and long sessions", "The fixture measures callback cadence and local costs, not dropped frames or hours of use."],
  ["Screen readers and a full WCAG audit", "Keyboard and ARIA were checked by script only."],
] as const;

const reproduce = `node scripts/benchmark.mjs "C:/Program Files/Google/Chrome/Application/chrome.exe" results.json 3 captures
node scripts/browser-check.mjs "C:/Program Files/Google/Chrome/Application/chrome.exe"
node --test scripts/optics.test.mjs scripts/features.test.mjs
node scripts/bundle-size.mjs`;

export default function PerformancePage() {
  return (
    <Wrap>
      <PageHead title="Measured, not promised.">
        <p>These historical skill benchmarks were published on <time dateTime="2026-12-09">December 9, 2026</time>. The <a className="underline" href={`${repoUrl}/blob/21880ee52cceeb3eb5e7b8c3a9fe7f145889da76/skills/liquid-glass-design/references/desempenho.md`}>original report</a> records the workload and test environment.</p>
      </PageHead>
      <dl aria-label="Test environment" className="mb-16 grid grid-cols-4 overflow-hidden rounded-2xl border bg-case max-nav:grid-cols-2">
        {environment.map(([term, value]) => (
          <div key={term} className="border-r p-4.5 last:border-r-0 max-nav:nth-2:border-r-0 max-nav:nth-[-n+2]:border-b">
            <dt className="mb-1.5 text-[13px] text-muted-foreground">{term}</dt>
            <dd className="font-mono text-sm">{value}</dd>
          </div>
        ))}
      </dl>

      <Room id="cost" title="Cost by number of surfaces" intro="Time until the optical batch is ready, in milliseconds. The fixture waits one animation frame, so values snap to frames (16.7, 33.3, 50…).">
        <ReportTable head={["Surfaces", "Cold mount", "Remount", "Gain change", "Light change", "Thickness change", "p95 moving all"]} numeric={[1, 2, 3, 4, 5, 6]} rows={cost} />
        <Note>Changing only the light regenerates the specular map and keeps the displacement map. Gain, colour, tint and theme changes generate zero maps at every scale.</Note>
      </Room>

      <Room id="weight" title="Download weight" intro="esbuild minified, gzip -9 and brotli 11. Features you do not use create no DOM, filters, observers or maps, but the core code is still downloaded.">
        <ReportTable head={["What you import", "min", "gzip", "brotli", "On demand"]} numeric={[1, 2, 3]} rows={weight} />
      </Room>

      <Room id="gpu" title="GPU scene backend" intro="For glass over canvas or video, one WebGL2 context is shared and each surface costs one draw per frame. It is designed for a few live surfaces.">
        <ReportTable head={["Live surfaces", "Frame p95", "Context loss: fallback", "Restore"]} numeric={[1, 2, 3]} rows={gpu} />
        <Note>Above about ten live surfaces, prefer the SVG backdrop or one larger surface.</Note>
      </Room>

      <Room id="validation" title="What was validated, and what was not">
        <div className="grid grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-12 max-nav:grid-cols-1">
          <div>
            <h3 className="mb-4 font-semibold">Checked by script</h3>
            <ReportTable head={["Check", "Chromium", "Playwright WebKit"]} rows={checks} />
            <Note>The historical Node run passed all 14 unit tests, including springs, the union gradient, the elastic plan and colours.</Note>
          </div>
          <div>
            <h3 className="mb-4 font-semibold">Not covered yet</h3>
            <ul className="m-0 grid list-none gap-3 p-0">
              {gaps.map(([title, text]) => (
                <li key={title} className="grid gap-1 rounded-xl border bg-case p-4 text-sm leading-normal">
                  <b className="font-semibold">{title}</b>
                  <span className="text-muted-foreground">{text}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Room>

      <Room id="reproduce" title="Reproduce" intro="From the skill’s folder. The runtime has no dependencies; the WebKit checks need Playwright and the weight measurement needs esbuild.">
        <CodeBlock code={reproduce} copy label="reproduce commands" />
      </Room>
    </Wrap>
  );
}
