import { installCommand } from "@/lib/site";
import { cn } from "@/lib/utils";
import { CopyButton } from "./copy-button";

/** The skills.sh install command with a copy action. */
export function InstallCommand({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2 rounded-xl border bg-case py-1.5 pr-1.5 pl-4", className)}>
      <code className="min-w-0 flex-1 lg-scroll-fade-x font-mono text-sm whitespace-nowrap [scrollbar-width:none]">
        {installCommand}
      </code>
      <CopyButton text={installCommand} size="lg" className="h-9 px-4" aria-label="Copy install command" />
    </div>
  );
}
