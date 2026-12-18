"use client";

import { Case, Stage } from "@/components/composites/case";
import { GlassMotion } from "@/components/composites/glass-motion";
import { GlassButton } from "@/components/composites/glass-button";

/** "Your first glass surface", live: the snippet's button over the ray plate, frosted so the label stays legible. */
export function FirstSurfaceDemo() {
  return (
    <Case
      plate="rays"
      className="mt-2 mb-6 aspect-[16/7] max-nav:aspect-[4/3]"
      tag="The snippet above, live, with material: 'frost' so the label stays legible over busy lines"
    >
      <Stage>
        <GlassMotion>
          <GlassButton glass={{ material: "frost" }} className="h-11.5 px-5.5 text-base font-semibold">
            Save
          </GlassButton>
        </GlassMotion>
      </Stage>
    </Case>
  );
}
