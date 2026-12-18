"use client";

import { useId } from "react";
import { SearchIcon } from "lucide-react";
import { GlassSlider, GlassSwitch } from "@/components/composites/glass";
import { GlassInputGroup } from "@/components/composites/glass-surfaces";
import { InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/primitives/input-group";
import { Label } from "@/components/primitives/label";

// An opaque label chip keeps control names legible over any plate.
const chip = "inline-flex items-center gap-3 rounded-full bg-case px-4 py-2.5 text-sm font-medium";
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
  return (
    <div className={`${chip} w-[60%]`}>
      <span>Volume</span>
      <GlassSlider getAriaLabel={() => "Volume"} defaultValue={40} className="min-w-0 flex-1" />
    </div>
  );
}

export function VerticalSliderDemo() {
  return (
    <div className={`${chip} flex-col rounded-3xl py-4`}>
      <span>Brightness</span>
      <GlassSlider getAriaLabel={() => "Brightness"} orientation="vertical" defaultValue={70} />
    </div>
  );
}

export function InputDemo() {
  const id = useId();
  return (
    <GlassInputGroup className="w-[70%]">
      <InputGroupAddon>
        <Label htmlFor={id} className="text-[15px] text-ink">Email</Label>
      </InputGroupAddon>
      <InputGroupInput id={id} type="email" name="email" autoComplete="email" spellCheck={false} placeholder="you@example.com" className={placeholder} />
    </GlassInputGroup>
  );
}

export function SearchboxDemo() {
  return (
    <form role="search" onSubmit={(event) => event.preventDefault()} className="w-[70%]">
      <GlassInputGroup shape="pill">
        <InputGroupAddon className="text-ink">
          <SearchIcon aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput type="search" name="query" aria-label="Search components" placeholder="Search components" className={placeholder} />
        <InputGroupAddon align="inline-end" className="py-0">
          <InputGroupButton type="submit" size="sm" className="h-9 rounded-full bg-ink px-3.5 text-paper hover:bg-ink/90 hover:text-paper">
            Search
          </InputGroupButton>
        </InputGroupAddon>
      </GlassInputGroup>
    </form>
  );
}
