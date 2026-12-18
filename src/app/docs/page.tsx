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
      <p>From the repository root, run this with the path to your agent’s skills directory:</p>
      <CodeBlock code={`agent_skills_dir="$HOME/.agents/skills"
mkdir -p "$agent_skills_dir"
cp -R skills/liquid-glass-design "$agent_skills_dir/"`} copy label="manual install commands" />
      <Callout title="Then ask for it">
        “Add a refractive Liquid Glass button to this page.” · “Convert these tabs to a glass segmented control with a hover echo.” · “Review this component against the Liquid Glass validation checklist.”
      </Callout>

      <h2 id="first">Your first glass surface</h2>
      <p>
        Without a framework, place the distributed <code>assets/vanilla/</code> directory at <code>./glass/</code> next to your page, keeping its files together, and serve the page over HTTP.
      </p>
      <CodeBlock code={firstSurface} copy label="first glass surface snippet" />
      <FirstSurfaceDemo />
      <p>The surface starts in the shared fallback. Optical rendering is promoted only after it is verified with real pixels on your target browser, in one central place:</p>
      <CodeBlock code="configureGlass({ backdropVerified: true }); // only where real pixels were checked" />
      <Callout title="Where refraction works today">
        Live DOM backdrop refraction was verified in the Chromium Home specimen and six portaled examples. Playwright Firefox and WebKit used the fallback in those portals. Controlled sources can use SVG Scene or WebGL2 where the runtime and source support them. Physical Safari and mobile devices still need device testing.
      </Callout>
    </DocPage>
  );
}
