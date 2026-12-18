import type { Metadata } from "next";
import Link from "next/link";
import { DocPage } from "@/components/composites/docs/doc-page";
import { CodeBlock } from "@/components/composites/layout-blocks";
import { repoUrl } from "@/lib/site";

export const metadata: Metadata = { title: "Playground" };

const skillPlayground = `${repoUrl}/tree/main/skills/liquid-glass-design/playground`;

const exported = `{
  "format": "liquid-glass/config", "version": 1,
  "surface": { "geometry": { "type": "rounded", "radius": 22 }, "material": { "preset": "clear", "thickness": 40 },
               "color": "success", "tint": 0.5, "transmit": 0.5, "elastic": true, "size": { "width": 220, "height": 96 } },
  "components": { "tabs": { "echoStrength": 0.42 }, "group": { "smoothness": 18 }, "motion": { "spring": "smooth" } },
  "scene": { "background": "gradient", "backend": "auto", "verified": true },
  "view": { "theme": "light", "count": 1 },
  "usage": "mountGlass(element, {\\"geometry\\":{\\"type\\":\\"rounded\\",\\"radius\\":22},\\"material\\":{\\"preset\\":\\"clear\\",\\"thickness\\":40},\\"color\\":\\"success\\",\\"tint\\":0.5,\\"transmit\\":0.5,\\"elastic\\":true});"
}`;

export default function Playground() {
  return (
    <DocPage
      href="/docs/playground/"
      title="Playground"
      lede={
        <>
          An optional development tool in <code>playground/</code>. It uses only the public API (<code>mountGlass</code>, the components, <code>glassStats</code>, <code>gpuStats</code>, <code>motionStats</code>); there is no demo engine. Nothing in that directory is imported by the runtime, so the production weight does not change.
        </>
      }
      toc={[
        { id: "open", label: "Open it" },
        { id: "features", label: "What it lets you do" },
        { id: "format", label: "Exported format" },
      ]}
    >
      <h2 id="open">Open it</h2>
      <p>
        This site’s <Link href="/playground/">Playground</Link> page tunes one surface and copies its config. The skill’s full playground, with every control below, lives in the repository: <a href={skillPlayground}>skills/liquid-glass-design/playground</a>. Serve it from the skill folder:
      </p>
      <CodeBlock code="node scripts/serve.mjs 4173   # http://127.0.0.1:4173/playground/index.html" copy label="serve command" />

      <h2 id="features">What it lets you do</h2>
      <ul>
        <li>
          <b>Material</b>: preset, profile, refraction, index, thickness, relief, bezel, magnification, highlight, light, saturation, blur, transparency, dispersion, fresnel, brightness, contrast (“Preset values” restores them).
        </li>
        <li>
          <b>Colour</b>: semantic tokens, custom colour, tint, transmission.
        </li>
        <li>
          <b>Geometry</b>: pill, circle, rounded (radius), ellipse, squircle, custom path; width/height; elastic; live stretch.
        </li>
        <li>
          <b>Components</b>: tabs with Hover Echo (strength), fusion (smoothness), morph (spring).
        </li>
        <li>
          <b>Backgrounds</b>: solid, gradient, photograph, illustration, high contrast, real DOM interface, text, video, canvas, dynamic.
        </li>
        <li>
          <b>Backends and comparisons</b> side by side: backdrop × WebGL2, backdrop × SVG Scene, refraction on × off.
        </li>
        <li>
          <b>Theme</b> light/dark; <b>Verified backdrop</b> (the same <code>configureGlass</code> as an app).
        </li>
        <li>
          <b>Stress</b>: 1–100 surfaces, position animation.
        </li>
        <li>
          <b>Diagnostics</b>: capabilities (backdrop url, blur, color-mix, relative colour, WebGL2, WebGPU, DPR, preferences), frame times (p50/p95/max), generated maps, hits/misses, deduplication, masks, filters, scenes, GPU (draws, uploads, textures, loss), motion; inspection of the main surface (mode, backend, map size, generation time, thread).
        </li>
      </ul>

      <h2 id="format">Exported format</h2>
      <CodeBlock code={exported} copy label="exported config" />
      <ul>
        <li>
          <code>surface</code> (without <code>size</code>) is literally the <code>mountGlass</code> options object; <code>material</code> holds only what differs from the preset.
        </li>
        <li>
          <code>components</code> maps to the options of <code>glassTabs</code>, <code>glassGroup</code> and <code>springs[...]</code>.
        </li>
        <li>
          Import accepts <code>format: &quot;liquid-glass/config&quot;</code> with <code>version: 1</code> and values represented by the editor controls.
        </li>
      </ul>
      <p>
        For the agent: copy <code>surface</code> into the app’s central mount (or into material tokens); never re-implement the optics from the numbers.
      </p>
    </DocPage>
  );
}
