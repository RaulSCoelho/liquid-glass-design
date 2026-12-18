import type { Metadata } from "next";
import Link from "next/link";
import { DocPage } from "@/components/composites/docs/doc-page";
import { ReportTable } from "@/components/composites/layout-blocks";

export const metadata: Metadata = { title: "Optics and geometry" };

const profiles: React.ReactNode[][] = [
  ["circle", "F₂", "F₂′", "Convex arc, steeper transition"],
  ["squircle", "F₄", "F₄′", "Convex, with a smoother transition into the flat zone"],
  ["concave", "1 − F₄", "−F₄′", "Samples outward of the outline"],
  ["lip", "F₄ + s(1−2F₄)", "(1−2s)F₄′ + s′(1−2F₄)", "Mix of positive and negative slopes"],
].map(([profile, f, derivative, effect]) => [<code key="p">{profile}</code>, f, derivative, effect]);

export default function OpticsAndGeometry() {
  return (
    <DocPage
      href="/docs/optics-and-geometry/"
      title="Optics and geometry"
      lede="How the engine derives the sampling field from Snell’s law and the real outline, and how it encodes it into displacement and highlight maps."
      toc={[
        { id: "basis", label: "Basis and conventions" },
        { id: "profiles", label: "Profiles and derivatives" },
        { id: "rays", label: "Ray and sampling direction" },
        { id: "distance", label: "Outline distance" },
        { id: "encoding", label: "Encoding and composition" },
        { id: "extensions", label: "Analytic extensions" },
      ]}
    >
      <h2 id="basis">Basis and conventions</h2>
      <p>
        Kube’s article builds the effect in four steps: height profile, Snell on a radial slice, displacement map and bezel highlight. The assumptions are orthogonal rays pointing at the background, air with index 1, a material with index equal to or greater than 1, one refracting interface, a 2D surface parallel to the scene and no perspective. It is a single-interface lens approximation. The second interface, physical occlusion, chromatic dispersion, environment reflections and total internal reflection are outside this model. <a href="https://kube.io/blog/liquid-glass-css-svg/">Base article</a>
      </p>
      <p>
        Use x to the right, y downward, z positive from the scene toward the viewer, and lengths in CSS px. The signed distance d is positive inside. g = ∇d points inward, when well defined. B is the effective bezel width. u = clamp(d/B, 0, 1). The height that sets the slope is H f(u), with H the vertical relief in CSS px. The distance to the plane where we sample is D, the effective optical thickness in px. Separating H and D is an engineering extension that tunes curvature and path independently. A model that needs a variable path can define D(u) once in the material and recompute the matching table.
      </p>

      <h2 id="profiles">Profiles and derivatives</h2>
      <p>
        For p = 2 or 4, the base is Fₚ(u) = [1 − (1 − u)ᵖ]^(1/p). Its derivative is (1 − u)^(p−1) [1 − (1 − u)ᵖ]^(1/p−1).
      </p>
      <ReportTable head={["Profile", "f(u)", "Derivative", "Effect"]} rows={profiles} />
      <p>
        s(u) = 6u⁵ − 15u⁴ + 10u³ and s′(u) = 30u²(u−1)². Evaluate the derivative only inside the domain, and clamp u to at least 0.001 near the singularity. In the flat zone, u = 1, the slope is zero. The cross-section profile and the squircle silhouette are independent. The reference’s silhouette is a normalized Bézier approximation, distinct from the exact superellipse.
      </p>

      <h2 id="rays">Ray and sampling direction</h2>
      <p>
        The slope m = H f′(u)/B is unitless. The surface normal is normalize(−m ĝx, −m ĝy, 1), with ĝ = g/|g|. On the normal’s slice, use signed angles in radians: incidence i = atan(m) and transmission t = asin(clamp((n₁/n₂) sin(i), −1, 1)). The equation is n₁ sin(i) = n₂ sin(t). The ray seen from the destination points to −z, and its lateral direction along ĝ is proportional to sin(i−t). On the plane at depth D, the <b>source offset</b> is ĝ D tan(i−t). On the left convex flank, the sample moves to the right, and a line in the background appears to move the opposite way. With n₂ = n₁, D = 0, zero slope or a degenerate gradient, use zero displacement for the refractive term. An index lower than the surroundings needs handling of impossible transmission and is outside the reference.
      </p>
      <p>
        The scalar tables have 513 entries and linear interpolation in u. Compute the Snell offset and the normal projection once per entry. Texels represent centres. The engine accumulates the lens with centre c as Δzoom = (p−c)(1/Z−1) min(1,2u) for Z &gt; 1, which magnifies. For Z &lt; 1, with t = d/(d + distance to the edge) the position on the ray from the centre to the edge, Δzoom = (p−c)(1/(Z + (1−Z)t) − 1): the centre shows a wider field, like a glass ball, and the sample reaches the edge at t = 1 without leaving the shape, because the backdrop has no pixels beyond the element. This lens is a reusable artistic extension and shares the map with the bezel refraction. Clamp each final component to ±64 CSS px before the artistic gain. Attenuate refraction and highlight where |g| drops, but keep Δzoom: it does not depend on the normal, and dropping the whole texel where |g| ≈ 0 leaves an unzoomed seam along the medial line of elongated shapes. On medial lines and tips the normal may not be unique, so local regularization approximates the transition.
      </p>

      <h2 id="distance">Outline distance</h2>
      <p>
        The geometry returns a normalized SVG path, a fill rule and analytic data when the shape allows it. Normalize a source viewBox first, including translation. Compute distance in CSS px. For the circle, d = r − |p−c| and the unit gradient points to c. The capsule and the uniform-radius rectangle use the field of a central box expanded by radius r. With q = |p−c|−(half dimensions−r), d = r − |max(q,0)| − min(max(qx,qy),0). For mixed radii, find the closest point among the four edges and the admissible projections onto the arcs. The direction of the closest point gives the gradient, signed inward. Radii are reduced proportionally when their sums exceed the sides. Use the browser’s native curve for the clip when it matches the shape. Ellipses use that native clip and a reconstructed field.
      </p>
      <p>
        For general ellipses, Béziers, polygons and shapes with cavities, Path2D and clipPath share the SVG and the fill rule. The supersampled raster uses a three-texel halo. Two separable O(W·H) Euclidean transforms measure up to the inner and outer seeds, with different CSS steps on each axis. Correct the distance by half a texel in full and empty cells, and use alpha coverage in partially filled cells. Apply the separable kernel [1, 4, 6, 4, 1]/16 to the field before deriving with central differences. The filtering acts on the geometry. The vector clip stays on the original silhouette, and the scene only receives the blur set in the material. The field extends about two texels outside to avoid neutral samples at the visible edges.
      </p>
      <p>
        At tips and necks, the nearest neighbour can switch abruptly. Local blending or reduction by the gradient controls the instability in the coincidence zones. A narrow region can stay entirely curved, with no plateau. The reference limits B to half the shorter side. Sharp corners and medial axes have real singularities, even at higher resolution.
      </p>
      <p>
        The domain is a fillable path in the normalized box. Self-intersections follow the fill rule. Details below about two texels can vanish from the field even when the vector clip draws them. Test holes, concavities, mixed radii, extreme proportions and fine details separately. Raise the quality or turn off the optical mode if the silhouette is undersampled. For your own adapters, keep the positive-inside distance convention and define a stable identity for the cache.
      </p>

      <h2 id="encoding">Encoding and composition</h2>
      <p>
        The specification defines an inverse read: dst(x,y) = src(x + S(R−0.5), y + S(G−0.5)). For signed displacements in px, define A = max(|Δx|,|Δy|) over the texels, S = 2A and byte = round(255 clamp(0.5 + Δ/S, 0, 1)). Opaque RGB, no custom colour profile, and <code>color-interpolation-filters=sRGB</code>. The formula accepts image interpolation between texels. The extremes are ±S/2; byte 128 has a +S/510 bias. For A = 10, byte 255 samples +10 px, byte 0 samples −10 px, and 128 samples about +0.039 px. The theoretical maximum quantization error per axis is S/510. For the null field use S = 0. The composition’s saturation must not touch the displacement map. Adjust the gain through the <code>scale</code> attribute, zero included, without rebuilding the PNG. These semantics correct the article’s explanation of scale and 8-bit range. <a href="https://www.w3.org/TR/filter-effects-1/#feDisplacementMapElement">Filter Effects, feDisplacementMap</a>
      </p>
      <p>
        The highlight uses the xy projection of the normal, an azimuth in degrees on the screen plane, lateral magnitude and falloff toward the bezel’s centre. The highlight raises the positive part of the dot product to the power 0.65 and multiplies the result by a smoothstep between 0 and 0.15 to keep the derivative continuous at the light transition. Ambient light accounts for 12% of the bezel. The layer composites white RGB with variable alpha above the refraction and the tint, under the same antialiased clip. For a more realistic volumetric model, consider Fresnel and a half-vector direction in the same engine. Specular opacity, light direction, scale and tint are independent controls.
      </p>

      <h2 id="extensions">Analytic extensions</h2>
      <ul>
        <li>
          <b>Smooth union</b> (<code>{"type: 'union'"}</code>): a polynomial smooth maximum of rounded boxes, analytic gradient and a coverage mask from the same field for the clip. Details and limits in <Link href="/docs/motion-and-components/#fusion">Motion and components</Link>.
        </li>
        <li>
          <b>Elastic nine-slice</b> (<code>elastic: true</code>): beyond <code>max(radius, bezel) + 2</code> px the sampling is invariant along the straight edges; a canonical <code>2·cap + 4</code> map covers any larger size. See <Link href="/docs/motion-and-components/#elastic">Motion and components</Link>.
        </li>
        <li>
          <b>Dispersion, fresnel, brightness and contrast</b>: optional terms, neutral by default, described in <Link href="/docs/api/#parameters">API and parameters</Link>.
        </li>
      </ul>
    </DocPage>
  );
}
