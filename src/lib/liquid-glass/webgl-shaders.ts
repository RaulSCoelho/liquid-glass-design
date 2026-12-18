// GLSL for the GPU scene backend: the same analytic union field and optics tables as the map generator.
export const MAX_SHAPES = 32;

export const vertex = `#version 300 es
in vec2 a;
out vec2 v;
void main(){ v = a * .5 + .5; gl_Position = vec4(a, 0., 1.); }`;

export const fragment = `#version 300 es
precision highp float;
in vec2 v;
out vec4 o;
uniform sampler2D source;
uniform sampler2D lut;          // row 0: Snell offsets, row 1: lateral normal, 513 entries
uniform vec2 size;              // surface CSS px
uniform vec2 dpr;               // device px per CSS px (x, y)
uniform vec4 shapes[${MAX_SHAPES}]; // x, y, w, h in surface CSS px
uniform float radii[${MAX_SHAPES}];
uniform int count;
uniform float smoothness, bezel, refraction, zoom, fringe;
uniform vec2 light;
uniform float fresnel, specular, saturation, blur, brightness, contrast;
uniform vec3 transmit;
uniform vec4 glaze;             // rgb + alpha, composited after refraction like the CSS tint
uniform mat3 toSource;          // surface CSS px -> source texture uv
uniform float sourceScale;      // source texels per CSS px (for blur level)

vec3 box(vec4 s, float r, vec2 p){
  vec2 h = s.zw * .5, q0 = p - s.xy - h;
  vec2 q = abs(q0) - h + r, sg = vec2(q0.x < 0. ? -1. : 1., q0.y < 0. ? -1. : 1.);
  if (q.x > 0. && q.y > 0.) { float l = length(q); return vec3(r - l, -sg * q / l); }
  float d = r - max(q.x, q.y);
  if (q.x > 0. || q.y > 0.) return vec3(d, q.x > 0. ? -sg.x : 0., q.y > 0. ? -sg.y : 0.);
  float b = clamp(.5 + (q.x - q.y) / .8, 0., 1.);
  return vec3(d, -sg.x * b, -sg.y * (1. - b));
}
vec3 field(vec2 p){
  vec3 f = box(shapes[0], radii[0], p);
  for (int i = 1; i < ${MAX_SHAPES}; i++) {
    if (i >= count) break;
    vec3 g = box(shapes[i], radii[i], p);
    float h = smoothness > 0. ? max(smoothness - abs(f.x - g.x), 0.) / smoothness : 0.;
    vec2 w = f.x >= g.x ? vec2(1. - h * .5, h * .5) : vec2(h * .5, 1. - h * .5);
    f = vec3(max(f.x, g.x) + h * h * smoothness * .25, w.x * f.yz + w.y * g.yz);
  }
  return f;
}
float table(int row, float u){
  float x = clamp(u, 0., 1.) * 512.;
  int i = int(floor(x));
  float a = texelFetch(lut, ivec2(i, row), 0).r, b = texelFetch(lut, ivec2(min(i + 1, 512), row), 0).r;
  return mix(a, b, x - float(i));
}
vec3 sampleAt(vec2 p){
  vec2 uv = (toSource * vec3(p, 1.)).xy;
  float level = blur > 0. ? log2(max(1., blur * 2.5 * sourceScale)) : 0.;
  return textureLod(source, uv, level).rgb;
}
void main(){
  vec2 p = vec2(v.x, 1. - v.y) * size;
  vec3 f = field(p);
  float d = f.x, coverage = clamp(.5 + d * max(dpr.x, dpr.y), 0., 1.);
  if (coverage <= 0.) { o = vec4(0.); return; }
  float norm = length(f.yz);
  vec2 n = norm > 1e-5 ? f.yz / norm : vec2(0.);
  float edge = clamp(2. + 2. * d / fringe, 0., 1.);
  float confidence = clamp(norm, 0., 1.) * edge;
  float u = clamp(d / bezel, 0., 1.);
  // zoomFactor in the maps: below 1 the field widens only as far as the shape reaches.
  float r = length(p - size * .5), t = min(1., r / max(1e-5, r + max(d, 0.)));
  float zoomTerm = zoom >= 1. ? (1. / zoom - 1.) * min(1., 2. * u) : 1. / (zoom + (1. - zoom) * t) - 1.;
  vec2 offset = clamp(n * table(0, u) * confidence + (p - size * .5) * zoomTerm, -64., 64.);
  vec3 c = sampleAt(p + offset * refraction);
  float l = dot(c, vec3(.213, .715, .072));
  c = mix(vec3(l), c, saturation);
  c = (c - .5) * contrast + .5;
  c *= brightness * transmit;
  c = mix(c, glaze.rgb, glaze.a);
  float lateral = table(1, u);
  float directional = clamp(dot(n, light) * lateral, 0., 1.);
  float falloff = min(1., directional / .15);
  float lobe = pow(directional, .65) * falloff * falloff * (3. - 2. * falloff);
  float rim = min(1., confidence * abs(lateral) * (1. - u) * (.12 + .88 * lobe + fresnel * .9 * (1. - u) * (1. - u)));
  c = mix(c, vec3(1.), rim * specular);
  o = vec4(clamp(c, 0., 1.) * coverage, coverage);
}`;
