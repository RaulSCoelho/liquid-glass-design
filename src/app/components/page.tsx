import type { Metadata } from "next";
import { GlassMotion } from "@/components/composites/glass-motion";
import { InstallCommand } from "@/components/composites/install-command";
import { PageHead } from "@/components/composites/layout-blocks";
import { families } from "@/components/composites/recipes/data";
import { FamilyIndex } from "@/components/composites/recipes/family-index";
import { RecipeCase } from "@/components/composites/recipes/recipe-case";
import { Wrap } from "@/components/composites/wrap";

export const metadata: Metadata = {
  title: "Components",
  description: "27 Liquid Glass component recipes, live on one engine, each with its native element and a copyable mount line.",
};

export default function ComponentsPage() {
  return (
    <Wrap>
      <PageHead title="Components">
        <p>
          27 recipes on one engine. Each keeps its native element, keyboard and focus; the glass is a decorator mounted
          with <code className="font-mono text-[0.9em]">mountGlass</code> or a behaviour from{" "}
          <code className="font-mono text-[0.9em]">components.mjs</code>.
        </p>
        <InstallCommand />
      </PageHead>
      <div className="grid grid-cols-[200px_minmax(0,1fr)] gap-12 pb-8 max-nav:grid-cols-1 max-nav:gap-6">
        <FamilyIndex families={families.map(({ id, name }) => ({ id, name }))} />
        <div>
          <GlassMotion>
            {families.map(({ id, name, recipes }) => (
              <section key={id} id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 pb-14">
                <h2 id={`${id}-title`} className="mb-5 text-2xl font-semibold tracking-[-0.02em]">
                  {name}
                </h2>
                <div className="grid grid-cols-2 gap-x-6 gap-y-7 max-nav:grid-cols-1">
                  {recipes.map((recipe) => <RecipeCase key={recipe.name} recipe={recipe} />)}
                </div>
              </section>
            ))}
          </GlassMotion>
        </div>
      </div>
    </Wrap>
  );
}
