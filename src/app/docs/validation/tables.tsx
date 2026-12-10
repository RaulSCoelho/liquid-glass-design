import Link from "next/link";

// Table rows for the Validation page, translated from references/validacao.md.

export const checks: React.ReactNode[][] = [
  ["Units (14)", <code key="c">node --test scripts/optics.test.mjs scripts/features.test.mjs</code>, "14/14: exact springs against RK4 in the three regimes, frame-rate independence 30–144 Hz, stretch with preserved area, union gradient against finite differences, elastic plan, colour resolution, PNG decoder"],
  ["Features (Chromium + WebKit)", <code key="c">node scripts/feature-check.mjs [chrome] [dir]</code>, "colour/elastic/dispersion with 0 builds; fusion; scene with refraction and 0 drift on scroll (Blink and WebKit); tabs: the echo does not select, touch without hover, keyboard; switch, slider, morph; the motion loop stops; clean teardown"],
  ["GPU (Chromium + WebKit)", <code key="c">node scripts/gpu-check.mjs [chrome] [dir]</code>, "SVG×GPU parity 2.18% (Blink) and 2.46% (WebKit); refraction 1114/1108 px; live fusion with 0 builds; context loss and restore; teardown with no surfaces/textures left"],
  ["Pages (Chromium + WebKit)", <code key="c">node scripts/pages-check.mjs [chrome] [dir]</code>, "36 surfaces in the recipes without errors; colour 0 builds; tabs, menubar and dropdown by keyboard; toast; playground with identical export/import, switching backgrounds/backends/comparisons and 60 surfaces"],
  ["Baseline preserved", <><code>scripts/benchmark.mjs</code> + <code>compare-pixels.mjs</code></>, <>see <Link href="/performance/">Performance</Link>: 23/24 identical, the remaining one equal to a run of the baseline itself</>],
];

export const acceptance: React.ReactNode[][] = [
  ["1. Create a button", "A request without details reaches the shared primitive; the native button stays operable."],
  ["2. Add a card", "Same module and a single material definition; independent dimensions and semantics."],
  ["3. SVG shape", "Same core; irregular path, cavity, fill rule and clip visible."],
  ["4. Change a global default", "Change one central entry and show the consumers updated; instance gain does not regenerate maps."],
  ["5. New material", "Combine it with two shapes without a new filter or formula."],
  ["6. Twenty surfaces", "Unique IDs, cache limits, key reuse, resize and defs cleanup."],
  ["7. Incompatible target", "Capability off, a real failure or an active preference keeps the content and the fallback."],
  ["8. Five old implementations", "Conceptual: inventory the five, choose the primitive, connect the authorized consumers, migrate incrementally and keep the contracts. Needs an extra exercise in legacy code for practical validation."],
];

export const matrix: React.ReactNode[][] = [
  ["Kube’s refraction", "Snell, orthogonal incidence, four sections", "optics.mjs", "Core: neutral rays, signs, formula and derivatives"],
  ["Profile and radial field simulators", "Flattening, interpolation, sample sign", "optics.mjs / maps.mjs", "Core and gain comparison on the bezel"],
  ["Displacement and playground", "RG quantization; semantics corrected by the W3C", "optics.mjs, SVG filter", "Core and pixel comparison without changing tint"],
  ["Highlight and composition", "Local normal, directional light, separate content", "maps.mjs, highlight layer", "Map test, gallery and focus"],
  ["Magnifier, search, switch, slider", "Lens, blur, lip and control composition", "Profiles, recipes and gallery", "Core for lip; native controls and gallery"],
  ["Music player panel", "Blur, transparency, a panel with several elements", "frost and integration", "Gallery; progressive blur stays an optional strategy, music catalogue outside the effect"],
  ["Conclusion: compatibility and costly resize", "Verified backdrop, fallback, LRU and resize", "Engine and CSS", "CDP test of fallback, resize, churn and preferences"],
  ["Generalizing the circle", "Anisotropic EDT, path and clips", "geometry.mjs and maps.mjs", "EDT core and map samples with a cavity"],
  ["Antialiasing", "Analytic SDF, subpixel coverage, field reconstruction, clip and adaptive supersampling", "geometry.mjs, maps.mjs, engine and CSS", "Normals where curve meets edge, highlight test and gallery at four DPRs"],
  ["Scalability", "Partial cache, queues, visual priority and eviction", "resources.mjs, maps.mjs and engine", "Benchmark from 1 to 100 surfaces, memory pressure, remount and cancellation"],
  ["Production", "Themes, semantics, focus, costs, teardown", "CSS, engine and consumers", "Fixture and on-device script"],
  ["Skill activation", "One primitive even for a small request", "SKILL.md and integration", "Short independent trial; broader scenarios are evaluation criteria"],
];

export const diagnosis: React.ReactNode[][] = [
  ["No refraction with positive gain", "Verified backend, decoded map, scale, an ancestor that creates a Backdrop Root, pixel capture."],
  ["Lines shift the wrong way", "Confirm inverse sampling; check the y axis and the inward-positive gradient."],
  ["Half the displacement, or an offset centre", "Check S=2A, sRGB and the tolerance for quantization at 128."],
  ["Empty bands near the outline", "Reduce concavity, gain and blur, or provide a controlled source with overscan."],
  ["Tips and holes do not match", "Fill rule, domain, resolution after the budget and the minimum physical width of the passage."],
  ["Jagged highlight", "Confirm analytic geometry or subpixel coverage, effective grid, clip, extension beyond the edge and DPR. Measure the specular profile with blur fixed."],
  ["A map generated on every hover", "Compare the key; adjust gain or specular without animating shape, relief or dimension."],
  ["The outline cuts focus or text", "Keep the clip on the decorator and focus on the semantic element."],
  ["Blur shows but the full mode fails", "CSS.supports measures syntax. Run a comparison in the real context, examine CSP and keep the fallback."],
];
