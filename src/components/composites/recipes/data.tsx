import type { PlateName } from "@/components/composites/case";
import { ButtonDemo, IconButtonDemo, ToolbarDemo } from "./actions";
import { InputDemo, SearchboxDemo, SliderDemo, SwitchDemo, VerticalSliderDemo } from "./inputs";
import { CustomShapeDemo, DockDemo, DraggableDemo, FusionDemo, LensDemo, MorphDemo } from "./motion";
import { MenubarDemo, NavbarDemo, SegmentedDemo, SidebarDemo, TabsDemo } from "./navigation";
import { DropdownDemo, ModalDemo, PopoverDemo, ToastDemo, TooltipDemo } from "./overlays";
import { BadgeDemo, CardDemo, PanelDemo } from "./surfaces";

export type Recipe = {
  name: string;
  plate: PlateName;
  /** Host element and the traits worth reading: geometry, material, keyboard. */
  label: string[];
  /** The call the demo makes, minus the site's `scene` plate argument. */
  mount: string;
  allowOvershoot?: boolean;
  Demo: React.ComponentType;
};

export type Family = { id: string; name: string; recipes: Recipe[] };

const frostTrack = "mountGlass(track, { geometry: 'pill', material: 'frost' });";

export const families: Family[] = [
  {
    id: "actions",
    name: "Actions",
    recipes: [
      { name: "Button", plate: "target", label: ["Button (ghost)", "pill · primary", "press · stretch"], mount: "glassButton(button, { color: 'primary', tint: 0.85, ink: 'theme' })", Demo: ButtonDemo },
      { name: "Icon button", plate: "target", label: ["Button size=icon + aria-label", "circle · frost", "press · stretch"], mount: "glassButton(button, { geometry: 'circle', material: 'frost' })", Demo: IconButtonDemo },
      { name: "Toolbar", plate: "target", label: ["ToggleGroup multiple > ToggleGroupItem", "pill · frost · elastic", "arrows · Home · End"], mount: "mountGlass(group, { geometry: 'pill', material: 'frost', elastic: true })", Demo: ToolbarDemo },
    ],
  },
  {
    id: "navigation",
    name: "Navigation",
    recipes: [
      { name: "Navbar", plate: "target", label: ["nav > a[aria-current]", "Active Indicator · Hover Echo", "frosted track"], mount: `${frostTrack} glassTabs(nav, { items: ':scope > a', color: 'primary' })`, Demo: NavbarDemo },
      { name: "Tabs", plate: "rays", label: ["Tabs > TabsList > Trigger + Content", "arrows · Home · End", "frosted track"], mount: `${frostTrack} glassTabs(tabsList, { follow: true, items: ':scope > [role="tab"]', color: 'primary' })`, Demo: TabsDemo },
      { name: "Segmented control", plate: "target", label: ["ToggleGroup > Toggle[aria-pressed]", "single choice · arrows", "frosted track"], mount: `${frostTrack} glassTabs(toggleGroup, { follow: true, items: ':scope > [data-slot="toggle-group-item"]', color: 'primary' })`, Demo: SegmentedDemo },
      { name: "Sidebar", plate: "photo", label: ["aside > nav > a (ghost button)", "rounded 19 · frost · elastic"], mount: "mountGlass(sidebar, { geometry: { type: 'rounded', radius: 19 }, material: 'frost', elastic: true })", Demo: SidebarDemo },
      { name: "Menubar", plate: "rays", label: ["Menubar > Menu > Trigger + Content", "pill · frost · elastic", "arrows · Escape"], mount: "mountGlass(menubar, { geometry: 'pill', material: 'frost', elastic: true })", Demo: MenubarDemo },
    ],
  },
  {
    id: "inputs",
    name: "Inputs",
    recipes: [
      { name: "Switch", plate: "rays", label: ["Label + Switch (shadcn)", "pill thumb · clear · elastic", "Space"], mount: "mountGlass(thumb, { geometry: 'pill', elastic: true, dynamic: true, material: 'clear' })", Demo: SwitchDemo },
      { name: "Horizontal slider", plate: "target", label: ["Slider (shadcn)", "pill thumb · clear · elastic", "arrows · Home · End"], mount: "mountGlass(thumb, { geometry: 'pill', elastic: true, dynamic: true, material: 'clear' })", Demo: SliderDemo },
      { name: "Vertical slider", plate: "rays", label: ["Slider orientation=vertical", "pill thumb · clear · elastic", "arrows · Home · End"], mount: "mountGlass(thumb, { geometry: 'pill', elastic: true, dynamic: true, material: 'clear' })", Demo: VerticalSliderDemo },
      { name: "Input", plate: "target", label: ["InputGroup > Label + InputGroupInput", "rounded 14 · frost · elastic"], mount: "mountGlass(group, { geometry: { type: 'rounded', radius: 14 }, material: 'frost', elastic: true })", Demo: InputDemo },
      { name: "Searchbox", plate: "rays", label: ["form[role=search] > InputGroup + submit", "pill · frost · elastic"], mount: "mountGlass(group, { geometry: 'pill', material: 'frost', elastic: true })", Demo: SearchboxDemo },
    ],
  },
  {
    id: "surfaces",
    name: "Surfaces",
    recipes: [
      { name: "Card", plate: "target", label: ["Card > CardHeader + CardTitle", "rounded 19 · frost · elastic"], mount: "mountGlass(card, { geometry: { type: 'rounded', radius: 19 }, material: 'frost', elastic: true })", Demo: CardDemo },
      { name: "Panel", plate: "photo", label: ["Card[role=region] + aria-labelledby", "rounded 22 · frost · elastic"], mount: "mountGlass(panel, { geometry: { type: 'rounded', radius: 22 }, material: 'frost', elastic: true })", Demo: PanelDemo },
      { name: "Badge", plate: "photo", label: ["Badge (shadcn)", "pill · semantic colour · tint 0.9"], mount: "mountGlass(badge, { geometry: 'pill', color: badge.dataset.color, tint: 0.9, ink: 'theme' })", Demo: BadgeDemo },
    ],
  },
  {
    id: "overlays",
    name: "Overlays",
    recipes: [
      { name: "Dropdown", plate: "target", label: ["DropdownMenu > Content > Group > Item", "rounded 16 · frost", "arrows · typeahead · Escape"], mount: "mountGlass(menu, { geometry: { type: 'rounded', radius: 16 }, material: 'frost' })", Demo: DropdownDemo },
      { name: "Popover", plate: "rays", label: ["Popover > Trigger + Content", "rounded 16 · frost", "light dismiss · Escape"], mount: "mountGlass(popover, { geometry: { type: 'rounded', radius: 16 }, material: 'frost' })", Demo: PopoverDemo },
      { name: "Tooltip", plate: "target", label: ["Tooltip > Trigger + Content", "rounded 10 · frost", "focus · hover · Escape"], mount: "mountGlass(tooltip, { geometry: { type: 'rounded', radius: 10 }, material: 'frost' })", Demo: TooltipDemo },
      { name: "Modal", plate: "photo", label: ["Dialog > Content + Title + Close", "rounded 22 · frost · elastic", "focus trap · Escape"], mount: "mountGlass(dialog, { geometry: { type: 'rounded', radius: 22 }, material: 'frost', elastic: true })", Demo: ModalDemo },
      { name: "Toast", plate: "rays", label: ["ToastProvider > Viewport > Toast", "rounded 16 · frost", "swipe · close"], mount: "mountGlass(toast, { geometry: { type: 'rounded', radius: 16 }, material: 'frost' })", Demo: ToastDemo },
    ],
  },
  {
    id: "motion-and-shape",
    name: "Motion and shape",
    recipes: [
      { name: "Lens", plate: "waves", allowOvershoot: true, label: ["focusable div", "circle · wide lens", "drag · arrows"], mount: "glassDraggable(lens, { geometry: 'circle', material: { preset: 'lens', zoom: 0.7, profile: 'concave', bezel: 96, thickness: 48, index: 2, refraction: 1.5 }, bounds: lens.parentElement })", Demo: LensDemo },
      { name: "Draggable", plate: "rays", allowOvershoot: true, label: ["div[role=button][tabindex=0]", "pill · frost · inertia", "drag · arrows"], mount: "glassDraggable(handle, { material: 'frost', bounds: handle.parentElement })", Demo: DraggableDemo },
      { name: "Morphing", plate: "target", label: ["details + summary", "rounded · primary · spring"], mount: "const morph = glassMorph(summary, { color: 'primary', tint: 0.85, ink: 'theme' }); morph.to({ width: 240, height: 130, radius: 20 })", Demo: MorphDemo },
      { name: "Fusion", plate: "rays", allowOvershoot: true, label: ["buttons in a group", "smooth union · draggable members"], mount: "const group = glassGroup(row, { members: ':scope > button', smoothness: 22, color: 'primary', tint: 0.6, ink: 'theme' }); for (const b of buttons) glassDraggable(b, { glass: false, bounds: row, onMove: group.refreshNow })", Demo: FusionDemo },
      { name: "Dock", plate: "rays", label: ["nav > button", "smooth union"], mount: "glassGroup(dock, { members: ':scope > button', smoothness: 14 })", Demo: DockDemo },
      { name: "Custom shape", plate: "photo", label: ["decorative div[role=img]", "path · evenodd"], mount: "mountGlass(el, { geometry: { type: 'path', fillRule: 'evenodd', d } })", Demo: CustomShapeDemo },
    ],
  },
];
