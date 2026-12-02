# Rendering thin repeated structures and simple signs (wires, posts, delineators, lettering)

Scope: fence wire and posts over kilometers, delineator and sign posts, retroreflective night look, stroke-font sign text,
all from code (three.js WebGPU + TSL), deterministic, 5120x1440 at 30 deg vertical FOV, eye 1.35 m.
Tags: rendering, anti-aliasing, instancing, LOD, retroreflection, procedural text, night.
Evidence tags: OPENED = we read the page this session; SNIPPET = seen only as a search-result summary; UNVERIFIED = from
memory or inference, not checked against a source. Honest status: this lane had a short budget, so nothing below is OPENED
except where stated. The arithmetic in section 2 is ours and checkable.

## 1. Top findings

1. Thin geometry aliases because coverage per pixel is below one sample. The standard cure is to widen the primitive to
   about 1 px and scale opacity by physical/clamped width (coverage). Emil Persson's "Wire Antialiasing" is in GPU Pro 5
   (pp. 211-218), not GPU Pro 4; demo "Phone wire AA" at https://www.humus.name/index.php?page=3D&ID=89. SNIPPET, via
   https://www.gameenginegems.com/gemsdb/article.php?id=1223 and https://www.oreilly.com/library/view/gpu-pro-5/9781482208641/chapter-52.html
   (listing only; we did not read the chapter text). The coverage-clamp method itself is UNVERIFIED against the chapter.
2. Unigine's forum describes the same idea as a wire material for "antennas, street markings" and contrasts a vertex-shader
   widening with a pixel-shader one. SNIPPET: https://developer.unigine.com/forum/topic/1524-solved-mesh_wire_base-material/
3. Persson's "Graphics Gems for Games" talk also covers thin-object AA. SNIPPET (title seen only):
   https://www.humus.name/Articles/Persson_GraphicsGemsForGames.pdf
4. Our own numbers (section 2): one pixel is 0.0208 deg = 0.36 mm per meter of range. A 3 mm wire is under 1 px past
   ~8 m, so almost every fence wire we ever draw is sub-pixel and needs the coverage trick or it crawls.
5. Retroreflection is geometry, not shading: return depends on the observation angle (source, sign, eye) and the entrance
   angle (light vs. sign normal). RA is in cd/lux/m^2; standard test is -4 deg entrance and 0.2 deg observation (FTMS 370).
   SNIPPET: https://rosap.ntl.bts.gov/view/dot/19562/dot_19562_DS1.pdf (VDOT work-zone study; patents repeat it).
6. RA falls with observation angle and with entrance angle, by sheeting type; large-vehicle drivers sit higher and so see
   larger observation angles. SNIPPET, same VDOT source. Fine shape of the falloff curve: UNVERIFIED (we fit our own).
7. Hershey fonts (c. 1967, Dr. A. V. Hershey, Naval Weapons Laboratory) are straight-segment stroke glyphs; the
   Ghostscript docs say the data is public domain, and one search result warns the NTIS-format file is not.
   SNIPPET: https://web.mit.edu/ghostscript/src/gs6.01/doc/Hershey.htm,
   format notes https://users.cecs.anu.edu.au/~chen/teaching/Robotics_ENGN4627_2005/laboratory/Hershey_Vector_Font.htm,
   https://solhsa.com/hershey/index.html. Read the license text before copying any data table.
8. We do not need the Hershey data at all. Highway signs use a few dozen glyphs (digits, a few letters); we can author them
   ourselves as 2-6 segments each (original work, no license question). Recommended.
9. MSDF needs an atlas generated from a font file, so it conflicts with "no files". It can be baked at startup from
   our own segment glyphs, but for a handful of glyphs a direct segment-distance shader is simpler and sharper. UNVERIFIED
   claim about cost; measure.
10. Roadside LOD in racing games (Forza, GT) is UNVERIFIED here: we found no primary source. Treat as folklore: instanced
   posts in distance bands, with cheaper wires beyond a cutoff. We rely on our own derivation instead.
11. Shadertoy stroke-font and line-distance examples exist but are CC BY-NC-SA. Ideas only: distance to a segment is
   `length(p-a - clamp(dot(p-a,b-a)/dot(b-a,b-a),0,1)*(b-a))`, textbook geometry, not anyone's code.

