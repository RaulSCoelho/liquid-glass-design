"use client";

import { Button } from "@/components/primitives/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/primitives/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from "@/components/primitives/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/primitives/popover";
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
import { GlassButton, glassPopup, useFrostPopup } from "@/components/composites/glass";
import { useGlass } from "@/hooks/use-glass";
import { plateOf } from "@/lib/glass";

// Base UI keeps state, ARIA, keyboard and focus; glass mounts on the popup while it is open.
// Popups render in a portal, away from the plate, so they mount without a scene.
// The glass is the surface: drop shadcn's fill, ring and shadow, and let the engine's layers overflow.
const clear = glassPopup;
const useFrost = useFrostPopup;

/** A glass trigger: Base UI renders the shadcn Button and merges this ref with its own anchor ref. */
function useTrigger() {
  return useGlass<HTMLButtonElement>((button, glass) => glass.glassButton(button, { material: "frost", scene: plateOf(button) }));
}
const trigger = <Button variant="ghost" size="lg" className="rounded-full px-4 hover:bg-transparent aria-expanded:bg-transparent" />;

export function DropdownDemo() {
  const button = useTrigger();
  const menu = useFrost<HTMLDivElement>(16);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger ref={button} render={trigger}>Sort by</DropdownMenuTrigger>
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
  const button = useTrigger();
  const popover = useFrost<HTMLDivElement>(16);
  return (
    <Popover>
      <PopoverTrigger ref={button} render={trigger}>Details</PopoverTrigger>
      <PopoverContent ref={popover} className={`${clear} w-64 rounded-2xl px-4 py-3`}>
        Light dismiss, Escape and focus return come from Base UI.
      </PopoverContent>
    </Popover>
  );
}

export function TooltipDemo() {
  const button = useTrigger();
  const tooltip = useFrost<HTMLDivElement>(10);
  return (
    <Tooltip>
      <TooltipTrigger ref={button} render={trigger}>Help</TooltipTrigger>
      {/* The arrow is shadcn's solid fill: hidden, the glass carries the shape. */}
      <TooltipContent ref={tooltip} sideOffset={8} className={`${clear} rounded-[10px] px-2.5 py-1 text-sm [&>div]:hidden`}>
        Shortcut: Ctrl+H
      </TooltipContent>
    </Tooltip>
  );
}

export function ModalDemo() {
  const button = useTrigger();
  const dialog = useFrost<HTMLDivElement>(22, true);
  return (
    <Dialog>
      <DialogTrigger ref={button} render={trigger}>Open modal</DialogTrigger>
      <DialogContent ref={dialog} className={`${clear} max-w-sm rounded-[22px] p-5`}>
        <DialogTitle className="text-lg font-semibold">Confirm</DialogTitle>
        <DialogDescription className="text-foreground">
          Focus stays inside, Escape closes it, and focus returns to the trigger.
        </DialogDescription>
      </DialogContent>
    </Dialog>
  );
}

// A manager of its own keeps the demo's toasts out of any app-wide Toaster.
const toasts = createToastManager();

function GlassToasts() {
  const { toasts: list } = useToastManager();
  const toast = useFrost<HTMLDivElement>(16);
  return list.map((item) => (
    <Toast key={item.id} toast={item} ref={toast} className={`${clear} border-0`}>
      <ToastContent className="overflow-visible px-4 py-3">
        <ToastTitle className="flex-1" />
        <ToastClose />
      </ToastContent>
    </Toast>
  ));
}

export function ToastDemo() {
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
