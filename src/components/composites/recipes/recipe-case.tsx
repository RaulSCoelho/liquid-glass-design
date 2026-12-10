import { Case, Stage } from "@/components/composites/case";
import { CopyButton } from "@/components/composites/copy-button";
import type { Recipe } from "./data";

/** One recipe: the live component on its plate, its label and the copyable mount line. */
export function RecipeCase({ recipe: { name, plate, label, mount, Demo } }: { recipe: Recipe }) {
  return (
    <article>
      <Case plate={plate} className="aspect-[16/10]">
        <Stage>
          <Demo />
        </Stage>
      </Case>
      <h3 className="mt-3.5 mb-0.5 text-[15px] font-semibold">{name}</h3>
      <p className="mb-2.5 flex flex-wrap gap-x-3.5 gap-y-0.5 font-mono text-[13px] text-muted-foreground">
        {label.map((part) => <span key={part}>{part}</span>)}
      </p>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 scroll-fade-x rounded-lg bg-code px-2.5 py-2 font-mono text-[12.5px] whitespace-nowrap [scrollbar-width:none]">
          {mount}
        </code>
        <CopyButton text={mount} variant="outline" size="lg" className="px-3" aria-label={`Copy the ${name} mount line`} />
      </div>
    </article>
  );
}