## 2. Techniques

Pixel budget (our arithmetic). Angular pixel = 30 deg / 1440 = 0.0208 deg = 3.64e-4 rad. Footprint = 3.64e-4 * d meters.
| Object | Size | 1 px wide at | Coverage at 100 m |
|---|---|---|---|
| Barbed wire | 2.5 mm | 6.9 m | 7% |
| Smooth/high-tensile wire | 3-4 mm | 8-11 m | 8-11% |
| Wood post | 120 mm wide | 330 m | 100% (3.3 px) |
| Delineator post | 80 mm wide | 220 m | 100% (2.2 px) |
| Sign text, 150 mm cap | 8 px cap height at 51 m | | 2.9 px cap: unreadable |
| Sign text, 300 mm cap | 8 px cap at 103 m | | 5.8 px: marginal |
Rule of thumb: legible needs about 8 px cap height; 6 px is a gestalt of "text", below 4 px is a gray bar.

Wires. Ribbon (camera-facing in the cross-section plane) from post to post along a catenary-ish sag; width in clip space
w = max(physical, 1.0 px * footprint); alpha = physical/w (coverage). Smoothstep the ribbon edge over ~1 px so the edge
itself is filtered. At alpha under ~0.08 the wire is invisible in practice; fade to zero by about 0.04 and drop the draw.
Where several wires stack (4 strands over 0.8 m), they merge below ~2 px spacing (0.2 m apart: 550 m): swap to one
"band" ribbon with a gray-brown alpha equal to the summed coverage, and drop that at about 1.2 km. Caveat: alpha
ribbons need sorted or additive-friendly blending; use premultiplied alpha, no depth write, and depth test against terrain.
Another route is alpha-to-coverage under MSAA, but quantization (4 levels) will flicker; we prefer plain blend.

Posts. Pure function of position: index i = floor(s/spacing) along the road arc length s, post at s_i = i*spacing,
height/lean/rust jitter = hash(i, fenceId). A fixed ring of N instances is bound to the camera: instance k draws
index i0 + k with i0 = floor(s_cam/spacing) - N/2, so the set slides without any buffer update beyond a uniform.
N = range/spacing: 1.2 km at 4 m = 300 posts per side, trivial. Past ~300 m a post is 3 px wide, past ~1 km the
tops are 3 px tall: fade by width coverage the same way as wires (min 1 px, alpha = coverage) rather than popping. Far
fence line (beyond ~1.2 km) becomes one tinted strip in the ground/farmyard layer, with brightness from the same colors.

Retroreflectors. Delineator and sign sheeting return light toward the source. Our source is the car's headlights, near the
eye: observation angle alpha = angle between (headlight->point) and (eye->point). With headlight 0.6 m from the eye
(lateral) and the same height assumption, alpha = atan(0.6/d): 100 m = 0.34 deg, 50 m = 0.69 deg, 200 m = 0.17 deg.
That is why delineators look brightest far away and "pop" out of the dark: both RA and the inverse-square fall off
together. The entrance angle is between the headlight ray and the face normal; posts beside a straight road see about
80 deg at long range, where sheeting RA is small, which is exactly why real delineators are angled/cant-mounted. We model it.

Text. Per glyph, a fixed set of segments in a unit box; fragment shader takes the sign-local UV, finds the glyph cell,
loops over <= 6 segments, d = min distance, ink = smoothstep(w+aa, w-aa, d) with aa = fwidth(d)*0.5 and
stroke half-width w. Prefilter: when stroke width in pixels (w/fwidth) drops under 1, fade ink toward its average
coverage (inkMean = strokeArea fraction, about 0.18 for sans text) instead of aliasing. That makes distant text a smooth
gray-on-sign tone with no shimmer. Mipmap-style fade by pixel size, not by distance, so large signs hold longer.

## 3. Recipe

