"use client";

import { useGlass } from "@/hooks/use-glass";
import { plateOf } from "@/lib/glass";

/** One pane of the "Not a blur" comparison: the shared blur fallback, or clear refraction over the same plate. */
export function ComparePane({ refract }: { refract: boolean }) {
  const pane = useGlass<HTMLDivElement>((host, g) =>
    g.mountGlass(host, {
      geometry: { type: "rounded", radius: 36 },
      ...(refract ? { material: "clear", scene: plateOf(host) } : { mode: "blur" }),
    }),
  );
  return <div ref={pane} className="absolute top-[22%] left-[18%] h-[56%] w-[64%] rounded-[36px]" />;
}
