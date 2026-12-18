import type { Metadata } from "next";
import Link from "next/link";
import { DocPage } from "@/components/composites/docs/doc-page";
import { CodeBlock, ReportTable } from "@/components/composites/layout-blocks";

export const metadata: Metadata = { title: "Integration" };

const minimal = `<link rel="stylesheet" href="./glass/liquid-glass.css">
<style>
.glass-button { border: 0; border-radius: 999px; padding: .75rem 1.2rem; font: inherit; }
</style>
<button class="glass-button" id="save" type="button">Save</button>
<script type="module">
  import { mountGlass } from './glass/liquid-glass.mjs';
  const button = document.querySelector('#save');
  const glass = mountGlass(button, { geometry: 'pill', material: 'clear' });
  // On a tested deployment target: glass.update({ backdropVerified: true })
  // When removing the host: glass.destroy()
</script>`;

const tabs = `import { configureGlass, mountGlass } from './glass/liquid-glass.mjs';
import { glassTabs } from './glass/components.mjs';
configureGlass({ backdropVerified: targetVerifiedByPixels }); // one central place
glassTabs(document.querySelector('[role=tablist]'), { color: 'primary', onChange: showPanel });`;

const recipes: [string, React.ReactNode][] = [
  ["Button", <><code>button type=button</code>, pill. Apply <code>disabled</code> and loading to the real action.</>],
  ["Icon button", <><code>button</code> with an accessible name, circle and a square box.</>],
  ["Card", <><code>article</code>, rounded or squircle, with its own heading.</>],
  ["Badge", <><code>span</code>, pill, with status text.</>],
  ["Input", <>A rounded <code>label</code>/wrapper around the native <code>input</code>, with an explicit name.</>],
  ["Searchbox", <><code>form role=search</code> with <code>input type=search</code> and a button, pill wrapper.</>],
  ["Switch", <><code>label</code> with a <code>checkbox role=switch</code>. <code>lip</code> on the visual wrapper; state on the input.</>],
  ["Slider", <><code>label</code> and <code>input type=range</code>. Use a circular host on GlassSurface for the visual thumb. Sync its position with the native value and keep keyboard, focus and touch area. The thumb stays inside the component (the component is as thick as the thumb, the ends align with its edges) and passes the track ends by about a third of its diameter; the fill is linear along the track and reaches its end at the maximum. Libraries with edge alignment may end the indicator at the thumb centre: derive the fill from the value. The gallery shows a 28 CSS px thumb with a 9 px <code>--overhang</code>.</>],
  ["Dropdown", <><code>select</code> inside a rounded wrapper, or <code>button popovertarget</code> and a popover with links.</>],
  ["Popover", <>A popover region opened by a native button. Keep light dismiss and focus order.</>],
  ["Tooltip", <>Rounded wrapper with <code>role=tooltip</code>, shown on focus/hover. Connect the trigger with <code>aria-describedby</code>; Escape closes it.</>],
  ["Modal", <>Native <code>dialog</code> with a title and a close button. Dim the <code>::backdrop</code> or the library’s overlay, without a full-viewport <code>backdrop-filter</code>: that blur under the glass doubles the cost of each animation frame, lands in one jump and leaves the frost refracting an already blurred page (an opaque look).</>],
  ["Navbar", <><code>nav</code> with links and an accessible name.</>],
  ["Sidebar", <><code>aside</code> with an inner <code>nav</code>, responsive width.</>],
  ["Dock", <><code>nav</code> or a list of actions with native buttons.</>],
  ["Toolbar", <>A named group of controls. Use <code>role=toolbar</code> only if you implement the expected keyboard behaviour.</>],
  ["Panel", <><code>section</code> with a title, <code>frost</code> material when the text is denser.</>],
  ["Floating surface", <>A decorative <code>position:fixed</code> host or an action popover. Keep shadow, interaction and semantics separate.</>],
  ["Magnifying lens", <><code>lens</code> material on the geometric host, behind a separate caption.</>],
  ["Custom shape", <><code>{"geometry {type:'path', d, fillRule:'evenodd'}"}</code>. The mask belongs to the decorator; place content where it has contrast and visibility.</>],
  ["Dynamic dimensions", <>A host in a fluid or resizable layout, observed by the primitive.</>],
];

