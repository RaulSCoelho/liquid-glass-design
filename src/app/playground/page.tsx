import type { Metadata } from "next";
import { PageHead, Note } from "@/components/composites/layout-blocks";
import { Bench } from "@/components/composites/playground/bench";
import { Wrap } from "@/components/composites/wrap";
import { getSkillPlaygroundUrl } from "@/lib/env";
import { repoUrl } from "@/lib/site";

export const metadata: Metadata = { title: "Playground" };

const fullPlayground = getSkillPlaygroundUrl() ??
  `${repoUrl}/blob/main/skills/liquid-glass-design/references/playground.md`;

export default function PlaygroundPage() {
  return (
    <Wrap>
      <PageHead title="Playground">
        <p>
          Tune one surface with the real engine, then copy the configuration. Hand the <code>surface</code> object to your
          agent: it is the exact options object for <code>mountGlass</code>.
        </p>
      </PageHead>
      <Bench fullPlaygroundHref={fullPlayground} />
      <Note>
        The full playground is the skill’s development tool: every parameter, colour and component option, backgrounds,
        side-by-side backends and diagnostics. Its interface is in Portuguese, and it exports the same{" "}
        <code>liquid-glass/config</code> format.
      </Note>
    </Wrap>
  );
}
