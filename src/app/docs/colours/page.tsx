import type { Metadata } from "next";
import Link from "next/link";
import { DocPage } from "@/components/composites/docs/doc-page";
import { CodeBlock, ReportTable } from "@/components/composites/layout-blocks";

export const metadata: Metadata = { title: "Colours" };

const api = `mountGlass(host, {
  color: 'primary',   // semantic token, '--my-var', or any CSS colour ('#0a84ff', 'oklch(...)')
  tint: 0.5,          // 0–1, density of the glaze over the optics (default 0.5)
  transmit: 0.5,      // 0–1, how much the refracted light is filtered by the colour (default 0.5; 0 turns it off)
  ink: 'auto'         // black/white text from the colour's OKLCH lightness; any other value: the app decides
});
glass.update({ color: 'danger' });   // changes only CSS and, if present, the transmission matrix`;

const tokens = `:root { --lg-color-brand: #6d4aff; }
[data-theme="dark"] { --lg-color-primary: #4f8cff; }`;

const examples = `mountGlass(badge, { geometry: 'pill', color: 'success', tint: 0.7 });
mountGlass(card, { color: 'brand', tint: 0.25, transmit: 0 }); // glaze only, no light filtering`;

export default function Colours() {
  return (
    <DocPage
      href="/docs/colours/"
      title="Colours"
      lede={
        <>
          Colour is a composition property, independent of material and geometry. Changing colour, tint, transmission or theme <b>never</b> regenerates maps (measured: 0 builds from 1 to 100 surfaces, see <Link href="/performance/">Performance</Link>).
        </>
      }
      toc={[
        { id: "api", label: "API" },
        { id: "how", label: "How it works" },
        { id: "accessibility", label: "Accessibility" },
        { id: "examples", label: "Examples" },
      ]}
    >
      <h2 id="api">API</h2>
      <CodeBlock code={api} copy label="colour options" />
      <ReportTable
        head={["Value of color", "Resolves to"]}
        rows={[
          [<><code>primary</code>, <code>success</code>, … or any name that is not a CSS colour</>, <><code>var(--lg-color-NAME)</code>. New names need no code: define the token.</>],
          [<code key="v">--my-var</code>, <code key="r">var(--my-var)</code>],
          ["a valid CSS colour", "the value itself"],
          [<>missing, <code>{"''"}</code>, <code>none</code>, <code>default</code></>, "no colour (the material’s neutral tint)"],
        ]}
      />
      <p>
        The default tokens live in <code>:where(:root)</code> (zero specificity): <code>--lg-color-primary</code>, <code>secondary</code>, <code>success</code>, <code>warning</code>, <code>danger</code>, <code>info</code>, <code>accent</code>. The app overrides them in its theme, in any scope (<code>.dark</code>, <code>[data-theme]</code>, a card). The effective colour is the one computed on the host, so different scopes give different colours for the same name.
      </p>

      <h2 id="how">How it works</h2>
      <ul>
        <li>
          <b>Glaze</b>: <code>color-mix(in oklab, var(--lg-color) calc(var(--lg-glaze) * 100%), transparent)</code> on the decorator. In blur and solid modes the mix is denser to keep contrast.
        </li>
        <li>
          <b>Transmission</b> (optional, optical/scene mode only): an <code>feColorMatrix</code> multiplies the refracted light by <code>lerp(1, rgb, transmit)</code>. The rgb is read from the computed style once per colour change.
        </li>
        <li>
          <b>App theme</b>: by default the glass follows <code>prefers-color-scheme</code>. A theme switcher of your own uses <code>{'<html data-theme="dark">'}</code> or <code>&quot;light&quot;</code>, which takes precedence over the system preference (forced colours still take precedence). Do not duplicate the glass tokens in the app’s CSS.
        </li>
        <li>
          <b>Theme without polling</b>: the decorator has <code>color: var(--lg-color); transition: color 1ms step-end</code>. A token or theme change fires <code>transitionrun</code>, and only then is the rgb read again. No style observer, no timer.
        </li>
        <li>
          <b>Automatic ink</b>: <code>oklch(from var(--lg-color) clamp(0, (0.72 - l) * 1000, 1) 0 0)</code> gives black on light colours and white on dark ones. Without relative colour support, the theme’s <code>--lg-ink</code> still applies.
        </li>
        <li>
          <b>Blend modes do not tint the backdrop</b> (the decorator’s isolated group prevents it, measured). That is why colour enters as glaze plus a matrix in the filter, not as <code>mix-blend-mode</code>.
        </li>
      </ul>

      <h2 id="accessibility">Accessibility</h2>
      <ul>
        <li>
          Reduced transparency and forced colours: a solid surface <code>color-mix(var(--lg-color) 74%, var(--lg-solid))</code>; in forced colours the system wins.
        </li>
        <li>
          Check text contrast against the effective background (glaze plus scene), not against the bare token. <code>ink: &apos;auto&apos;</code> resolves black or white, but it does not replace measuring on real backgrounds.
        </li>
        <li>
          Over imagery that can vary from black to white, give the label an opaque theme surface and its matching foreground. The specimen captions use <code>bg-case</code> and a theme foreground outside the filtered layer.
        </li>
        <li>Do not encode state by colour alone: badges and toasts carry text.</li>
      </ul>

      <h2 id="examples">Examples</h2>
      <CodeBlock code={tokens} label="colour tokens in CSS" />
      <CodeBlock code={examples} label="colour options in JavaScript" />
    </DocPage>
  );
}
