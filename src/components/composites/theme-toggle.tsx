"use client";

import { useSyncExternalStore } from "react";
import { MoonIcon, SunIcon } from "lucide-react";
import { Toggle } from "@/components/primitives/toggle";
import { cn } from "@/lib/utils";

const root = () => document.documentElement;

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(root(), { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

/** Toggles <html data-theme> (read by the site and the engine) and stores the choice. */
export function ThemeToggle({ className }: { className?: string }) {
  const dark = useSyncExternalStore(subscribe, () => root().dataset.theme === "dark", () => false);
  const toggle = (pressed: boolean) => {
    const theme = pressed ? "dark" : "light";
    root().dataset.theme = theme;
    try {
      localStorage.setItem("lgd-theme", theme);
    } catch {
      // Storage can be blocked; the theme still applies for this page.
    }
  };
  return (
    <Toggle size="lg" className={cn("px-0 aria-pressed:bg-transparent", className)} aria-label="Dark theme" pressed={dark} onPressedChange={toggle}>
      {dark ? <SunIcon strokeWidth={1.8} /> : <MoonIcon strokeWidth={1.8} />}
    </Toggle>
  );
}
