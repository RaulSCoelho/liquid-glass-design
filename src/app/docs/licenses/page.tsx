import type { Metadata } from "next";
import { DocPage } from "@/components/composites/docs/doc-page";
import { ReportTable } from "@/components/composites/layout-blocks";

export const metadata: Metadata = { title: "Licenses and origins" };

const references: React.ReactNode[][] = [
  ["Gentpan", "MIT", "The visual result of stretch and the liquid indicator, as a goal", "Code, images (no clear redistribution license), per-frame map regeneration, one rAF per spring, user-agent detection"],
  ["Asimov Academy (includes Glass HQ’s MIT notice on calibrated constants)", "MIT", "The idea of indicator edges on separate springs; fusion as a visual goal", "Code, calibrated constants, CPU SDF with 3 PNGs per frame, morph by CSS scale"],
  ["EVEDensity", "MIT (code); wallpapers without a license", "The scope of a visual editor with JSON export and diagnostics", "Code, shaders, wallpapers, a single global canvas, the 12-shape limit"],
];

export default function Licenses() {
  return (
    <DocPage
      href="/docs/licenses/"
      title="Licenses and origins"
      lede="The skill is MIT-licensed. External references informed results, not code; the package’s assets and dependencies are listed below."
      toc={[
        { id: "references", label: "References used as results" },
        { id: "assets", label: "Package assets" },
        { id: "dependencies", label: "Dependencies" },
      ]}
    >
      <h2 id="references">References used as results, not as code</h2>
      <ReportTable head={["Reference", "Observed license", "What was used", "What was not used"]} rows={references} />
      <p>
        No file, shader, calibrated constant or asset from these references is in the package. The implementations (closed-form springs, elastic nine-slice, union SDF with an analytic gradient, scene backend, WebGL2 with a shared optical table, Hover Echo) were written for this engine and measured here.
      </p>

      <h2 id="assets">Package assets</h2>
      <ul>
        <li>
          <code>scripts/photo.jpg</code>: NASA, Apollo 17, AS17-148-22727 (public domain). <a href="https://science.nasa.gov/resource/the-blue-marble/">NASA, The Blue Marble</a>
        </li>
        <li>
          <code>assets/vanilla/test-scene.svg</code>: an illustration that was already part of the skill’s original package.
        </li>
        <li>
          Test and playground backgrounds: CSS gradients, code-generated canvas and video derived from that canvas (<code>captureStream</code>). No external media.
        </li>
      </ul>
      <p>
        This website’s Lens recipe plate (<code>public/plates/waves.jpg</code>, not part of the package): photo by Martin Martz on Unsplash, used under the <a href="https://unsplash.com/license">Unsplash License</a>.
      </p>

      <h2 id="dependencies">Dependencies</h2>
      <p>
        Runtime: none. Optional measurement tools, outside the package: Playwright (browser tests) and esbuild (only to measure minified weight). The scripts receive them through <code>LG_PLAYWRIGHT</code> / <code>LG_ESBUILD</code> or a local install.
      </p>
    </DocPage>
  );
}
