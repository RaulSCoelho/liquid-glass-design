"use client";

import { createContext, use, useState } from "react";
import { useGlass } from "@/hooks/use-glass";
import { plateOf } from "@/lib/glass";
import { Case } from "../case";

const BackendContext = createContext("loading");

/** The hero case: a draggable lens specimen over the test target. Children (the label) can read its backend. */
export function HeroSpecimen({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState("loading");
  const specimen = useGlass<HTMLDivElement>((host, glass) => {
    const drag = glass.glassDraggable(host, {
      geometry: { type: "rounded", radius: 40 },
      material: "clear",
      scene: plateOf(host),
      bounds: host.parentElement,
    });
    const read = () => setMode(drag.surface.inspect().mode);
    read();
    const timer = setInterval(read, 1000);
    return { destroy: () => (clearInterval(timer), drag.destroy()) };
  });
  return (
    <BackendContext value={mode}>
      <section
        aria-labelledby="hero-title"
        className="grid grid-cols-[minmax(0,7fr)_minmax(0,4fr)] items-end gap-14 pt-4 pb-22 max-nav:grid-cols-1 max-nav:gap-7"
      >
        <Case plate="target" tag="Drag the specimen across the test target" className="aspect-4/3">
          <div
            ref={specimen}
            tabIndex={0}
            role="img"
            aria-label="Glass specimen. Drag it, or use the arrow keys, to see the target bend behind it."
            className="absolute top-[28%] left-[30%] h-[40%] w-[38%] max-sm:top-[24%] max-sm:left-[20%] max-sm:h-[50%] max-sm:w-[56%] cursor-grab touch-none rounded-[40px] active:cursor-grabbing"
          />
        </Case>
        {children}
      </section>
    </BackendContext>
  );
}

/** The specimen's live backend, as the engine reports it. */
export function BackendMode() {
  return <>{use(BackendContext)}</>;
}
