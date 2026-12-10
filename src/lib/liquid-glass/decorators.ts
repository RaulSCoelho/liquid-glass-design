// Decorator nodes and layout classes for the composed behaviours. Layout is Tailwind utilities:
// classes the engine owns sit on its own decorators; classes it adds to the application's elements
// are wrapped in :where() (zero specificity), so the application's own utilities on those elements still win.

export const listen = <E extends Event>(target: EventTarget, type: string, handler: (event: E) => void, options?: boolean | AddEventListenerOptions) => {
  target.addEventListener(type, handler as EventListener, options);
  return () => target.removeEventListener(type, handler as EventListener, options);
};

export function decorator(parent: Element, className: string) {
  const node = document.createElement("span");
  node.className = className;
  node.setAttribute("aria-hidden", "true");
  parent.prepend(node);
  return node;
}

/** Adds classes the element does not have yet and returns a function that removes only those. */
export function addClasses(element: Element, classes: string) {
  const added = classes.split(" ").filter((name) => !element.classList.contains(name));
  element.classList.add(...added);
  return () => element.classList.remove(...added);
}

// Tabs list: a positioned flex row whose items stack above the indicator and echo. The selected item lets
// the indicator drag along the list's axis on touch while scrolling on the other axis stays native.
export const tabsListClasses = "[:where(&)]:relative [:where(&)]:isolate [:where(&)]:flex [:where(&)]:gap-0.5"
  + " [:where(&>*)]:relative [:where(&>*)]:z-1"
  // Dragging the indicator must not select the labels' text or start a native link/image drag.
  + " [:where(&>*)]:select-none [:where(&>*)]:[-webkit-user-drag:none]"
  + " [:where(&:not([data-lg-vertical])>.is-selected)]:touch-pan-y [:where(&[data-lg-vertical]>.is-selected)]:touch-pan-x";
const tabsDecoratorClasses = "absolute top-0 left-0 z-0 h-0 w-0 pointer-events-none rounded-full";
export const tabsIndicatorClasses = tabsDecoratorClasses;
// A projection, not a second refractive surface: one translucent composited layer.
export const tabsEchoClasses = tabsDecoratorClasses + " opacity-0"
  + " bg-[color-mix(in_oklab,var(--lg-color,var(--lg-tint,white))_26%,transparent)]"
  + " shadow-[inset_0_0_0_1px_color-mix(in_srgb,white_30%,transparent),0_6px_18px_-8px_rgb(0_0_0/.35)]"
  + " [@media(prefers-reduced-transparency:reduce)]:bg-transparent [@media(prefers-reduced-transparency:reduce)]:shadow-[inset_0_0_0_2px_currentColor]"
  + " forced-colors:bg-transparent forced-colors:shadow-[inset_0_0_0_2px_currentColor]";

// Glass Effect Container: one shared union surface under independent members.
export const groupClasses = "[:where(&)]:relative [:where(&)]:isolate";
export const groupSurfaceClasses = "absolute inset-0 z-0 pointer-events-none";
export const groupMemberClasses = "[:where(&)]:relative [:where(&)]:z-1 [:where(&)]:bg-transparent";
