import type { Metadata } from "next";
import Link from "next/link";
import { DocPage } from "@/components/composites/docs/doc-page";
import { ReportTable } from "@/components/composites/layout-blocks";

export const metadata: Metadata = { title: "Architecture" };

const layers: React.ReactNode[][] = [
  ["Material and optics", "Profiles, limits, slope, Snell, interpolation and encoding", "optics.mjs"],
  ["Geometry", "Shape, fill rule and Euclidean distance on the physical grid", "geometry.mjs"],
  ["Maps", "Rasterize the shape, resolve gradients, combine lens/bezel, generate two PNGs", "maps.mjs"],
  ["Primitive", "Observation, update scheduling, SVG and lifecycle", "liquid-glass.mjs"],
  ["Resources", "Deduplication, priorities, workers, PNGs, decoding, LRU and references", "resources.mjs"],
  ["Presentation", "Tokens, colours, focus, layers, visual selection by mode and preferences", "liquid-glass.css"],
  ["GPU (lazy)", "Shared WebGL2 context, SDF and optical table in the shader, loss/restore", "webgl.mjs (loaded through import() only when used)"],
  ["Motion (optional)", "Shared rAF, exact springs, stretch, press", "motion.mjs"],
  ["Behaviours (optional)", "Button, tabs + Hover Echo, switch, slider, draggable, fusion group, morph", "components.mjs + components.css"],
  ["Consumers", "Layout, semantics, content, states and controls", "Integration, recipes and gallery"],
  ["Tool (outside the runtime)", "Playground/editor, JSON export", "playground/"],
].map(([layer, role, file]) => [layer, role, <code key="f">{file}</code>]);

