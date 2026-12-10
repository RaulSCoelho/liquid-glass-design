import type { Metadata } from "next";
import { Callout, DocPage } from "@/components/composites/docs/doc-page";
import { FirstSurfaceDemo } from "@/components/composites/docs/first-surface-demo";
import { InstallCommand } from "@/components/composites/install-command";
import { CodeBlock } from "@/components/composites/layout-blocks";

export const metadata: Metadata = { title: "Getting started" };

const firstSurface = `<link rel="stylesheet" href="./glass/liquid-glass.css">
<button class="glass-button" id="save" type="button">Save</button>
<script type="module">
  import { mountGlass } from './glass/liquid-glass.mjs';
  const glass = mountGlass(document.querySelector('#save'), { geometry: 'pill', material: 'clear' });
  // After verifying optical rendering on your target: glass.update({ backdropVerified: true })
  // When removing the host: glass.destroy()
</script>`;

export default function GettingStarted() {
  return (
    <DocPage
      href="/docs/"
      title="Getting started"
      lede="Liquid Glass Design is an agent skill. You install it once, and your AI coding agent uses it whenever you ask for glass."
      toc={[
        { id: "what", label: "What is an Agent Skill" },
        { id: "install", label: "Install" },
        { id: "first", label: "Your first glass surface" },
      ]}
    >
      <h2 id="what">What is an Agent Skill</h2>
      <p>A skill is a folder of instructions, reference files and code that an AI coding agent loads when a task needs it. This one contains:</p>
      <ul>
        <li>
          <b>A contract</b> (<code>SKILL.md</code>) the agent follows: one shared glass primitive, content kept outside the filtered layer, fallback first.
        </li>
        <li>
          <b>The engine</b>, a dependency-free set of ES modules and CSS in <code>assets/vanilla/</code>.
        </li>
        <li>
          <b>References</b> on optics, backends, colours, motion, validation and performance, read on demand.
        </li>
        <li>
          <b>Scripts</b> that check real pixels and measure cost in the browser.
        </li>
      </ul>
      <p>You do not call the skill yourself. You describe what you want, and the agent reads the skill and writes the code in your project.</p>

      <h2 id="install">Install</h2>
      <p>
        Install with the <a href="https://skills.sh">skills CLI</a>:
      </p>
      <InstallCommand className="mb-4" />
      <p>Or copy the skill folder into your agent’s skills directory:</p>
      <CodeBlock code="cp -r skills/liquid-glass-design <your-agent-skills-directory>/" />
      <Callout title="Then ask for it">
        “Add a refractive Liquid Glass button to this page.” · “Convert these tabs to a glass segmented control with a hover echo.” · “Review this component against the Liquid Glass validation checklist.”
      </Callout>

      <h2 id="first">Your first glass surface</h2>
      <p>
        Without a framework, copy <code>liquid-glass.css</code> and the <code>liquid-glass</code>, <code>optics</code>, <code>geometry</code>, <code>maps</code>, <code>resources</code> and <code>webgl</code> modules next to your page, and serve it over HTTP.
      </p>
      <CodeBlock code={firstSurface} copy label="first glass surface snippet" />
      <FirstSurfaceDemo />
      <p>The surface starts in the shared fallback. Optical rendering is promoted only after it is verified with real pixels on your target browser, in one central place:</p>
      <CodeBlock code="configureGlass({ backdropVerified: true }); // only where real pixels were checked" />
      <Callout title="Where refraction works today">
        The live-backdrop path renders in Chromium-based browsers. Glass over a known image, canvas or video uses the scene backends, which were also validated in Playwright WebKit. Firefox, physical Safari and mobile devices are not yet validated; they get the fallback.
      </Callout>
    </DocPage>
  );
}
