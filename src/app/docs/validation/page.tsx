import type { Metadata } from "next";
import Link from "next/link";
import { DocPage } from "@/components/composites/docs/doc-page";
import { ReportTable } from "@/components/composites/layout-blocks";
import { repoUrl } from "@/lib/site";
import { acceptance, checks, diagnosis, matrix } from "./tables";

export const metadata: Metadata = { title: "Validation" };

export default function Validation() {
  return (
    <DocPage
      href="/docs/validation/"
      title="Validation"
      lede="What was tested, with which commands and results, what was not, and how to diagnose and accept an integration."
      toc={[
        { id: "antialiasing", label: "Antialiasing and performance review" },
        { id: "evolution", label: "Colours, motion, components and backends" },
        { id: "limits", label: "Limits of this validation" },
        { id: "run", label: "Run" },
        { id: "acceptance", label: "Centralisation acceptance" },
        { id: "matrix", label: "Matrix" },
        { id: "diagnosis", label: "Diagnosis" },
      ]}
    >
      <h2 id="antialiasing">Antialiasing and performance review</h2>
      <p>
        The antialiasing and evolution results below were published in the <a href={`${repoUrl}/blob/21880ee52cceeb3eb5e7b8c3a9fe7f145889da76/skills/liquid-glass-design/references/validacao.md`}>original skill validation report</a> on <time dateTime="2026-12-09">December 9, 2026</time>. See <Link href="/performance/">Performance</Link> for the reference benchmarks and their environments.
      </p>
      <ul>
        <li>The Codex validator passed. Seven core tests cover Snell, derivatives, quantization, anisotropic EDT, geometry and parameters, continuity between arc and edge, supersampling and size limits.</li>
        <li>
          Chrome 158.0.8127.108 and Edge 158.0.4370.61, headless on Windows. DPR 1/1.5/2/3 and viewports of 880/920 CSS px. The 24 px thumb generated maps of 60/60/64/72 texels per side. Over 72 evenly spaced samples on a circle 3 px from the edge, the largest alpha jump between neighbours fell from 15.49 in the initial reference to 7.45–7.97 in the revised reference, on a 0–255 scale. The highlight’s total amplitude went from 60.25 to 41.22–41.54, so this metric describes the local variation in the updated profile. The gallery was captured with the card and thumb at the four densities.
        </li>
        <li>
          In both browsers, changing only the gain altered 448 pixels in the sampled bezel and zero in the central region, with zero alpha at the centre of the cavity in the highlight. Tab focus, arrow-key slider, resize, gain without regeneration, blur fallback, reduced transparency, unmounting and Canvas with <code>worker-src</code> blocked by CSP all passed. The batch passed with 24 unique IDs and a cache limited to 24 entries and 4 MiB.
        </li>
        <li>
          In the final runs, the thumb’s analytic map cost about 4–7 ms in a Worker. An arbitrary 240 × 100 CSS px map ranged from 58 to 145 ms in the Worker. These are spot observations, sensitive to concurrency, and outside the 16 ms target for the arbitrary shape. Heavy generation runs off the interface thread. Latency to the first map, perceived as time in the fallback, still depends on the machine, the budget and the queue.
        </li>
        <li>
          The independent agent for the initial version created an HTML button with a counter. It used the primitive’s five files and confirmed Tab focus and activation by Space and mouse, in the blur fallback. The trial was limited to one project at the user’s request. The antialiasing review was covered by the main fixture.
        </li>
        <li>
          Kube’s example implementation was inspected through the SVG published in its HTML. The lens chains two displacements; search, switch, slider and panels share a sequence of blur, map, colour and highlight. The reference packs a single sample difference made of lens and bezel, and draws the highlight in a sibling layer. The author’s source was not reused as code.
        </li>
        <li>
          Not tested here: Safari/Firefox and real devices, app-specific Shadow DOM and CSP, a full WCAG audit, and migrating five engines in a legacy repository. The controlled-scene strategy needs an app with its own visual source and overscan.
        </li>
      </ul>

      <h2 id="evolution">Colours, motion, components and backends</h2>
      <ReportTable head={["Check", "Command", "Recorded result"]} rows={checks} />
      <p>
        A fix found by validation: in WebKit, the scene layer had a child larger than itself, and <code>objectBoundingBox</code> included that overflow (refraction offset; parity 9.45%). The scene now paints the source as its own background (parity 2.46%). The pages test also exposed that a union without a mask painted the whole rectangle; it now clips to the plain union of the boxes.
      </p>

      <h2 id="limits">Limits of this validation</h2>
      <ul>
        <li>
          <b>Firefox</b> passed automated fallback and interaction checks during hardening. Controlled sources and the live DOM backdrop have separate capabilities. Verify the selected mode in the target app.
        </li>
        <li>
          <b>Playwright’s WebKit is not physical Safari</b> (macOS/iOS). There is no <code>canvas.captureStream</code> in WebKit on Windows: the video case is skipped and recorded (<code>video: false</code>).
        </li>
        <li>No real mobile devices, real screen readers or full WCAG audit; keyboard and ARIA were checked by script.</li>
        <li>GPU blur is a mipmap approximation; parity measures the whole with blur 0.</li>
        <li>Chromium’s software compositor (SwiftShader, Playwright’s default without a GPU) cuts and mirrors the bottom/right edge of any <code>backdrop-filter</code>, CSS <code>blur()</code> included, when the element has a <code>scale</code> below 1 on either axis (press, drag stretch). With GPU compositing (<code>--ignore-gpu-blocklist</code>, even llvmpipe) the same case renders correctly. Visual proof of a scaled or dragged surface needs GPU compositing.</li>
      </ul>
      <p>Agent behaviour trial: see the technical report (independent agents with simple requests, no extra guidance).</p>

      <h2 id="run">Run</h2>
      <ul>
        <li>
          Core: <code>node --test scripts/optics.test.mjs scripts/features.test.mjs</code>. Run <code>node scripts/lifecycle-check.mjs</code> with the external Playwright installation for gesture, source and teardown regressions.
        </li>
        <li>
          Local Chromium browser: <code>node scripts/browser-check.mjs &quot;path/to/chrome&quot;</code>. The script starts a loopback server, uses a temporary profile and drives the browser over CDP. It requires Node 22+ and an installed Chromium. Pass a PNG path as a second argument to save the gallery capture at DPR 2. An optional third argument takes an existing directory to save the four densities.
        </li>
        <li>
          Antialiasing: check the card corners and the 24 px thumb at DPR 1, 1.5, 2 and 3. Compare outlines, continuity of the specular ring, refraction detail, and text and focus stability. On solid backgrounds, turn off only the highlight to tell highlight edges from clip edges. On striped backgrounds, confirm that map resolution grows for small controls and that optical gains keep the pattern looking sharp when blur is fixed.
        </li>
        <li>
          Gallery: compare lines, gradient, illustration, solid and dark. Test gain 0 and 1 with the other controls constant, move the azimuth and change the width. Also check keyboard input, focus and navigation in the dialog, dark theme and legibility on extreme backgrounds.
        </li>
        <li>
          In production, run the pixel test in the app’s browser, CSP, DOM context and DPR. With a surface without content, capture A = gain 0 and B = normal gain, keeping tint, blur and specular constant. Require a change in the bezel and an approximately stable centre for a material without zoom. Schedule screenshots after the maps are decoded and after at least two frames. Captures of computed CSS or datasets complement the pixel proof.
        </li>
        <li>
          Initial target on the target device: generation p95 under 16 ms for typical regions, and long tasks under 50 ms on first mount/resize. Measure at least 30 real transitions with and without cache, at DPR 1/2, using 1/20 surfaces, desktop and phone viewports. Watch medians, p95, long tasks, resources after unmounting and memory in DevTools. If it exceeds the target, reduce quality or area; then consider a Worker. The fixture measures local costs and counters, without assuming production p95 or GPU budget.
        </li>
      </ul>

      <h2 id="acceptance">Centralisation acceptance</h2>
      <ReportTable head={["Case", "Required evidence"]} rows={acceptance} />

      <h2 id="matrix">Matrix</h2>
      <ReportTable head={["Source or extension", "Rule / decision", "Implementation", "Proof"]} rows={matrix} />

      <h2 id="diagnosis">Diagnosis</h2>
      <ReportTable head={["Symptom", "Where to check"]} rows={diagnosis} />
      <p>
        Primary sources: <a href="https://kube.io/blog/liquid-glass-css-svg/">Kube, Liquid Glass in the Browser</a>, <a href="https://www.w3.org/TR/filter-effects-1/">W3C Filter Effects 1</a>, <a href="https://drafts.csswg.org/filter-effects-2/">CSSWG Filter Effects 2</a>, <a href="https://html.spec.whatwg.org/multipage/canvas.html#path2d">HTML Canvas Path2D</a>, <a href="https://www.w3.org/TR/css-masking-1/#ClippingPaths">CSS Masking</a>, <a href="https://theoryofcomputing.org/articles/v008a019/">Felzenszwalb and Huttenlocher, Distance Transforms of Sampled Functions</a> and <a href="https://www.w3.org/TR/WCAG22/">WCAG 2.2</a>.
      </p>
    </DocPage>
  );
}
