"use client";

import { useCallback, useState, type ComponentProps } from "react";
import { frame } from "motion/react";
import * as m from "motion/react-m";
import { Button } from "@/components/primitives/button";
import { connectRef, useGlassSurface } from "@/hooks/use-glass";
import { syncMountedGlassScenes, plateOf, type GlassOptions } from "@/lib/glass";
import { cn } from "@/lib/utils";

const syncAfterMotion = () => frame.postRender(syncMountedGlassScenes);
const pressVariants = { rest: { scale: 1 }, pressed: { scale: 1.06 } };

/** Base UI owns the button and its ref. Motion transforms only the decorative surface. */
export function GlassButton({ glass, className, children, ref: outer, ...props }: ComponentProps<typeof Button> & { glass?: GlassOptions }) {
  const glassRef = useGlassSurface((host: HTMLSpanElement) => ({
    geometry: "pill", scene: plateOf(host), ...glass,
  }));
  const [pressed, setPressed] = useState(false);
  const buttonRef = useCallback((host: HTMLButtonElement | null) => {
    if (!host) return;
    const releaseOuter = connectRef(outer, host);

    const controller = new AbortController(), { signal } = controller;
    let pointer: number | undefined;
    const reset = () => { pointer = undefined; setPressed(false); };
    const enabled = () => !host.matches(":disabled, [aria-disabled=true], [data-disabled]");
    const release = (event: PointerEvent) => { if (event.pointerId === pointer) reset(); };
    host.addEventListener("pointerdown", (event) => {
      if (event.button === 0 && pointer === undefined && enabled()) {
        pointer = event.pointerId;
        setPressed(true);
      }
    }, { signal });
    for (const type of ["pointerup", "pointercancel"] as const) window.addEventListener(type, release, { signal });
    host.addEventListener("lostpointercapture", release, { signal });
    host.addEventListener("keydown", (event) => {
      if ((event.key === " " || event.key === "Enter") && enabled()) setPressed(true);
    }, { signal });
    host.addEventListener("keyup", reset, { signal });
    host.addEventListener("blur", reset, { signal });
    window.addEventListener("blur", reset, { signal });
    return () => {
      controller.abort();
      releaseOuter?.();
    };
  }, [outer]);
  return (
    <Button
      variant="ghost"
      className={cn("relative isolate rounded-full transition-none hover:bg-transparent aria-expanded:bg-transparent active:not-aria-[haspopup]:translate-y-0", className)}
      ref={buttonRef}
      {...props}
    >
      <m.span
        aria-hidden
        ref={glassRef}
        className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] not-has-[>.lg-layer]:bg-muted"
        initial={false}
        animate={pressed && !props.disabled ? "pressed" : "rest"}
        variants={pressVariants}
        transition={{ type: "spring", stiffness: 420, damping: 27, velocity: 0 }}
        onUpdate={syncAfterMotion}
      />
      {children}
    </Button>
  );
}

