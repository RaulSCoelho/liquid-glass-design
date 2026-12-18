"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { buttonVariants } from "@/components/primitives/button";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/primitives/select";
import { useGlass } from "@/hooks/use-glass";
import { cn } from "@/lib/utils";
import { materials, plateOf, type Surface } from "@/lib/glass";
import { Case, Stage, type PlateName } from "../case";
import { CopyButton } from "../copy-button";
import { Range, Segmented } from "./controls";
import { buildConfig, keys, type MaterialValues, type Settings } from "./config";

const presets = ["clear", "frost", "lip", "lens"] as const;
const shapes = ["rounded", "pill", "squircle", "ellipse"] as const;
const colors = ["primary", "success", "warning", "danger", "info"] as const;
const colorItems = [{ value: "none", label: "None" }, ...colors.map((value) => ({ value, label: value }))];
const plateNames = ["target", "rays", "photo"] as const satisfies readonly PlateName[];

const ranges = {
  refraction: { label: "Refraction", min: 0, max: 2, step: 0.05, format: (v: number) => v.toFixed(2) },
  thickness: { label: "Thickness", min: 4, max: 60, step: 1, format: String },
  bezel: { label: "Bezel", min: 4, max: 40, step: 1, format: String },
  lightAngle: { label: "Light angle", min: -180, max: 180, step: 5, format: (v: number) => `${v}°` },
  specular: { label: "Specular", min: 0, max: 1, step: 0.05, format: (v: number) => v.toFixed(2) },
} as const;

function presetValues(preset: keyof typeof materials): MaterialValues {
  const { refraction, thickness, bezel, lightAngle, specular } = materials[preset];
  return { refraction, thickness, bezel, lightAngle, specular };
}

/** One real surface, tuned through update(), and the liquid-glass/config export of its options. */
export function Bench({ fullPlaygroundHref }: { fullPlaygroundHref: string }) {
  const [settings, setSettings] = useState<Settings & { preset: keyof typeof materials }>({ preset: "clear", values: presetValues("clear"), shape: "rounded", color: "" });
  const [plate, setPlate] = useState<PlateName>("target");
  const [readout, setReadout] = useState({ mode: "fallback", size: "—" });
  const surface = useRef<Surface>(null);
  const host = useRef<HTMLDivElement>(null);
  const config = useMemo(() => buildConfig(settings, materials[settings.preset]), [settings]);

  const subject = useGlass<HTMLDivElement>((element, g) => {
    host.current = element;
    const instance = g.mountGlass(element, {
      scene: plateOf(element),
      ...config.surface,
      onRender: () => {
        const info = instance.inspect();
        const size = `${Math.round(Number(info.width))} × ${Math.round(Number(info.height))}`;
        setReadout((old) => old.mode === info.mode && old.size === size ? old : { mode: info.mode, size });
      },
    });
    surface.current = instance;
    return { destroy() {
      instance.destroy();
      surface.current = null;
      host.current = null;
    } };
  });

  useEffect(() => {
    const scene = host.current && plateOf(host.current);
    surface.current?.update({ scene, color: undefined, ...config.surface });
  }, [config, plate]);

  const choosePreset = (preset: keyof typeof materials) => {
    setSettings((s) => ({ ...s, preset, values: presetValues(preset) }));
  };
  const text = JSON.stringify(config.export, null, 2);

  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)_340px] items-start gap-8 max-[62.5rem]:grid-cols-1">
        <div>
          <Case plate={plate} className="aspect-16/11">
            <Stage>
              <div ref={subject} role="img" aria-label="Glass surface being tuned" className="h-[42%] w-[46%] rounded-[32px] not-has-[>.lg-layer]:bg-case/75" />
            </Stage>
          </Case>
          <p className="mt-3 flex justify-between text-sm text-muted-foreground" aria-live="polite">
            <span>Backend <b className="font-mono font-medium text-foreground">{readout.mode}</b></span>
            <span>Size <b className="font-mono font-medium text-foreground">{readout.size}</b></span>
          </p>
        </div>
        <form aria-label="Surface parameters" onSubmit={(e) => e.preventDefault()} className="grid gap-5 rounded-2xl border bg-case p-5.5">
          <Segmented label="Material" options={presets} value={settings.preset} onChange={choosePreset} />
          {keys.map((k) => (
            <Range key={k} id={k} {...ranges[k]} value={settings.values[k]} onChange={(v) => setSettings((s) => ({ ...s, values: { ...s.values, [k]: v } }))} />
          ))}
          <Segmented label="Shape" options={shapes} value={settings.shape as (typeof shapes)[number]} onChange={(shape) => setSettings((s) => ({ ...s, shape }))} />
          <div className="grid gap-2">
            <span id="color-label" className="text-[13px] text-muted-foreground">Colour token</span>
            <Select items={colorItems} value={settings.color || "none"} onValueChange={(color) => setSettings((s) => ({ ...s, color: !color || color === "none" ? "" : color }))}>
              <SelectTrigger aria-labelledby="color-label" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {colorItems.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
          <Segmented label="Behind the glass" options={plateNames} value={plate} onChange={setPlate} />
        </form>
      </div>

      <section aria-labelledby="config-title" className="mt-8 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 max-[62.5rem]:grid-cols-1">
        <h2 id="config-title" className="sr-only">Configuration</h2>
        <pre className="max-h-75 lg-scroll-fade-y overflow-x-auto rounded-xl bg-code px-4.5 py-4 font-mono text-[13px] leading-relaxed">{text}</pre>
        <div className="flex flex-wrap gap-2 min-[62.5rem]:flex-col">
          <CopyButton text={text} label="Copy config" size="lg" className="h-10 px-4" />
          <CopyButton text={config.export.usage} label="Copy mountGlass line" variant="outline" size="lg" className="h-10 bg-transparent px-4" />
          <a href={fullPlaygroundHref} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-10 px-4 no-underline")}>Open the full playground</a>
        </div>
      </section>
    </>
  );
}
