import Image from "next/image";
import { asset } from "@/lib/site";
import { cn } from "@/lib/utils";

export const plates = {
  target: "/plates/target.svg",
  rays: "/plates/rays.svg",
  photo: "/plates/photo.jpg",
  waves: "/plates/waves.jpg",
} as const;
export type PlateName = keyof typeof plates;

/** A recessed display case. Its plate (data-plate) is the known image glass inside it refracts. */
export function Case({
  plate,
  tag,
  className,
  children,
  ...props
}: React.ComponentProps<"figure"> & { plate?: PlateName; tag?: React.ReactNode }) {
  return (
    <figure
      data-case
      // The target and rays plates are light in both themes, waves is dark in both: their glass and text follow the plate.
      data-theme={plate === "target" || plate === "rays" ? "light" : plate === "waves" ? "dark" : undefined}
      className={cn(
        "relative m-0 text-foreground overflow-hidden rounded-2xl bg-case shadow-[inset_0_2px_0_rgb(0_0_0/.05),0_30px_60px_-40px_rgb(0_0_0/.45)]",
        // The case's own view timeline drives its plate's parallax: the clipping boxes inside it never scroll.
        plate === "waves" && "[view-timeline:--plate]",
        className,
      )}
      {...props}
    >
      {plate && <Plate key={plate} name={plate} />}
      {children}
      {tag && (
        <figcaption className="absolute bottom-3 left-3.5 rounded-md bg-case px-2 py-1 font-mono text-xs leading-snug text-muted-foreground">
          {tag}
        </figcaption>
      )}
    </figure>
  );
}

export function Plate({ name }: { name: PlateName }) {
  const image = (
    <Image
      unoptimized
      fill
      data-plate
      src={asset(plates[name])}
      alt=""
      draggable={false}
      className="object-cover select-none"
    />
  );
  if (name !== "waves") return image;
  // A taller plate that drifts with the page scroll, clipped to the case: glass over it stays put while its backdrop moves.
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
      <div className="lg-scroll-parallax absolute inset-x-0 -inset-y-[20%]">{image}</div>
    </div>
  );
}

/** Centres a live specimen over the plate. */
export function Stage({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("absolute inset-0 grid place-items-center", className)} {...props} />;
}
