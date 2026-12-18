import type { Metadata } from "next";
import Link from "next/link";
import { DocPage } from "@/components/composites/docs/doc-page";
import { CodeBlock, ReportTable } from "@/components/composites/layout-blocks";

export const metadata: Metadata = { title: "Motion and components" };

const fusion = `mountGlass(host, {
  geometry: {
    type: 'union',
    smoothness: 16,
    shapes: [
      { x: 8, y: 8, width: 64, height: 48, radius: 24 },
      { x: 64, y: 8, width: 64, height: 48, radius: 24 },
    ],
  },
  dynamic: true,
});
// or, with independent DOM members:
const group = glassGroup(container, { members: ':scope > button', smoothness: 18 });`;

const components: React.ReactNode[][] = [
  [<code key="f">glassButton(host)</code>, <>native <code>button</code></>, <>press/stretch; respects <code>disabled</code>/<code>aria-disabled</code></>],
  [<code key="f">{"glassTabs(list, { items, onChange, echo, echoStrength, follow, draggable })"}</code>, <><code>role=tablist</code>/<code>tab</code>, <code>radiogroup</code>/<code>radio</code>, buttons with <code>aria-pressed</code> or <code>nav</code> with links (<code>aria-current</code>)</>, "Active Indicator + Hover Echo; arrow-key navigation (RTL), Home/End; draggable indicator (release picks the nearest item). follow: true when a component library owns selection, keys and ARIA"],
  [<code key="f">glassSwitch(input)</code>, <code key="h">{"label > input[type=checkbox][role=switch]"}</code>, "state on the native input; elastic glass thumb"],
  [<code key="f">glassSlider(input)</code>, <>wrapper {">"} <code>input[type=range]</code>; <code>aria-orientation=vertical</code></>, <>a circular <code>clear</code> thumb without blur, larger than the track and kept inside the control (it passes the track ends by 9px, about a third of itself; the fill is linear and reaches the end of the track at the maximum), follows the value; a thin, shallow bezel keeps the track sharp in the centre and bent at the rim; native keyboard and focus</>],
  [<code key="f">{"glassDraggable(host, { bounds, onMove })"}</code>, "any focusable host", <>inertia <code>exp(-4.5·dt)</code>, elastic at the edges, spring back, arrow keys move it</>],
  [<code key="f">{"glassGroup(container, { members, smoothness })"}</code>, "independent members (buttons, links)", "one smooth-union surface under the members"],
  [<code key="f">glassMorph(host)</code>, "any host", "spring on x, y, width, height and radius; coherent outline and optics"],
];