export default function Architecture() {
  return (
    <DocPage
      href="/docs/architecture/"
      title="Architecture"
      lede="The engine’s layers, its rendering pipelines, and how it manages cost, accessibility and appearance."
      toc={[
        { id: "layers", label: "Layers" },
        { id: "pipelines", label: "Backends and layers" },
        { id: "csp", label: "Workers, CSP and resolution" },
        { id: "cache", label: "Cache and memory" },
        { id: "scheduling", label: "Observation and scheduling" },
        { id: "quality", label: "Quality levels" },
        { id: "appearance", label: "Accessibility and appearance" },
      ]}
    >
      <h2 id="layers">Layers</h2>
      <ReportTable head={["Layer", "Responsibility", "Implementation"]} rows={layers} />
      <p>
        The public API and the material parameters are on <Link href="/docs/api/">API and parameters</Link>.
      </p>

      <h2 id="pipelines">Backends and layers</h2>
      <ul>
        <li>
          <b>Live optical</b>: backdrop capture → blur → saturation → <code>feDisplacementMap</code> → antialiased clip → tint and highlight → DOM content. Use <code>border-radius</code> when it matches the geometry, and a vector <code>clipPath</code> otherwise. The clip is applied to the decorator. Equivalent clips share defs in the same root. Filters share defs when URL, dimensions, scale, blur and saturation match. Update a filter in place only when its single consumer owns it. Maps and primitives use <code>userSpaceOnUse</code>, with inner padding for blur and displacement. Only the compositor’s capture provides the scene’s pixels. If sampling falls outside the capture, reduce the gain or use a controlled scene backend with real margin.
        </li>
        <li>
          <b>Controlled scene</b> (implemented): <code>scene</code> points to the pixel source; SVG Scene for static images/CSS, WebGL2 for live media and continuous geometry. Policy, limits and measurements are in <Link href="/docs/backends/">Backends</Link>. It does not capture arbitrary DOM.
        </li>
        <li>
          <b>Fallback</b>: CSS blur with a denser background when available; a solid surface when blur is unavailable, requested, or under reduced transparency/forced colours. A generation or decode failure returns to the fallback. Selection is centralised. <code>CSS.supports</code> checks the parser. A deployment flag backed by a pixel comparison, or a pinned and tested Chromium environment, authorizes the optical mode. In an open environment without evidence, keep <code>auto</code> in the fallback. The Backdrop Root algorithm restricts the capture region at ancestors with opacity, mask, filter and certain other properties. Test the real tree, including portals, nested glass, transforms and differences between browsers. <a href="https://drafts.csswg.org/filter-effects-2/#BackdropFilterProperty">Filter Effects Level 2</a>
        </li>
      </ul>

      <h2 id="csp">Workers, CSP and resolution</h2>
      <p>
        The Worker loads the <code>maps.mjs</code> module from the same origin. CSP can block <code>worker-src</code>, <code>img-src blob:</code> and <code>data:</code>, or inline styles. The engine uses a cooperative Canvas if the Worker fails, and tries a data URL if blob decoding fails. Test with the real policy, because validation of JavaScript images and SVG filters can vary. CSP, Shadow DOM, documents with <code>base href</code> and external SVG need fragment-resolution tests. If needed, adapt the image origin or the style strategy in one central place. Do not rasterize sites or copy protected media to work around missing background pixels.
      </p>

      <h2 id="cache">Cache and memory</h2>
      <p>
        The geometric field depends on the algorithm version, CSS sizes, effective grid, outline and fill rule. Map keys add profile, relief and effective bezel. Only RG depends on index, thickness and zoom. Only the specular map depends on the light angle. Gain, specular opacity, tint, blur and saturation only change the composition. DPR and quality produce a new key when the grid changes. Tables and raster fields can be reused in the Worker. Joint generation shares gradient and normal per texel. Partial generation skips valid maps. A provably neutral centre can skip samples in rounded rectangles without magnification.
      </p>
      <p>
        The LRU keeps up to 256 resources and an estimated 16 MiB for the reusable set. The estimate adds the PNG and 4 bytes per decoded texel. Active resources stay pinned until they lose all consumers. Only they can push the total temporarily above the limit. The queue defers prewarming under pressure from active resources. The engine revokes Blob URLs when it removes a resource without consumers. Compositor/GPU buffers are outside the estimate. Each Worker limits its raster field cache to 4 MiB. The table cache keeps up to 32 profiles and 8 index/thickness combinations per profile.
      </p>

      <h2 id="scheduling">Observation and scheduling</h2>
      <p>
        <code>ResizeObserver</code> reduces events to a local measurement and waits 48 ms after the last change. One set of shared observers and listeners tracks DPR, preferences, viewport and page visibility. Prewarm up to 192 px from the viewport and give priority to visible surfaces. Beyond that range, or on a hidden page, release filters and active references. Dimension changes use the fallback until an aligned map is ready. Optical changes with the same geometry keep the previous filter until the resources swap. The DOM content stays available.
      </p>
      <p>
        The queue deduplicates requests per resource and limits generation to one or two Workers, depending on the capability observed through platform APIs. Drop requests without consumers and do not install stale responses. A running job may finish and have its result discarded within the concurrency limit. <code>OffscreenCanvas</code> encodes PNG asynchronously and sends a Blob, without Base64 conversion on the normal path. Limit concurrent decodes. Without a Worker, use <code>Canvas.toBlob</code>, a cap of 80 thousand texels and cooperative checkpoints. Unmounting the last surface shuts down workers and observers. The LRU may keep reusable resources.
      </p>

      <h2 id="quality">Quality levels</h2>
      <p>
        In <code>low</code>/<code>standard</code>/<code>high</code>, the base is 2/2.25/3 samples per CSS px, with a budget of 80/160/230 thousand texels. A box whose shorter side is up to 48 px has a minimum target of 2.5×. Also consider 1.35×DPR, eight texels along the bezel and five texels on the smallest positive corner radius. Use the largest target, limited to 3×, 1600 per axis and the total budget. Memory pressure affects prewarming and eviction, while keeping the grid of active maps. Arbitrary details smaller than the grid stay limited by rasterization and need inspection. For moving backgrounds, keep the live backdrop and avoid promoting layers or forcing acceleration without measuring GPU, paint and composition in the real context.{" "}
        <a href="https://html.spec.whatwg.org/multipage/canvas.html#the-offscreencanvas-interface">HTML Canvas and OffscreenCanvas</a> · <a href="https://www.w3.org/TR/intersection-observer/">Intersection Observer</a> · <a href="https://w3c.github.io/FileAPI/#url">File API</a>
      </p>

      <h2 id="appearance">Accessibility and appearance</h2>
      <p>
        CSS tokens centralise tint, solid, text and focus in light and dark. Test light, dark, flat and high-contrast backgrounds. On a solid background the highlight stays visible and refraction may have few perceptible cues. Use denser ink, an independent text background or the solid mode for critical content. Avoid glass over glass in large areas, because the top layer may refract an already composited result.
      </p>
      <p>
        Check a WCAG ratio of 4.5:1 for normal text and 3:1 for large text and applicable interface indicators. Transparency and forced-colour preferences take priority over the visual profile. No animation is required; in apps with animation, reduce motion when asked. Keep keyboard, labels and focus, and test hover, focused, disabled and loading states. <a href="https://www.w3.org/TR/WCAG22/">WCAG 2.2</a>
      </p>
    </DocPage>
  );
}
