"use client";

import { FieldLegend, FieldSet } from "@/components/primitives/field";
import { GlassSlider, GlassToggleGroup, GlassToggleGroupItem } from "@/components/composites/glass";

/** A single-choice segmented control: shadcn ToggleGroup, glass indicator from glassTabs (follow mode). */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <FieldSet className="gap-2">
      <FieldLegend variant="label" className="text-[13px] font-normal text-muted-foreground">{label}</FieldLegend>
      <GlassToggleGroup
        aria-label={label}
        value={[value]}
        // A segmented control always keeps one choice: pressing the active item again changes nothing.
        onValueChange={(next) => next.length && onChange(next[0] as T)}
        className="w-full bg-muted"
      >
        {options.map((option) => (
          <GlassToggleGroupItem key={option} value={option} className="flex-1 text-[13px]">
            {option}
          </GlassToggleGroupItem>
        ))}
      </GlassToggleGroup>
    </FieldSet>
  );
}

/** A labelled range with its value readout: shadcn Slider with a glass thumb. */
export function Range({
  id,
  label,
  min,
  max,
  step,
  value,
  format,
  onChange,
}: {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="grid gap-3">
      <div className="flex justify-between text-sm">
        <span id={`${id}-label`}>{label}</span>
        <output aria-labelledby={`${id}-label`} className="font-mono tabular-nums">{format(value)}</output>
      </div>
      <GlassSlider
        min={min}
        max={max}
        step={step}
        value={[value]}
        getAriaLabel={() => label}
        onValueChange={(next) => onChange(Array.isArray(next) ? next[0] : next)}
      />
    </div>
  );
}
