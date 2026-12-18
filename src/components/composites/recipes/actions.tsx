"use client";

import { Share2Icon } from "lucide-react";
import { GlassButton } from "@/components/composites/glass-button";
import { ToggleGroup, ToggleGroupItem } from "@/components/primitives/toggle-group";
import { useGlass } from "@/hooks/use-glass";
import { plateOf } from "@/lib/glass";

export function ButtonDemo() {
  return (
    <GlassButton glass={{ color: "primary", tint: 0.85, ink: "theme" }} size="lg" className="h-11.5 px-5.5 font-semibold">
      Continue
    </GlassButton>
  );
}

export function IconButtonDemo() {
  return (
    <GlassButton glass={{ geometry: "circle", material: "frost" }} size="icon" aria-label="Share" className="size-12.5">
      <Share2Icon aria-hidden="true" className="size-5.5" strokeWidth={1.8} />
    </GlassButton>
  );
}

const marks = [
  { value: "bold", label: "Bold", text: <b>B</b> },
  { value: "italic", label: "Italic", text: <i>I</i> },
  { value: "underline", label: "Underline", text: <u>U</u> },
];

// Multiple selection: glassTabs follows one choice, so the glass goes on the group surface instead.
export function ToolbarDemo() {
  const ref = useGlass<HTMLDivElement>((group, glass) =>
    glass.mountGlass(group, { geometry: "pill", material: "frost", elastic: true, scene: plateOf(group) }),
  );
  return (
    <ToggleGroup ref={ref} multiple aria-label="Formatting" spacing={1} className="rounded-full p-1.5">
      {marks.map(({ value, label, text }) => (
        <ToggleGroupItem
          key={value}
          value={value}
          aria-label={label}
          className="size-10 rounded-full text-base hover:bg-foreground/10 aria-pressed:bg-ray aria-pressed:text-ink"
        >
          {text}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