export default function Integration() {
  return (
    <DocPage
      href="/docs/integration/"
      title="Integration"
      lede="Minimal HTML, framework adapters, recipes for every host and the development gallery."
      toc={[
        { id: "minimal-html", label: "Minimal HTML" },
        { id: "apps", label: "Apps and frameworks" },
        { id: "libraries", label: "Component, motion and drag libraries" },
        { id: "recipes", label: "Recipes" },
        { id: "more", label: "Full recipes, colour, motion and scene" },
        { id: "gallery", label: "Gallery" },
      ]}
    >
      <h2 id="minimal-html">Minimal HTML</h2>
      <p>
        Copy <code>liquid-glass.css</code>, <code>liquid-glass.mjs</code>, <code>optics.mjs</code>, <code>geometry.mjs</code>, <code>maps.mjs</code>, <code>resources.mjs</code>, <code>source-position.mjs</code> <b>and <code>webgl.mjs</code></b> from the <code>assets/vanilla</code> directory. <code>webgl.mjs</code> is only downloaded through <code>import()</code> when a surface uses the GPU, but it must sit alongside the others. Optional: <code>motion.mjs</code> for motion, and <code>components.mjs</code> + <code>components.css</code> for the reference behaviours.
      </p>
      <p>
        Serve the files over HTTP (for example, <code>node scripts/serve.mjs</code>). Keep <code>maps.mjs</code> as a Worker entry point in your bundler. Blur mode is available without confirming optical capability. For the full mode, pass the verified capability in one central place after validating pixels on the target.
      </p>
      <CodeBlock code={minimal} copy label="minimal HTML snippet" />

      <h2 id="apps">Apps and frameworks</h2>
      <p>
        In apps, expose a single function that injects the backend configuration into <code>mountGlass</code> and returns the controller. Each consumer chooses only shape and material and supplies content. In React, use a ref plus an effect with cleanup; in Vue, <code>onMounted</code>/<code>onBeforeUnmount</code>; in Svelte, an action or <code>onMount</code> with teardown. Change options with <code>update</code>, and remount only if the host changes.
      </p>
      <p>
        With SSR, import with the bundle and mount on the client once the host is connected. Render the content and its base colour in HTML/CSS before hydration. In Web Components, test how fragments resolve inside the shadow root on the target browser.
      </p>
      <p>
        For a local refraction prototype, reuse the gallery’s preview option, or set <code>backdropVerified</code> in the prototype’s entry point after checking the target Chromium with the runner. Keep the fallback available so both modes can be compared. The minimal snippet above favours safe mounting in unknown browsers.
      </p>
      <p>
        Controls, lists and panels should use the same mount adapter. The engine observes layout, prewarms near the viewport, shares maps and releases references when a surface is far away. When recycling or removing a host, call <code>destroy</code> from the framework’s lifecycle. To move the surface, keep the same host and let the live backdrop follow its position. Use <code>onRender</code> and <code>inspect</code> to measure the gallery, without copying the inspection into every component.
      </p>

      <h2 id="libraries">Component, motion and drag libraries</h2>
      <p>
        When the project already has a component library, adapt the glass to it instead of rebuilding the control. The library keeps state, ARIA, keyboard and focus; the glass only decorates the part that shows it. This website does exactly that on shadcn/ui (Base UI):
      </p>
      <ul>
        <li><b>Switch and Slider</b>: <code>mountGlass</code> on <code>[data-slot=switch-thumb]</code> and <code>[data-slot=slider-thumb]</code>, with <code>elastic: true, dynamic: true</code> because the thumbs are smaller than the nine-slice.</li>
        <li><b>Tabs and ToggleGroup</b>: <code>{"glassTabs(list, { follow: true })"}</code>. The library selects; the glass reads <code>aria-selected</code>/<code>aria-pressed</code>, keeps the Hover Echo, and its indicator can be dragged, choosing an item by clicking it.</li>
        <li><b>Card, Badge, Popover, Tooltip, DropdownMenu, Dialog</b>: <code>mountGlass</code> on the surface, through a callback ref so popups that mount only while open get glass too.</li>
      </ul>
      <p>
        <b>Motion</b>: CSS transitions and animations of the library (the switch thumb, for example) re-align scene backends on their own. Motion, GSAP or any JavaScript animation calls <code>syncScenes()</code> in its frame callback. <code>motion.mjs</code> is the option when the project has none. <b>Drag</b>: with dnd-kit, use-gesture or similar, move the host through the library and call <code>syncScenes()</code> (or <code>group.refresh()</code> in a fusion) on every move; <code>glassDraggable</code> is the option without a library.
      </p>

      <h2 id="recipes">Recipes</h2>
      <p>Each host below gets the same <code>mountGlass</code>. To keep the examples cheap, the gallery HTML gathers the recipes without a bundler. Interaction never belongs to the engine.</p>
      <ReportTable head={["Consumer", "Host and composition"]} rows={recipes} />
      <p>
        The gallery’s lens passes its position through the host’s layout. Do not animate <code>d</code>/<code>radius</code>/<code>width</code> every frame without measuring the cost. To move glass without a shape change, move the whole host and check the coordinate space and the capture region.
      </p>
      <p>
        To simulate the progressive blur of an article panel, compose a single central two-layer backend, with a graduated opacity mask over the blurred result. Keep the content in another layer. Validate the Backdrop Root and contrast, because masks or opacity on ancestors can change the capture.
      </p>

      <h2 id="more">Full recipes, colour, motion and scene</h2>
      <ul>
        <li>
          <code>assets/vanilla/components.html</code>: the 27 components (button, icon button, card, panel, horizontal and vertical sliders, switch, tabs, segmented control, navbar, sidebar, toolbar, menubar, dropdown, popover, tooltip, modal, toast, dock, input, searchbox, badge, lens, draggable, morphing, fusion, custom shape), each with its semantics and keyboard support, mounted in one line. Use it as the composition model. See them live on the <Link href="/components/">Components</Link> page.
        </li>
        <li>
          Colour by token: <code>{"mountGlass(host, { color: 'primary' })"}</code>, see <Link href="/docs/colours/">Colours</Link>.
        </li>
        <li>
          Motion and components: <Link href="/docs/motion-and-components/">Motion and components</Link>.
        </li>
        <li>
          Glass over an image, canvas or video, WebKit included: <code>{"mountGlass(host, { scene: element })"}</code>, see <Link href="/docs/backends/">Backends</Link>.
        </li>
        <li>
          Visual tuning and config export: <Link href="/docs/playground/">Playground</Link>.
        </li>
      </ul>
      <CodeBlock code={tabs} label="glassTabs with a central configuration" />

      <h2 id="gallery">Gallery</h2>
      <p>
        Open <code>assets/vanilla/index.html</code> over HTTP. Compare optical glass and the fallback, and change the background, light, width and gain. The inspector shows the PNG maps, element state, dimensions, material, the cost of the first generation and the cache counters. The optical preview is explicitly a test in the open browser. Contrasting lines make refraction easy to tell apart.
      </p>
    </DocPage>
  );
}