export default function MotionAndComponents() {
  return (
    <DocPage
      href="/docs/motion-and-components/"
      title="Motion and components"
      lede={
        <>
          Everything here is <b>composition</b> over <code>mountGlass</code>. No component has optics of its own: material, colour, geometry and backend go through the primitive. <code>motion.mjs</code> and <code>components.mjs</code> are optional; if you do not import them, you do not pay for them (see <Link href="/performance/">Performance</Link>).
        </>
      }
      toc={[
        { id: "motion", label: "Motion engine" },
        { id: "components", label: "Reference components" },
        { id: "tabs", label: "Tabs and segmented control" },
        { id: "elastic", label: "Elastic (exact nine-slice)" },
        { id: "morphing", label: "Morphing" },
        { id: "fusion", label: "Fusion (union SDF)" },
        { id: "rules", label: "Rules for new components" },
      ]}
    >
      <h2 id="motion">Motion engine (motion.mjs)</h2>
      <p>See <Link href="/performance/#weight">Download weight</Link> for the historical measurement of this module.</p>
      <ul>
        <li>
          <b>One shared rAF</b> (<code>tick</code>) for every animation; it stops by itself when nothing moves (<code>motionStats().running === false</code>).
        </li>
        <li>
          <b>Closed-form damped spring</b> (<code>springStep</code>): under-, critically and over-damped, exact for any <code>dt</code>. Independent of frame rate (30/60/120/144 Hz reach the same state; unit test). <code>dt</code> is capped at 64 ms after hidden tabs.
        </li>
        <li>
          <code>{"animate(initial, { spring, precision, onFrame, onRest })"}</code> returns <code>{"{ to(next, { velocity, immediate }), jump, setSpring, stop, values, velocities }"}</code>. Presets: <code>springs.snappy | smooth | bouncy | gentle</code>.
        </li>
        <li>
          <code>stretch(vx, vy)</code>: velocity-driven lengthening along the motion with <code>tanh</code> saturation (18% at most). No axis drops below 1: Chromium cuts and mirrors the backdrop of any <code>backdrop-filter</code> scaled below 1, so optical surfaces never shrink through a transform.
        </li>
        <li>
          <code>pressable(el)</code>: press, release and pointer following through the individual <code>scale</code>/<code>translate</code> properties, without touching the author’s <code>transform</code>.
        </li>
        <li>
          <b>Reduced motion</b>: <code>reducedMotion()</code>; components jump to the final state.
        </li>
      </ul>

      <h2 id="components">Reference components (components.mjs)</h2>
      <ReportTable head={["Function", "Host and semantics", "Behaviour"]} rows={components} />
      <p>
        The layout for these behaviours lives in <code>components.css</code> (optional). Every recipe for the 27 requested components is in <code>assets/vanilla/components.html</code>, each in a single mount line. See them live on the <Link href="/components/">Components</Link> page.
      </p>

      <h2 id="tabs">Tabs and segmented control: two visual states</h2>
      <ul>
        <li>
          <b>Active Indicator</b>: refractive glass (an elastic pill) that moves only when the selection actually changes. Its edges run on separate springs: the leading edge uses <code>snappy</code>, the trailing one <code>stiffness 240 / damping 26</code>, which stretches the indicator in proportion to the distance.
        </li>
        <li>
          <b>Hover Echo</b>: a light, <b>non-refractive</b> projection (a composited translucent layer) that starts at the indicator, follows the pointer and returns. It never changes the value, <code>aria-selected</code>, focus or content. It only starts from <code>pointerenter</code> with a mouse or pen; touch does not simulate hover (<code>{"pointerType === 'touch'"}</code> is ignored), and the keyboard moves the selection, not the echo.
        </li>
        <li>Layout is measured only on mount, resize and selection; hover does not read layout.</li>
        <li>
          <code>state()</code> returns <code>{"{ selected, hovered, echoOpacity, indicator }"}</code> for tests.
        </li>
      </ul>

      <h2 id="elastic">Elastic (exact nine-slice)</h2>
      <p>
        <code>elastic: true</code> on rounded rectangles and capsules: beyond <code>max(radius, bezel) + 2</code> px the optics are invariant along the straight edges. A canonical <code>2·cap + 4</code> map is assembled in the filter (corners through <code>feOffset</code>, edges and centre through <code>feTile</code> of a 4 px strip). <b>Any width or height above the minimum uses the same map</b>: resizing, stretching or animating the size generates no maps. The highlight uses <code>border-image … fill</code> with the same slices. Shapes without an exact solution (path, ellipse, zoom ≠ 1) decline the plan and take the normal path.
      </p>

      <h2 id="morphing">Morphing</h2>
      <p>
        <code>{"glassMorph(host).to({ x, y, width, height, radius })"}</code>. Size changes through the nine-slice (zero maps). Radius changes in 0.25 px steps by streaming a small canonical map (<code>dynamic: true</code>): at most one request in flight, the latest wins, the active map stays displayed, a map that lands for an earlier radius is shown instead of discarded, a low-resolution draft is shown while it changes, and it converges 140 ms later. The displayed outline always matches the displayed optics.
      </p>

      <h2 id="fusion">Fusion (union SDF)</h2>
      <CodeBlock code={fusion} label="fusion with a union geometry or a glass group" />
      <ul>
        <li>
          Distance: a polynomial smooth maximum of the rounded-box distances (positive inside); analytic gradient <code>(1−h/2)∇a + (h/2)∇b</code>. Up to 32 shapes.
        </li>
        <li>
          The outline has no closed form: the clip comes from an antialiased coverage mask generated from the same field (<code>mask-image</code>), so refraction, highlight and clip share one outline.
        </li>
        <li>
          Without the mask (outside the viewport, reduced transparency, forced colours) the decorator clips to the plain union of the boxes (<code>clip-path: path()</code>), never the whole rectangle.
        </li>
        <li>Members keep their own DOM, events, focus and semantics; only the presentation is shared.</li>
        <li>
          <code>group.refresh()</code> schedules for the next frame; <code>refreshNow()</code> reads immediately. The geometry is quantized to 0.25 px and compared by signature before any work.
        </li>
        <li>
          Over images or canvas with a scene, continuous union and morph go to the GPU backend, which evaluates the SDF per pixel and generates no maps (see <Link href="/docs/backends/">Backends</Link>).
        </li>
      </ul>

      <h2 id="rules">Rules for new components</h2>
      <ol>
        <li>
          Native semantics first; the glass is a decorator (<code>aria-hidden</code>).
        </li>
        <li>State lives on the native element; the visual reads the state, never the other way round.</li>
        <li>
          Animation through <code>motion.mjs</code> (one rAF), never one rAF per component.
        </li>
        <li>
          Size change: <code>elastic</code>; continuous shape change: <code>dynamic</code> or a group; colour change: <code>color</code>.
        </li>
        <li>Test keyboard, visible focus, touch without hover, RTL, reduced motion and reduced transparency.</li>
      </ol>
    </DocPage>
  );
}
