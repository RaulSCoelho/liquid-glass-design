"use client";

import { useId } from "react";
import { SearchIcon } from "lucide-react";
import { GlassSlider, GlassSwitch } from "@/components/composites/glass";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/primitives/input-group";
import { Label } from "@/components/primitives/label";
import { useGlass } from "@/hooks/use-glass";
import { plateOf } from "@/lib/glass";

// An opaque label chip keeps control names legible over any plate.
const chip = "inline-flex items-center gap-3 rounded-full bg-case px-4 py-2.5 text-sm font-medium";
// The glass is the field's surface: the InputGroup's own border and fill step aside.
const glassField = "h-auto border-0 bg-transparent py-1.5 dark:bg-transparent";
const placeholder = "text-[15px] text-ink placeholder:text-[#3e434b] md:text-[15px]";

export function SwitchDemo() {
  return (
    <Label className={chip}>
      <GlassSwitch defaultChecked />
      Refraction
    </Label>
  );
}

export function SliderDemo() {
  const id = useId();
  return (
    <div className={`${chip} w-[60%]`}>
      <span id={id}>Volume</span>
      <GlassSlider aria-labelledby={id} defaultValue={[40]} className="min-w-0 flex-1" />
    </div>
  );
}

export function VerticalSliderDemo() {
  const id = useId();
  return (
    <div className={`${chip} flex-col rounded-3xl py-4`}>
      <span id={id}>Brightness</span>
      <GlassSlider aria-labelledby={id} orientation="vertical" defaultValue={[70]} />
    </div>
  );
}

export function InputDemo() {
  const id = useId();
  const ref = useGlass<HTMLDivElement>((group, glass) =>
    glass.mountGlass(group, { geometry: { type: "rounded", radius: 14 }, material: "frost", elastic: true, scene: plateOf(group) }),
  );
  return (
    <InputGroup ref={ref} className={`${glassField} w-[70%] rounded-[14px] px-2`}>
      <InputGroupAddon>
        <Label htmlFor={id} className="text-[15px] text-ink">Email</Label>
      </InputGroupAddon>
      <InputGroupInput id={id} type="email" autoComplete="email" placeholder="you@example.com" className={placeholder} />
    </InputGroup>
  );
}

export function SearchboxDemo() {
  const ref = useGlass<HTMLDivElement>((group, glass) =>
    glass.mountGlass(group, { geometry: "pill", material: "frost", elastic: true, scene: plateOf(group) }),
  );
  return (
    <form role="search" onSubmit={(event) => event.preventDefault()} className="w-[70%]">
      <InputGroup ref={ref} className={`${glassField} rounded-full pr-1.5 pl-2.5`}>
        <InputGroupAddon className="text-ink">
          <SearchIcon aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput type="search" aria-label="Search components" placeholder="Search components" className={placeholder} />
        <InputGroupAddon align="inline-end" className="py-0">
          <InputGroupButton type="submit" size="sm" className="h-9 rounded-full bg-ink px-3.5 text-paper hover:bg-ink/90 hover:text-paper">
            Search
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </form>
  );
}
