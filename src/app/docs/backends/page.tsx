import type { Metadata } from "next";
import Link from "next/link";
import { DocPage } from "@/components/composites/docs/doc-page";
import { CodeBlock, ReportTable } from "@/components/composites/layout-blocks";

export const metadata: Metadata = { title: "Backends" };

const usage = `mountGlass(host, { scene: imgOrCanvasOrVideo });                  // automatic
mountGlass(host, { scene: video, backend: 'svg' });              // declines the GPU (fallback if the source is live)
mountGlass(host, { scene: img, backend: 'webgl', live: false }); // forces the GPU; no per-frame redraw`;

const backends: React.ReactNode[][] = [
  [<>SVG Backdrop (<code>optical</code>)</>, "the compositor’s live backdrop", <><code>backdropVerified: true</code> and an engine that renders <code>backdrop-filter: url()</code> (Blink)</>, "PNG maps per geometry; shared filter"],
  [<>SVG Scene (<code>scene</code>)</>, <>a copy of a known source (<code>{"<img>"}</code> or an element painted by CSS)</>, <><code>scene</code> given, static geometry</>, "the same maps; one CSS filter on the copy"],
  [<>WebGL2 (<code>webgl</code>)</>, <>texture of the source (<code>{"<img>"}</code>, <code>{"<canvas>"}</code>, <code>{"<video>"}</code>)</>, <>live source (canvas/video), or an image with <code>dynamic</code>/union, or <code>{"backend: 'webgl'"}</code></>, "one shared context; 1 upload per source per frame, 1 draw per surface"],
  [<>Fallback (<code>blur</code>/<code>solid</code>)</>, "blurred / solid backdrop", "all other cases, reduced transparency, forced colours, failure", "CSS only"],
];

export default function Backends() {
  return (
    <DocPage
      href="/docs/backends/"
      title="Backends"
      lede={
        <>
          Selection is automatic and centralised in <code>selectBackend</code>. The consumer describes <b>where the pixels come from</b> (<code>scene</code>) and, optionally, a preference (<code>backend</code>); it never picks an implementation by browser. The DOM is never rasterized.
        </>
      }
      toc={[
        { id: "overview", label: "Overview" },
        { id: "svg-scene", label: "SVG Scene" },
        { id: "webgl2", label: "WebGL2" },
        { id: "webgpu", label: "WebGPU" },
        { id: "policy", label: "Selection policy" },
      ]}
    >
      <h2 id="overview">Overview</h2>
      <ReportTable head={["Backend", "Pixels", "When", "Cost"]} rows={backends} />
      <CodeBlock code={usage} copy label="scene and backend options" />

      <h2 id="svg-scene">SVG Scene</h2>
      <ul>
        <li>
          A square <code>.lg-scene</code> layer (side <code>max(w, h) + 2·pad</code>) paints the source <b>as its own background</b>: <code>{"<img>"}</code> with <code>object-fit</code>/<code>object-position</code> resolved; CSS elements with their background layers repositioned. The background colour becomes a layer limited to the source’s box.
        </li>
        <li>
          Why square and childless: with <code>filterUnits=objectBoundingBox</code>, WebKit scales per axis and computes the box including descendants that overflow. Blink uses the element’s box. See the <Link href="/docs/validation/#evolution">historical parity measurements</Link> for the change to a square with no descendants.
        </li>
        <li>
          Batched alignment on scroll/resize: all reads, then all writes (<code>syncScenes</code>); 0 px drift in the scroll test.
        </li>
        <li>
          Limit: it reproduces the source’s painting, not arbitrary DOM (text, children). For real DOM use the backdrop (Blink) or the fallback. Documented shortcut: borders, <code>background-origin/clip</code> and <code>cover/contain</code> of CSS <code>url()</code> layers are approximated.
        </li>
      </ul>

      <h2 id="webgl2">WebGL2</h2>
      <ul>
        <li>
          The separate <code>webgl.mjs</code> module loads through <code>import()</code> when a surface needs it. See <Link href="/performance/#weight">Download weight</Link> for the historical measurement.
        </li>
        <li>
          One shared WebGL2 context; each surface gets a 2D <code>{"<canvas>"}</code> and copies the result with <code>drawImage</code>.
        </li>
        <li>
          Shader: an analytic box/capsule/circle field and smooth union (up to 32 shapes) per pixel; the optical table (Snell offsets and normals from <code>optics.mjs</code>) is sent as an R32F texture, which guarantees the same curve as SVG. Blur by mipmap LOD (an approximation of the Gaussian). Saturation, contrast/brightness, transmission, glaze and highlight in the same pass.
        </li>
        <li>
          Sources: one texture per element, uploaded at most once per frame; video through <code>requestVideoFrameCallback</code>, canvas through rAF; <code>live: false</code> turns off continuous redraw.
        </li>
        <li>
          Context loss: surfaces drop to scene/fallback immediately and come back by themselves on restore (measured: drop in 30–176 ms, return in 50–283 ms, from 1 to 100 surfaces).
        </li>
        <li>
          Scale: designed for a few surfaces over live media. Frame p95 of 16.7 ms with 10 surfaces, 33 ms with 20, 100 ms with 100 (each surface has its own draw plus copy). Above ~10 live surfaces, prefer the SVG backdrop or a single larger surface.
        </li>
      </ul>

      <h2 id="webgpu">WebGPU</h2>
      <p>
        Not adopted. No benefit was shown for this case: WebGL2 already evaluates the SDF per pixel in one pass, the measured bottleneck is the per-surface copy (not the shader), and WebGPU would not remove that copy without changing the composition model (one canvas per surface). Browser support is still uneven, and it means more code. Reassess if a single-canvas path becomes necessary.
      </p>

      <h2 id="policy">Selection policy (in order)</h2>
      <ol>
        <li>
          No size, outside the viewport + 192 px, hidden page, <code>mode: blur|solid</code>, reduced transparency or forced colours: fallback.
        </li>
        <li>
          With <code>scene</code>: a live source, or an image with continuous geometry, or <code>{"backend: 'webgl'"}</code> goes to WebGL2 (if available, not lost, and the shape has an analytic field). Otherwise a static source goes to SVG Scene. A live source without a GPU goes to the fallback.
        </li>
        <li>
          Without <code>scene</code>: <code>backdropVerified</code> plus parser support gives SVG Backdrop. Otherwise, the fallback.
        </li>
      </ol>
      <p>
        <code>backdropVerified</code> is the app’s declaration that the target renders <code>backdrop-filter: url()</code> <b>validated by pixels</b> (Blink). WebKit accepts the syntax and does not draw it: with the value set to true there, the mode reports <code>optical</code> without refraction. Set it in one central place (<code>{"configureGlass({ backdropVerified })"}</code>).
      </p>
    </DocPage>
  );
}
