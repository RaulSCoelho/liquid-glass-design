"use client";

import { GlassButton } from "@/components/composites/glass-button";

import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/primitives/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from "@/components/primitives/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/primitives/popover";
import { useState, type ComponentProps } from "react";
import {
  createToastManager,
  Toast,
  ToastClose,
  ToastContent,
  ToastPortal,
  ToastProvider,
  ToastTitle,
  ToastViewport,
  useToastManager,
} from "@/components/primitives/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/primitives/tooltip";
import { glassPopup, useFrostPopup } from "@/components/composites/glass";

// Base UI keeps state, ARIA, keyboard and focus; glass mounts on the popup while it is open.
// Popups render in a portal, away from the plate, so they mount without a scene.
// The glass is the surface: drop shadcn's fill, ring and shadow, and let the engine's layers overflow.
const clear = glassPopup;
const useFrost = useFrostPopup;

const trigger = <GlassButton size="lg" className="px-4" glass={{ material: "frost" }} />;

export function DropdownDemo() {
  const menu = useFrost<HTMLDivElement>(16);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={trigger}>Sort by</DropdownMenuTrigger>
      <DropdownMenuContent ref={menu} className={`${clear} w-auto min-w-44 rounded-2xl p-1.5`}>
        <DropdownMenuGroup>
          {["Newest", "Oldest", "Name"].map((name) => (
            <DropdownMenuItem key={name} className="rounded-[10px] px-3 py-2">{name}</DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function PopoverDemo() {
  const popover = useFrost<HTMLDivElement>(16);
  return (
    <Popover>
      <PopoverTrigger render={trigger}>Details</PopoverTrigger>
      <PopoverContent ref={popover} className={`${clear} w-64 rounded-2xl px-4 py-3`}>
        Light dismiss, Escape and focus return come from Base UI.
      </PopoverContent>
    </Popover>
  );
}

export function TooltipDemo() {
  const tooltip = useFrost<HTMLDivElement>(10);
  return (
    <Tooltip>
      <TooltipTrigger render={trigger}>Help</TooltipTrigger>
      {/* The arrow is shadcn's solid fill: hidden, the glass carries the shape. */}
      <TooltipContent ref={tooltip} sideOffset={8} className={`${clear} rounded-[10px] px-2.5 py-1 text-sm [&>div]:hidden`}>
        Shortcut: Ctrl+H
      </TooltipContent>
    </Tooltip>
  );
}

export function ModalDemo() {
  const dialog = useFrost<HTMLDivElement>(22);
  return (
    <Dialog>
      <DialogTrigger render={trigger}>Open modal</DialogTrigger>
      <DialogContent ref={dialog} className={`${clear} max-w-sm rounded-[22px] p-5 duration-200 data-open:slide-in-from-bottom-2 data-closed:slide-out-to-bottom-2`}>
        <DialogTitle className="text-lg font-semibold">Confirm</DialogTitle>
        <DialogDescription className="text-foreground">
          Focus stays inside, Escape closes it, and focus returns to the trigger.
        </DialogDescription>
      </DialogContent>
    </Dialog>
  );
}



function GlassToast({ toast }: Pick<ComponentProps<typeof Toast>, "toast">) {
  const ref = useFrost<HTMLDivElement>(16);
  return (
    // Stacked toasts peek by translate only: a scale below 1 makes Chromium cut and mirror the glass's backdrop.
    <Toast toast={toast} ref={ref} className={`${clear} border-0 [--scale:1]!`}>
      <ToastContent className="overflow-visible px-4 py-3">
        <ToastTitle className="flex-1" />
        <ToastClose />
      </ToastContent>
    </Toast>
  );
}

function GlassToasts() {
  const { toasts } = useToastManager();
  return toasts.map((item) => <GlassToast key={item.id} toast={item} />);
}

export function ToastDemo() {
  const [toasts] = useState(() => createToastManager());
  return (
    <ToastProvider toastManager={toasts}>
      <GlassButton glass={{ material: "frost" }} size="lg" className="px-4" onClick={() => toasts.add({ title: "Changes saved." })}>
        Show toast
      </GlassButton>
      <ToastPortal>
        <ToastViewport>
          <GlassToasts />
        </ToastViewport>
      </ToastPortal>
    </ToastProvider>
  );
}
