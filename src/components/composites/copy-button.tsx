"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/primitives/button";

type CopyButtonProps = Omit<React.ComponentProps<typeof Button>, "onClick" | "children"> & {
  /** The text to copy, or a function that reads it at click time. */
  text: string | (() => string);
  label?: string;
};

/** Copies text to the clipboard and says so; if the clipboard is blocked it asks for a manual copy. */
export function CopyButton({ text, label = "Copy", ...props }: CopyButtonProps) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (status === "idle") return;
    const timer = setTimeout(() => setStatus("idle"), 1600);
    return () => clearTimeout(timer);
  }, [status]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(typeof text === "function" ? text() : text);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  };
  return (
    <Button type="button" onClick={() => void copy()} {...props}>
      <span aria-live="polite">{status === "copied" ? "Copied" : status === "failed" ? "Select and copy" : label}</span>
    </Button>
  );
}