```
// constants (ours)
PX = 3.64e-4                      // rad per pixel
footprint(d) = PX * d             // meters per pixel at range d

// ---- wires (vertex + fragment) ----
for each span a->b (post to post), sag s = 0.04 * L^2 / 100 (tune), tangent t, point p(u) = lerp(a,b,u) - up*sag(u)
  view = normalize(p - camPos);  side = normalize(cross(t, view))     // ribbon faces camera
  d = length(p - camPos);  fp = footprint(d)
  wide = max(wirePhysical, 1.0 * fp)                                 // clamp to ~1 px
  vertex = p +/- side * wide/2
  vAlpha = wirePhysical / wide                                       // coverage
fragment:
  edge = 1 - abs(vAcross)                    // -1..1 across the ribbon
  a = smoothstep(0, 1.0/ (wide/fp * 0.5 + 1e-3), edge) * vAlpha  // ~1 px soft edge
  if (vAlpha < 0.04) a *= vAlpha/0.04        // fade out, discard at ~0
  out = vec4(wireColor * lightTerm * a, a)   // premultiplied, no depth write, depth test on

// ---- posts (pure function of position) ----
i0 = floor(sCam / spacing) - N/2
for k in 0..N-1:  i = i0 + k;  s = i*spacing
  pos = roadPoint(s) + offset(i);  h = H*(0.9+0.2*hash(i));  lean = hash2(i)*0.04
  w = max(postW, fp(d));  cover = postW/w;  alpha = cover (only <1 past ~330 m)
  instanceMatrix computed in vertex stage from i (no CPU upload); N set from range/spacing

// ---- retroreflector (night, headlights = camera-attached) ----
// headlight pos = camPos + HL_OFFSET (left/right ~0.6 m, 0.65 m height drop), dir = camForwardHorizontal
L = normalize(HL - P);  V = normalize(camPos - P);  N = faceNormal
alpha = acos(dot(L, V))                         // observation angle
cosI = max(dot(N, L), 0)                         // entrance
RA = RA0 * exp(-alpha / 0.35deg) * pow(cosI, 1.5) + RAfloor   // fit; RA0 ~ 300-500 cd/lux/m^2 for prismatic (UNVERIFIED)
beam = spotlight(HL, dir, cone)                   // headlight cone and cutoff
E = beam * cosI / dot(P-HL, P-HL)                 // illuminance (lux per unit lamp intensity)
Lout = RA * E * lampIntensity                     // add as emissive, bypass sun/sky model
// delineator color: amber/white/red by side/lane; sign text = white legend on green/ other

// ---- text (fragment) ----
uv = signUV * glyphScale; cell = floor(uv); f = fract(uv)
glyph = textBuffer[cell]                          // code -> const segment arrays in TSL
d = 1e9;  for seg in glyph: d = min(d, segDist(f, seg.a, seg.b))
px = fwidth(uv.y)                                 // glyph-space pixel size
w = strokeHalf(~0.07); aa = 0.5 * px
ink = smoothstep(w + aa, w - aa, d)
fade = smoothstep(0.7, 1.4, 2.0*w/px)           // stroke width in px
inkOut = mix(inkMean, ink, fade)                 // inkMean ~0.18 (precomputed per glyph)
color = mix(signBg, legend, inkOut)
```

## 4. Open questions

- Retroreflection numbers: RA0, the decay constant, and entrance-angle exponent are our guesses. A real table (ASTM D4956
  Type III/IV/IX minimums) would let us fit; none OPENED yet.
- Human headlight beam shape: low-beam cutoff, and whether to model the left/right lamps separately (two observation
  angles, doubling the cost of an already tiny term) or one lamp at the car center.
- Whether alpha ribbons for 8 wires x 2 sides x 1.2 km stay inside the budget under TSL's node pipeline; needs a
  measurement (draw count, overdraw), not a guess. Compare a single merged strip as the baseline.
- Does temporal AA exist in our pipeline? If yes, thin geometry still needs the width clamp (TAA cannot recover
  sub-pixel coverage reliably) but the 1 px floor can be softened a bit. UNVERIFIED.
- Hershey data: not needed if we author our own glyph segments (recommended); if we do use the data, confirm the
  license of the specific file and keep an attribution note.
- Forza/GT/Far Cry/Ghost Recon roadside and fence practice: no primary source found in this pass; would need a GDC/
  Digital Foundry search to cite anything beyond folklore.
