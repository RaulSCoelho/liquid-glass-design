import { cn } from "@/lib/utils";

/** The page column: 1240 px max, 24 px gutters (16 px below 900 px). */
export function Wrap({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("mx-auto w-[min(1240px,100%-48px)] max-nav:w-[min(1240px,100%-32px)]", className)}
      {...props}
    />
  );
}
