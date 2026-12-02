# 05. Wind fields, blade response, and canopy-wave physics

Lane 5 of the grass-wind research. Scope: how games build wind and blade response, cheap simulated wind, the physics of honami (waves in grass and crop fields), and how to turn that physics into a cheap model.

Conventions: every claim carries a URL that was opened in this session. "UNVERIFIED" marks anything from memory or inference that no opened source confirms. Trust tiers: **A** = peer-reviewed or primary author/vendor documentation, **B** = conference talk write-up, maintainer docs, or credible trade press, **C** = community or blog. Where a PDF was fetched, numbers were read from the extracted text, not from the abstract.

Not reachable in this session: Ghost of Tsushima GDC slides (gdcvault returned the wrong page and the talks are gated), Raupach, Finnigan & Brunet 1996 full text, Finnigan 1979 and Finnigan 2000 full text, Breath of the Wild (no technical source exists in what we found). Numbers from those papers are quoted only as secondhand through papers we did read, and labeled so.

---

## 1. Top findings

1. **The visible wave is a forced, plant-tuned pattern, not a free wind wave.** In Py et al.'s field data on wheat, the pattern moved at 3.1 m/s with a 1.4 m wavelength at 2.2 Hz; the frequency sits at the plant's own natural frequency (alfalfa about 1.05 Hz, wheat about 2.5 Hz). Wavelength is just phase speed divided by that frequency. Source: [Py et al. 2006 (PDF)](https://yakari.polytechnique.fr/Django-pub/documents/py2006rp-1pp.pdf).
2. **The pattern travels faster than the wind at canopy top.** Phase velocity of crop waves is about 1.4 Uh in the Dupont LES (2.0 Uh at the lowest wind), and Finnigan's wheat measurement gave 1.6 Uh; canopy-top eddies convect at about 1.55 to 1.8 Uh. Uh is the mean wind speed at the top of the canopy, not the 10 m wind. Source: [Dupont et al. 2010 (PDF)](https://yakari.polytechnique.fr/Django-pub/documents/duponts2010rp-1pp.pdf).
3. **Wavelength grows with wind speed; frequency does not.** Dupont's LES and Py's data agree: at a fixed plant type the frequency stays near f0 and the wavelength stretches as the gust convects faster. So one rule covers everything: `lambda = c / f0`, with `c = 1.4 to 2.0 * Uh`. Same source.
4. **Stiffer plants give shorter waves.** At the same wind speed, alfalfa waves (f0 about 1 Hz) were two to three times longer than wheat waves (f0 about 2.5 Hz). Source: Py et al. 2006, linked above. For us: per-species stiffness is the knob that sets the wavelength of the visible pattern.
5. **The underlying gust structures scale with canopy height, not with wind speed.** The canopy-top vertical-velocity spectrum peaks near 4h (3.5h plus or minus 0.4h by Taylor's hypothesis), independent of wind speed, with f*h/Uh about 0.45. For a 0.7 m canopy that is only 2.5 to 3 m between gust cores. Source: Dupont et al. 2010. The big gust cells you see rolling across a prairie (tens to hundreds of meters) are a separate, larger boundary-layer scale; no source we opened gives numbers for that scale (UNVERIFIED, see open questions).
6. **The mixing-layer analogy is the right mental model for gusts, but the plant is not passive.** The shear instability at canopy top creates vortices that sweep downward; Ghisalberti and Nepf found the plant motion (monami, the underwater honami) is a forced response at the vortex frequency, well below the plant's own natural frequency in their aquatic case. In air the story is contested: Py predicts frequency lock-in, while the Dupont LES found none and called crop motion "passive." Either way the usable result is the same `c`, `f`, `lambda` triple above. Sources: [Ghisalberti and Nepf 2002](https://pangea.stanford.edu/research/Oceans/GES205/Ghisalberti_JPR_Mixing%20layers%20and%20coherent%20structures%20in%20vegetated%20aquatic%20flows.pdf) and Dupont 2010.
7. **Crop motion does not feed back on the wind.** Dupont reports the effect of plant motion on the wind is negligible at current wind speeds. So a one-way coupling (wind field drives blades; blades never alter wind) is physically defensible, and matches our "fields, not agents" rule. Source: Dupont et al. 2010 abstract and discussion.
8. **Game practice converges on: one shared wind vector, two noise scales, per-blade spring response, trample as a decaying displacement.** Ghost of Tsushima uses a big noise pattern scrolling with the wind plus a smaller scrolling texture for grass detail, shares the coarse layer with trees and bushes, and uses a damped wave so trampled grass springs back. Source: [PlayStation Blog, GoT VFX](https://blog.playstation.com/?p=345372). Its wind-vorticle system adds local gusts on top: [Game Developer, vorticles](https://gamedeveloper.com/design/using-vorticles-to-simulate-wind-in-i-ghost-of-tsushima-i-).
9. **A cheap simulated grid is viable but earns little over noise for a sea of gold.** A 128x128 FFT-derived wind-strength map was the smallest acceptable resolution in one Godot test and cost about 14% frame rate against trig waves (partly due to a CPU readback our WebGPU stack avoids). It looks like varied pockets of wind rather than one repeated gust. Source: [Ruby-Dragon FFT grass](https://ruby-dragon.github.io/FFT-Grass-Animation). Stam's stable fluids is about 100 lines of C and unconditionally stable, so a camera-centered 2D grid is cheap, but it is more machinery than the visual cue needs.
10. **Curl noise gives incompressible-looking swirl for almost free, and it can be made to respect obstacles.** Velocity is the curl of a scalar potential built from Perlin noise, so divergence is exactly zero; modulating the potential by a ramp of distance to solid boundaries gives no-through-flow. It is the standard cheap way to add turbulence on top of a mean wind. Source: [Bridson et al. 2007](https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph2007-curlnoise.pdf).

---

## 2. Per-source notes

### 2.1 Game and engine wind systems

**GPU Gems 3, ch. 16: "Vegetation Procedural Animation and Shading in Crysis"** (Tiago Sousa, 2007). https://developer.nvidia.com/gpugems/GPUGems3/gpugems3_ch16.html. Type: book chapter. Tier A.
- Splits animation into **main bending** (whole plant leans along the wind) and **detail bending** (leaf and edge flutter).
- Wind is a per-instance world-space vector, the sum of nearby wind sources treated like lights (direction plus attenuation); each instance has its own stiffness, and wind strength decays when no source reaches it. Wind variation is computed on the CPU.
- Main bending offsets vertex xy along the wind xy, scaled by vertex height times a bend scale, then renormalizes to the original distance from the center so the motion is spherically limited and the plant does not stretch.
- Detail bending reads vertex color: red is edge stiffness, green is per-leaf phase offset, blue is overall leaf stiffness, alpha is baked AO.
- Waves: triangle wave `abs(frac(x + 0.5) * 2 - 1)`; smooth curve `x*x*(3 - 2x)`; smoothed triangle wave is the smooth curve applied to the triangle wave. Four wave frequencies reported to work well: **1.975, 0.793, 0.375, 0.193**. Phases come from object position, branch, and vertex terms.
- Adopt: the main/detail split, the smoothed triangle wave (gives a sharper, more natural sway than a sine), and incommensurate frequencies to avoid visible repetition. For grass, "detail" is blade-tip flutter and "main" is the field-scale lean.

**GPU Gems 3, ch. 6: "GPU-Generated Procedural Wind Animations for Trees"** (authors not shown on the page we read), 2007. https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-6-gpu-generated-procedural-wind-animations-trees. Type: book chapter. Tier A.
- Wind is a 2D vector field over terrain: a global wind plus sparse analytic wind primitives (repulsion, vorticity) and optional small vector grids; each primitive is a function of position and time.
- Trunk response is treated as a stochastic process, with stacked noise bands standing in for the spring-damper `m*a + c*v + k*x = f`; overshoot after a turbulence dip gives the springy rebound. Stiff and heavy trees get lower amplitude and frequency.
- Random per-branch phase shifts (assigned once) stop synchronized motion. Cost scales with branches (80,000 branches took about 22 to 38 ms on 2007 hardware; the table headers were ambiguous, so do not rely on the split).
- Adopt: the idea that wind is a sampled field plus primitives, and that per-element phase offsets prevent lockstep. Reject: the DX9 stream-out machinery.

**GPU Gems 1, ch. 7: "Rendering Countless Blades of Waving Grass"** (Kurt Pelzner, 2004). https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-7-rendering-countless-blades-waving-grass. Type: book chapter. Tier A.
- Three animation modes, all sine/cosine of position, time, wind direction and strength, applied only to the upper vertices: per cluster (CPU translation, can look synchronized), per vertex (ripples, but distorts and looks homogeneous), and per grass object (each vertex animated from its object's center; the recommended compromise).
- Adopt: animate from the blade's root position, never from per-vertex positions, so the blade bends rigidly. That maps directly to a per-blade sample of the wind field.

**Ghost of Tsushima wind and grass** (Sucker Punch).
- PlayStation Blog, "How stunning visual effects bring Ghost of Tsushima to life." https://blog.playstation.com/?p=345372. Type: studio blog. Tier B.
  - One global wind direction feeds nearly every effect; wind speed is sampled to add turbulence as it rises. Trees, grass, cloth and ropes respond to the same inputs and were tuned together.
  - First grass attempt: particles displacing grass in overlapping arcs. It looked good on grass, wrong on trees and bushes, and cost too much. They replaced it with **two layers of procedural gusts**: a large noise pattern scrolling with the wind direction, plus a texture scrolling across the terrain for smaller grass detail. The coarse layer is shared with trees and bushes.
  - Player and horse displacement is driven by particles; **a damped wave springs the grass back gradually** instead of snapping.
- Game Developer, "Using vorticles to simulate wind in Ghost of Tsushima" (Bill Rockenbeck, GDC 2021 write-up). https://gamedeveloper.com/design/using-vorticles-to-simulate-wind-in-i-ghost-of-tsushima-i-. Type: talk write-up. Tier B.
  - Wind prioritizes volume over accuracy. Base wind is one authored vector with magnitude varying across the map via time-varying Perlin noise; particle systems add higher-frequency curl noise. No fluid dynamics around mountains.
  - **Vorticles** are invisible wind-generating particles (position, orientation, radius, direction vector), appended to one global array that emitters brute-force sum; works for hundreds. Used for gusts, vortices, blasts, and gameplay (candles, scaring fauna).
  - Gusts show up over big grass fields because wind magnitude varies spatially. Grass and foliage take extra local-disturbance inputs (for example footfalls).
- Adopt: the layered structure (mean vector, large scrolling gust noise, small scrolling detail, sparse vorticle or event sources) and the damped-wave recovery. The grass-wind slide details of Wohllaib's talk could not be opened, so anything finer is UNVERIFIED.

**GodotGrass (open-source Ghost of Tsushima-style grass).** https://github.com/2Retr0/GodotGrass. Type: community repo. Tier C.
- Wind is a scrolling Perlin noise texture sampled at several frequencies: one sample sets direction (the blade's rotational offset), another sets strength (bend amount); a high-frequency, low-amplitude simplex domain warp adds tip jitter as wind rises; one global strength drives both scroll speed and bend amplitude.
- Adopt: a good minimal reference for noise-driven bend. Note it ties scroll speed to strength, which we will replace with the physical `c = 1.4 to 2.0 * Uh` rule.

**Ruby-Dragon, FFT grass animation** (Godot). https://ruby-dragon.github.io/FFT-Grass-Animation. Type: student write-up. Tier C.
- Tessendorf-style FFT heightmap used as a wind-strength map; 128x128 was the lowest acceptable resolution. Blades offset by `y^2 * h(x,z) * a * d` (y vertex height, h FFT value, a amplitude, d wind direction), so blades bend from the base.
- 65,536 blades on a 30 m plane: 176 fps (FFT) vs 203 fps (trig), about 14% slower, with the readback caveat above. Result: varied local gust pockets instead of one repeated wave.
- Adopt: the `y^2` bend profile and the notion that an FFT or noise field can be a plain texture the blade samples.

**Hyrule / Breath of the Wild.** No technical source found. A web search turned up only developer-difficulty news and community recreations, none opened as primary. All BotW claims are UNVERIFIED and we make none.

**SpeedTree wind (Unity docs for SpeedTree Modeler 10).** https://docs.unity.com/en-us/speedtree-modeler/10/fan-vfx (gust controls), plus modes listed at https://docs.unity.com/en-us/speedtree-modeler/10/wind-games. Type: vendor docs. Tier A.
- Model-level controls: Bend (lean with wind), Oscillation (sway amplitude about the lean), Speed. Ripple controls for leaves and fronds (planar, directional, speed, flexibility, independence).
- **Gust model:** random gusts with frequency, strength added on top of the base wind, strength variance, duration in seconds with variance, and rise and fall response scalars. Base wind is 0 to 1 with a per-model response time (heavy models are slower) for strength and for a 180-degree direction change.
- Adopt: gusts as an additive envelope with rise, hold, and fall; per-species response times; ripple independence as the knob for de-synchronizing neighbors. Unity docs describe the authoring tool, not the runtime shader; Unreal's runtime equivalent is summarized next.

**Unreal Engine wind.** https://dev.epicgames.com/documentation/unreal-engine/API/Runtime/Engine/UWindDirectionalSourceComponent. Type: vendor API doc. Tier A.
- The directional source has Strength, Speed, MinGustAmount, MaxGustAmount, Radius and a point-wind flag, and only affects SpeedTree assets. The docs do not say how gust timing or units work. Takeaway: even the major engine's grass-adjacent wind is a global vector with gust deviation, not a field. Adopt nothing; confirms a gap we fill ourselves.

**Crysis-style interaction decay.** Game Developer, "Creating a vegetation system that reacts to the environment." https://www.gamedeveloper.com/design/creating-a-vegetation-system-that-reacts-to-the-environment-2. Type: developer article. Tier B.
- Plants have three states: Idle (wind only), Bending (force active), Recovering. Forces (global wind, local wind, shockwaves, bending components) are blended as a weighted average with per-force importance.
- Recovery is tuned per model by recovery time, oscillation damping (speed lost per cycle), number of oscillation phases, and slope factor; heavier plants use higher values, small plants lower so they look springier. The exact formula was an image and is not recoverable from the text. Nothing about storage or resolution.
- Adopt: the Idle/Bending/Recovering notion maps to a **trample field with decay** (state lives in the field, not in the blade).

**Jahrmann and Wimmer, "Responsive Real-Time Grass Rendering for General 3D Scenes"** (I3D 2017). https://www.cg.tuwien.ac.at/research/publications/2017/JAHRMANN-2017-RRTG/JAHRMANN-2017-RRTG-draft.pdf. Type: peer-reviewed paper. Tier A.
- Each blade is a Bezier curve (v0 root, v1 mid, v2 tip). A compute shader moves only the tip v2 using three forces: **recovery** (Hooke's law toward the rest pose, `r = (Iv2 - v2) * s * max(1 - collision, 0.1)`), gravity (environment plus a front term), and wind. Then validation steps keep v2 above ground, keep v1 consistent, and cap curve length.
- Wind is an analytic function of sine and cosine waves in 3D; its force on a blade is weighted by alignment: blades standing straight catch more wind than ones pushed down, and wind along the blade's width counts less than wind across it. Blade state persists across frames (the displacement is integrated).
- Adopt: the Bezier blade with a persistent tip displacement, and the alignment weighting. Replace the analytic sine wind with our shared wind field sample. Reject: general-mesh placement (we have a heightfield).

### 2.2 Cheap simulated wind

**Stam, "Real-Time Fluid Dynamics for Games"** (GDC 2003). https://www.dgp.toronto.edu/public_user/stam/reality/Research/pdf/GDC03.pdf. Type: paper. Tier A.
- Stable, unconditionally non-blowing-up solver on a square grid with a ring of boundary cells: add forces, diffuse (Gauss-Seidel relaxation), advect (semi-Lagrangian backtrace plus linear interpolation), project (solve a Poisson equation to remove divergence, reusing the same relaxation code). Internal obstacles via a boolean grid; inflow boundaries suitable for a wind tunnel. The whole 2D solver is "a little bit over 100 lines" of C.
- The paper shows density and velocity fields as grids of N x N; it does not give a single recommended N or iteration count that we could quote (UNVERIFIED for any specific figure). Quality comes from advection being stable at big timesteps at the cost of numerical dissipation of small vortices.
- Adopt (if we simulate): semi-Lagrangian advection of a gust-density and velocity field around the camera, with a few Jacobi iterations (Gauss-Seidel is serial; a GPU port uses Jacobi or red-black) for projection.
- Original "Stable Fluids" (SIGGRAPH 1999) is the same algorithm; we did not open a copy, so cite the GDC paper.

**Bridson et al. (author list from memory, UNVERIFIED), "Curl-Noise for Procedural Fluid Flow"** (SIGGRAPH 2007). https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph2007-curlnoise.pdf. Type: paper. Tier A.
- Velocity `v = curl(psi)`. In 2D psi is a scalar so `v = (dpsi/dy, -dpsi/dx)`; this is exactly divergence-free. Derivatives by simple central finite differences (works in single precision).
- Solid boundaries: multiply psi by a smoothed ramp of distance to the boundary so velocity goes to zero (no-slip) or, for the inviscid case, keep psi constant along the boundary (so no flow through it while still sliding).
- Scale a sum of noise octaves in a scale-appropriate way to the geometry, and add a laminar background flow potential. Modulating the potential (not the velocity) preserves incompressibility.
- It is cheap enough to advect very large particle counts. Adopt: use it for a turbulence layer on top of the mean wind, for dust, seeds, and cloud shadow drift; the ramp-at-boundary trick can bend wind around hills if we feed it our heightfield slope.

### 2.3 Canopy-wave physics (honami)

**Py, de Langre, Moulia, "A frequency lock-in mechanism in the interaction between wind and crop canopies"** (J. Fluid Mech. 568, 2006). PDF: https://yakari.polytechnique.fr/Django-pub/documents/py2006rp-1pp.pdf (abstract page: https://www.cambridge.org/core/journals/journal-of-fluid-mechanics/article/a-frequency-lock-in-mechanism-in-the-interaction-between-wind-and-crop-canopies/2BCE3B780C200E56CC08A8B1DCA2AF29). Type: peer-reviewed paper, field data plus model. Tier A.
- Field video of wheat and alfalfa analyzed with image correlation and biorthogonal decomposition, giving wavelength (topos) and frequency (chronos) of the coherent waves, about 30 sequences per crop.
- Plant properties (Table 1): alfalfa f0 = 1.05 Hz (range 0.8 to 1.5), canopy height 0.69 m, plant spacing 0.05 m; wheat f0 = 2.50 Hz (range 2.0 to 3.0), height 0.68 m, spacing 0.05 m. Flexural stiffness 0.17 (alfalfa) vs 0.41 N/m (wheat).
- Example wheat sequence: wavelength 1.4 m, frequency 2.2 Hz, phase velocity 3.1 m/s along the wave direction.
- Findings: normalized wavelength lambda/h increases with reduced velocity `Ur = U/(f0 * h)` (the plot spans roughly 0 to 4 for lambda/h across Ur of 0 to 6); the normalized frequency f/f0 stays near 1 (1.06 for alfalfa, slightly below 1 for wheat). At the same wind speed, alfalfa wavelength is 2 to 3 times wheat's.
- Interpretation in the paper: the phase velocity `c = lambda * f` stays about equal to the wind velocity scale, as for a Kelvin-Helmholtz mode; the lock-in is in the frequency. Model parameters used (for alfalfa): U = 3 m/s, drag coefficient C_D = 0.01 m (a 10 cm static tip deflection at 3 m/s).
- Adopt: the `Ur` normalization and the f0-locked frequency as the core of a cheap canopy wave generator.

**Dupont, Gosselin, Py, de Langre, Hemon, Brunet, "Modelling waving crops using large-eddy simulation"** (J. Fluid Mech. 652, 2010). PDF: https://yakari.polytechnique.fr/Django-pub/documents/duponts2010rp-1pp.pdf (abstract page: https://ams.confex.com/ams/28Hurricanes/webprogram/Paper139006.html, which redirects). Type: peer-reviewed LES paper. Tier A.
- The canopy is a poroelastic medium of one-mode oscillators, two-way coupled through drag; validated on alfalfa video.
- Results: coherent waving frequency about 1.05 Hz equal to f0 (all cases); wavelength 2.0h at the lowest wind (Case 1) and a bimodal 4.4h and 8.7h at the higher wind (Case 4, with streamwise streaks of about 5.0 m/s and 2.5 m/s); phase velocity of crop motion about 1.4 Uh (2.0 Uh at lowest wind); Finnigan's 1979 wheat average is quoted as 1.6 Uh.
- Canopy-top gust structures: convection velocity about 1.55 Uh (literature value 1.8 Uh), vertical-velocity spectral peak near 4h independent of wind speed, shear length scale Ls about 0.3h; the plane-mixing-layer rule `wavelength = 8.1 Ls` would give 2.4h, so the LES gust spacing (3.5h plus or minus 0.4h) is wider than that rule.
- Wind-field statistic quoted from Kaimal and Finnigan: `f_w * h / Uh = 0.45 plus or minus 0.05` at canopy top across canopies. (We did not open Kaimal and Finnigan 1994; the number is secondhand through Dupont.)
- Crop wavelength grows with wind speed because a larger group of plants is swept along by a faster eddy; frequency stays put. The LES showed no lock-in of eddies on plant motion, in contradiction with Py's linear model, which the authors attribute possibly to nonlinear saturation. Crop motion has negligible impact on the wind flow.
- Adopt: `lambda = Ucp / f0` with `Ucp = 1.4 to 2.0 * Uh`; honami patches are about 2h to 9h long.

**de Langre, "Effects of Wind on Plants"** (Annu. Rev. Fluid Mech. 40, 2008). https://yakari.polytechnique.fr/Django-pub/documents/delangre2008rp-1pp.pdf. Type: review. Tier A.
- Frames honami as a coupled effect (section 6.1, "Honami Lock-In: A Reduced Velocity Effect"), with plots of lock-in against reduced velocity, and points to Inoue (1955) as the earliest honami description. Plants are damped oscillators forced by drag; the reduced velocity is the controlling parameter. We used it mostly for framing; the numbers come from Py and Dupont.

**Ghisalberti and Nepf, "Mixing layers and coherent structures in vegetated aquatic flows"** (J. Geophys. Res. 2002). https://pangea.stanford.edu/research/Oceans/GES205/Ghisalberti_JPR_Mixing%20layers%20and%20coherent%20structures%20in%20vegetated%20aquatic%20flows.pdf. Type: peer-reviewed, flume experiments with model plants. Tier A. Water, not air, so use qualitatively.
- Monami is the downstream progression of forward plant deflection as vortices pass; mean KH frequency matches observed monami frequency and is **below** the plant's natural frequency (0.6 Hz for the model plants), i.e. a forced response.
- Vortex velocity: Uv = 1.8 Uh for terrestrial canopies (credited to Finnigan 1979a); in their data Uv/U about 1.5 for unconfined canopies. Streamwise vortex spacing measured as 6.6 times the mixing-layer thickness. Monami appears only when the vortex-induced velocity excess exceeds a stiffness-dependent threshold: stiff vegetation resists and shows none. Waving came in lateral "channels" that were out of phase with neighbors.
- Adopt: a stiffness threshold below which no wave is visible; lateral decorrelation of wave crests (the pattern is not a perfect plane wave).

**Finnigan, "Turbulence in plant canopies"** (Annu. Rev. Fluid Mech. 32, 2000). Abstract via https://ui.adsabs.harvard.edu/abs/2000AnRFM..32..519F/abstract. Full text not opened. Type: review. Tier A.
- Per the abstract page: the plane mixing layer, not the boundary layer, is the appropriate model; the large eddies arise from an inviscid instability at the canopy-top inflection; dissipation in the canopy is high.
- Finnigan, Shaw, Patton, Harman, "Roughness Sub Layers" (notes). https://www.image.ucar.edu/Workshops/GTPSep2006/finnigan.pdf, read via extracted text. Type: lecture notes. Tier B. The Kelvin-Helmholtz waves at canopy top have streamwise spacing proportional to the shear scale; the vortices form pairs of "head-up" and "head-down" hairpins (sweeps and ejections); and canopy depth limits the horizontal extent of strong downward gusts to about hc. Useful structurally: **sweep gusts are about one canopy height wide**, which explains why a honami patch is only a few meters wide.

**Raupach, Finnigan, Brunet 1996, mixing-layer analogy.** Not opened. Content known only secondhand: the notes above define the analogy; Dupont 2010 cites its `wavelength = 8.1 Ls` rule. UNVERIFIED beyond that.

**Finnigan 1979, "Turbulence in waving wheat."** Not opened. Known secondhand from Dupont 2010 and Ghisalberti and Nepf 2002 (phase velocity 1.6 Uh, vortex velocity 1.8 Uh).

### 2.4 Visual cue

No opened source explains why honami reads as light and dark bands. A web search turned up only unrelated light-flecking studies (sun patches on leaves of up to 40% intensity difference, a different effect: [Nottingham windfleck study](https://nottingham-repository.worktribe.com/OutputFile/6730662), snippet only). The following is **UNVERIFIED reasoning**: bent blades tilt toward or away from the viewer and the sun, which changes both the facet's diffuse term and a specular or sheen lobe, and a gust therefore reads as a traveling brightness band. This is cheap to render if the shading uses the blade's bent normal and the sun and view directions (Jahrmann-style Bezier blades give that normal for free). We should test it, not assume it; see open questions.

---

## 3. Real-world numbers to tune against

| Quantity | Value | Source |
|---|---|---|
| Wheat wave, one measured sequence | wavelength 1.4 m, frequency 2.2 Hz, phase speed 3.1 m/s | [Py 2006](https://yakari.polytechnique.fr/Django-pub/documents/py2006rp-1pp.pdf) |
| Wheat natural frequency f0 | 2.5 Hz (2.0 to 3.0), height 0.68 m | Py 2006, Table 1 |
| Alfalfa natural frequency f0 | 1.05 Hz (0.8 to 1.5), height 0.69 m | Py 2006, Table 1 |
| Alfalfa vs wheat wavelength at same wind | alfalfa 2 to 3 times longer | Py 2006 |
| Wave frequency / f0 | about 1.06 (alfalfa), slightly under 1 (wheat); independent of wind speed | Py 2006 |
| Crop-wave phase velocity | 1.4 Uh typical, 2.0 Uh at lowest wind (LES); 1.6 Uh (wheat, Finnigan 1979 as quoted) | [Dupont 2010](https://yakari.polytechnique.fr/Django-pub/documents/duponts2010rp-1pp.pdf) |
| Canopy-top eddy convection speed | about 1.55 Uh (LES); 1.8 Uh (literature) | Dupont 2010 |
| Wave wavelength | 2.0h (low wind), 4.4h and 8.7h (higher wind, in slow and fast streaks) | Dupont 2010 |
| Wavelength vs wind speed | grows with Uh; frequency constant | Dupont 2010; Py 2006 |
| Gust (eddy) spacing at canopy top | about 3.5h plus or minus 0.4h (Taylor), spectral peak near 4h, independent of wind speed | Dupont 2010 |
| Canopy-top spectral frequency | `f * h / Uh` about 0.45 plus or minus 0.05 | Dupont 2010 quoting Kaimal and Finnigan 1994 (secondhand) |
| Shear length scale | Ls about 0.3h | Dupont 2010 |
| Mixing-layer rule | wavelength = 8.1 Ls (gives 2.4h; LES gives wider) | Dupont 2010 quoting Raupach et al. 1996 |
| Sweep gust horizontal size | about one canopy height | [Finnigan et al. notes](https://www.image.ucar.edu/Workshops/GTPSep2006/finnigan.pdf) |
| Plant static deflection used in model | 10 cm at tip in 3 m/s wind (C_D = 0.01 m) | Py 2006 |
| Alfalfa flexural stiffness / wheat | 0.17 / 0.41 N/m | Py 2006, Table 1 |
| Aquatic monami frequency | 0.028 to 0.11 Hz (flume, slow flow; not for air) | [Ghisalberti and Nepf 2002](https://pangea.stanford.edu/research/Oceans/GES205/Ghisalberti_JPR_Mixing%20layers%20and%20coherent%20structures%20in%20vegetated%20aquatic%20flows.pdf) |
| Vortex velocity / canopy-top velocity | 1.8 (terrestrial, Finnigan 1979a via Ghisalberti and Nepf); 1.5 asymptote | Ghisalberti and Nepf 2002 |
| Fibre response in games | Crysis detail-wave frequencies 1.975, 0.793, 0.375, 0.193 | [GPU Gems 3 ch. 16](https://developer.nvidia.com/gpugems/GPUGems3/gpugems3_ch16.html) |
| FFT wind map resolution | 128x128 minimum acceptable (30 m patch) | [Ruby-Dragon](https://ruby-dragon.github.io/FFT-Grass-Animation) |
| 2D grid cost datapoint | 65,536 blades, 14% slower with FFT map than trig (with CPU readback) | Ruby-Dragon |

**Worked example (our numbers, derived, not from a paper).** A gold prairie grass canopy of h = 0.7 m (matching alfalfa and wheat), f0 = 1.5 Hz (a compromise between alfalfa and wheat; our assumption, UNVERIFIED for prairie grass), canopy-top wind Uh = 3 m/s. Then c = 1.5 * 3 = 4.5 m/s, lambda = c / f0 = 3.0 m (about 4.3 h, in the measured 2 to 9 h range). At Uh = 6 m/s, lambda doubles to 6 m while the pulse rate stays at 1.5 Hz. Gust spacing at canopy top is about 4h = 2.8 m.

---

## 4. Candidate wind architectures

All three assume wind is a **shared field** `wind(x, z, t) -> vec2` (plus an optional vertical and a "turbulence" scalar), sampled by grass, trees, dust, clouds, and particles. Blades then run a per-blade damped oscillator on that sample.

### A. Layered analytic and noise (no simulation)
- Mean vector `Ubar(t)` with slow direction wander and a per-species `Uh = k * Ubar` reduction.
- Gust layer: a scrolling 2D noise texture advected at **c = 1.5 * Uh** (not at Uh), scale about 4h to 9h (grass detail) and a second, much larger scale for field-scale gust cells; both scroll along the wind direction (the Ghost of Tsushima structure).
- Honami layer: a plane-wave-like term `sin(2*pi*(f0*t - k.x))` with `k` aimed along the wind, modulated by gust amplitude, with lateral decorrelation from a low-frequency noise on the phase (the "channels" Ghisalberti saw).
- Curl-noise layer for local swirl.
- Blade response: damped oscillator at f0 with stiffness and damping per species.
- Cost: a few texture reads per blade, no compute dispatch for the field. Look: convincing traveling gusts, deterministic by seed. Weakness: gusts do not respond to terrain or obstacles; wave fronts never break up or merge.

### B. Simulated 2D grid (Stam or FFT) around the camera
- A camera-centered grid (128x128 to 256x256, 0.5 to 1 m cells as a starting guess, so a 64 to 256 m patch; sizing UNVERIFIED) advected semi-Lagrangian with a Jacobi-iteration projection; forced by the mean wind, with gust sources injected at upwind boundaries.
- Gives wind that bends around hills and trees when obstacles are rasterized in, vorticity from the sim, and wake behind the player. Cost: a few compute passes per frame (advect, 20 to 40 Jacobi iterations at 128x128 is on the order of 16,384 cells times that many reads; negligible on a modern GPU but not free on integrated). Look: richer but less controllable; gusts dissipate unless we reinject energy; scrolls as the grid recenters, so we need toroidal addressing.
- Determinism risk: floating-point and iteration order differences between GPUs break "seed plus code = world" unless the sim is fixed-step, fixed iteration count, and we accept it is not bit-exact across devices. Needs a decision (open question).

### C. Hybrid: analytic gusts plus a small local sim (recommended starting point)
- The world-scale wind is architecture A (deterministic, infinite, cheap, used by trees, clouds, dust).
- A small 2D "disturbance" grid (64x64 to 128x128, 0.25 to 0.5 m cells) around the camera or player holds only **local, decaying** wind modifications and trample (vorticle-like impulses, footfalls, wakes), advected lightly by the mean wind. Blades sample world wind plus the disturbance texture.
- This is the Ghost of Tsushima shape (noise gusts plus particles or vorticles for interaction) and fits "fields, not agents": the disturbance field is a plain texture, and blades never know about each other.
- Cost: noise reads plus one extra texture sample per blade, one compute pass to decay and advect the disturbance. Look: the traveling gust pattern you want for the sea of gold, plus interactive wakes.

**Recommendation for the first target.** Ship A for the field, with the honami layer built from the Dupont/Py rule (`c = 1.5 * Uh`, `lambda = c / f0`, patches 2 to 9 canopy heights wide). Add C's disturbance grid when the trample field arrives. Defer B (full fluid) unless we want wind that routes around terrain.

### Blade response model (applies to all)
- Per blade, one angular displacement `theta` along the wind (and a perpendicular `phi` for tip flutter), integrated as a damped oscillator with natural frequency f0 (use 1 to 2.5 Hz as the range from Py's two species), damping ratio zeta of 0.1 to 0.3 (our assumption, UNVERIFIED), driven by drag force proportional to `(wind_sample)^2` direction.
- Bend profile `y^2` (Ruby-Dragon) or a Bezier tip displacement (Jahrmann) so the blade bends from the base.
- Persistent state (the damped oscillator needs position and velocity per blade) is expensive for millions of blades. Cheaper stateless variant: compute `theta` analytically as the response of the oscillator to the field's time history by sampling the wind at two past times (a closed-form second-order filter on a few delayed samples). This keeps blades stateless and deterministic and is our proposed approximation (UNVERIFIED, needs a prototype).
- Gust stiffness threshold: scale visible amplitude by a species stiffness so rigid plants show none (Ghisalberti and Nepf's monami threshold).

---

## 5. Open questions

1. **Large-scale gust cells.** The physics we found gives canopy-scale structure (about 4h) and its wave pattern. The rolling sea-of-gold effect involves gust cells of tens to hundreds of meters from the atmospheric boundary layer. We found no source for their size, speed, or recurrence. What spatial and time spectrum should the large-scale layer use? Needs Kaimal or von Karman spectrum references and typical prairie turbulence intensity (UNVERIFIED).
2. **Prairie grass f0.** All numbers are for alfalfa and wheat. What is the natural frequency of mid-height prairie grasses (the seed-head-weighted tip may lower it)? Range assumed 1 to 2.5 Hz.
3. **Uh versus the sim's mean wind.** How do we convert a 10 m wind reading to canopy-top Uh? Sources give Uh as a given; a log-law plus canopy attenuation factor is standard but we did not source one (UNVERIFIED).
4. **Does the wave pattern need to be a true plane wave?** Real patterns are patchy and elongated into streaks (Dupont Case 4) and decorrelate laterally (Ghisalberti and Nepf). How much non-planarity reads as natural?
5. **Visual cue.** We have no source for the light and dark banding. Need a test render: Bezier blades with bent normals under a low sun, with and without a sheen lobe. Also check whether Ghost of Tsushima's blade shading is documented in the (gated) Wohllaib slides.
6. **Determinism of a simulated grid across GPUs** (architecture B/C): can we pin the sim to integer or fixed-point arithmetic, or is the local disturbance grid allowed to be non-deterministic since it only holds ephemeral player effects?
7. **Stateless blade response.** Does a closed-form filter on delayed wind samples give acceptable spring-back for trample? Prototype and compare with a persistent per-blade state buffer.
8. **Stam grid size and iteration count.** The GDC paper did not state recommended values we could quote; measure on our target.
9. **Godot port.** The 2D disturbance texture and noise layers are portable; Godot's lack of direct compute-to-vertex buffer sharing was a measured cost in the FFT test (readback). Check Godot 4's current RenderingDevice texture sharing.
10. **Documentation gaps.** Unreal's gust semantics and SpeedTree's runtime wind code are not documented in what we opened; only worth chasing if we decide to match their feel.

---

## 6. Rejected or deprioritized

- **Particle-based grass displacement for the main field** (Ghost of Tsushima's first attempt): too expensive and wrong on trees. We keep particles only as sparse event sources.
- **Per-vertex sine waves** (GPU Gems 1 style): distorts blades and looks homogeneous; use per-blade root sampling.
- **Full fluid sim for the global field:** more code, tuning, and a determinism problem for a payoff that analytic layers mostly match.
- **Treating the honami as a free wave at wind speed:** the data say it moves 1.4 to 2 times faster and is tied to plant frequency.
