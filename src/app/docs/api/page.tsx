import type { Metadata } from "next";
import Link from "next/link";
import { DocPage } from "@/components/composites/docs/doc-page";
import { CodeBlock, ReportTable } from "@/components/composites/layout-blocks";

export const metadata: Metadata = { title: "API and parameters" };

const types = `type MaterialName = 'clear' | 'frost' | 'lip' | 'lens';
type Profile = 'circle' | 'squircle' | 'concave' | 'lip';
type Geometry = 'rect' | 'circle' | 'ellipse' | 'pill' | 'squircle' | 'rounded'
  | { type: 'rounded'; radius?: number | [number,number,number,number] }
  | { type: 'path'; d: string; fillRule?: 'nonzero' | 'evenodd' }
  | { type: 'union'; smoothness?: number; shapes: { x: number; y: number; width: number; height: number; radius?: number }[] };
type Options = {
  material?: MaterialName | {
    preset?: MaterialName; profile?: Profile;
    index?: number; relief?: number; thickness?: number; bezel?: number;
    refraction?: number; zoom?: number; specular?: number; lightAngle?: number;
    saturation?: number; blur?: number; tintOpacity?: number;
    dispersion?: number; fresnel?: number; brightness?: number; contrast?: number; // optional, neutral by default
  };
  geometry?: Geometry;
  color?: string; tint?: number; transmit?: number; ink?: 'auto' | string;      // see Colours
  elastic?: boolean;            // exact nine-slice: size changes without generating maps
  dynamic?: boolean;            // continuous geometry: streaming with a draft and convergence
  scene?: Element | { source: Element };  // known pixel source (img, canvas, video, CSS)
  backend?: 'svg' | 'webgl';    // preference; selection stays central (see Backends)
  live?: boolean;               // GPU: per-frame redraw of the source (default true)
  progressive?: { direction?: string; blur?: number; start?: number; end?: number };
  quality?: 'low' | 'standard' | 'high';
  mode?: 'auto' | 'blur' | 'solid';
  backdropVerified?: boolean;
  onRender?: () => void;
};`;

const params: React.ReactNode[][] = [
  ["profile", "squircle", "Four profiles. Describes the cross-section, independent of the shape."],
  ["index", "1.5", "1–2.5, unitless."],
  ["relief", "10", "0–48 CSS px, relief height."],
  ["thickness", "22", "0–64 CSS px, effective vertical path."],
  ["bezel", "18", "1–96 CSS px, and limited by the box."],
  ["refraction", "1", "0–2, gain of the whole field."],
  ["zoom", "1", "0.5–1.5: above 1 magnifies the scene, below 1 shows a wider field (a glass ball)."],
  ["specular", "0.5", "0–1, highlight opacity."],
  ["lightAngle", "−65°", "Normalized modulo 360, clockwise from +x."],
  ["saturation", "1.22", "0–3, multiplies the backdrop’s saturation."],
  ["blur", "0.7", "0–24 CSS px, SVG standard deviation."],
  ["tintOpacity", "0.14", "0–1, composition over the optics."],
  ["dispersion", "0", <>0–1. Splits R/G/B with gains <code>1 ± 0.25·dispersion</code> (three warps plus a screen recomposition). Costs only when &gt; 0; generates no maps.</>],
  ["fresnel", "0", <>0–1. Strengthens the highlight at the edge, <code>0.9·(1−u)²</code>; part of the specular map key.</>],
  ["brightness", "1", "0.5–1.5. Linear transfer after saturation; generates no maps."],
  ["contrast", "1", "0.5–1.5. Same, around 0.5."],
].map(([field, value, use]) => [<code key="f">{field}</code>, value, use]);

export default function Api() {
  return (
    <DocPage
      href="/docs/api/"
      title="API and parameters"
      lede={
        <>
          The public contract: <code>mountGlass</code> options, the controller it returns, the other exports and the material parameters with their defaults and limits.
        </>
      }
      toc={[
        { id: "options", label: "Options" },
        { id: "exports", label: "Controller and exports" },
        { id: "parameters", label: "Material parameters" },
        { id: "values", label: "Values and validation" },
      ]}
    >
      <h2 id="options">Options</h2>
      <CodeBlock code={types} copy label="mountGlass types" />

      <h2 id="exports">Controller and exports</h2>
      <p>
        Also exported: <code>configureGlass(defaults)</code> for application-wide defaults (for example <code>backdropVerified</code>), <code>syncScenes()</code> to realign scenes after moving sources by script, <code>resolveGlassColor(color)</code>, <code>glassStats()</code>, <code>gpuStats()</code> and <code>materials</code>.
      </p>
      <p>
        <code>mountGlass(host, options)</code> returns <code>update(partial)</code>, <code>inspect()</code> and <code>destroy()</code>. <code>inspect()</code> includes <code>backend</code>, <code>color</code> (with rgb) and <code>elastic</code> (the nine-slice plan) besides the earlier fields. <code>update</code> replaces top-level keys, including the whole <code>material</code> object when given. <code>inspect</code> returns diagnostic snapshots, including map URIs whose validity the engine manages. <code>onRender</code> is optional, for gallery inspection. <code>glassStats()</code> describes the cache, the queue and the shared resources.
      </p>
      <p>
        Mount one controller per connected host and unmount it before discarding the host. Drive sizes through CSS layout. Use a transparent host with no border on the optical path, and keep the decorative element as a sibling of the content. If the host needs its own border, transform or mask, prefer a wrapper and validate again with pixels. Radius uses CSS px in TL/TR/BR/BL order. For the no-JS fallback, define a base style in the app. The implementation uses modern browser APIs, and the opaque level stays suitable for SSR.
      </p>

      <h2 id="parameters">Material parameters</h2>
      <ReportTable head={["Field", "clear default", "Limits / use"]} rows={params} numeric={[1]} />
      <p>
        With every optional term neutral, the generated filter is identical to the previous version’s (validated by pixels: 23/24 captures identical, and the remaining one equal to a run of the baseline itself; see <Link href="/performance/">Performance</Link>). Magnification is <code>zoom</code>. Progressive blur is the <code>progressive</code> option (one backdrop-filter layer with a graduated mask, no maps).
      </p>

      <h2 id="values">Values and validation</h2>
      <p>
        The source of truth for the values is <code>optics.mjs</code>. Non-finite numbers fall back to the profile, finite values out of range are clamped, and unknown profiles fall back to the default. Invalid geometry degrades visually and shows up in diagnostics when detected; the reference leaves syntactic validation and framing of imported paths to the consumer. A path the browser accepts can be partly truncated or disappear when undersampled. Validate the SVG in the application’s pipeline when you receive external files.
      </p>
      <p>
        For pipelines, caching, CSP, themes and compatibility, see <Link href="/docs/architecture/">Architecture</Link>.
      </p>
    </DocPage>
  );
}
