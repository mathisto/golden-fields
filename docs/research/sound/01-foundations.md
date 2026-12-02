# Sound 01: foundations of procedural sound synthesis

Research lane 01 of the sound study, 2026-12-02. It covers the canonical techniques and literature for sound
synthesized from code at runtime, and maps them onto the fields scene. Other lanes cover the browser runtime,
spatialization and per-source detail. Tags: **VERIFIED** means we fetched and read the URL; **SOURCE** means we saw
only a search snippet or abstract; **UNVERIFIED** means general knowledge or our own inference.

## Bottom line

1. **Almost everything in our scene has a published, real-time, sample-free recipe, and most of them are cheap
   "physically informed" noise shaping, not physics simulation.** Farnell's *Designing Sound* has worked Pure Data
   patches for fire, water, rain, thunder, wind, cars, fans, footsteps, insects, birds and mammals (VERIFIED). The
   2023 JAES review of 99 procedural-audio papers finds that subtractive synthesis dominates nature sounds, modal
   synthesis dominates impacts, and aerodynamic sounds are usually physically modeled (VERIFIED).
2. **The scene splits into five families, each with one technique:**
   - Broadband textures (wind in crops, leaf rustle, rain, distant traffic, tire roar): filtered noise with
     stochastic amplitude control.
   - Sparse events (raindrops, gravel, rail joints, crackles): stochastic event models (Cook's PhISEM) driving
     resonant filters.
   - Struck and rung objects (metal, wood, the rail itself): modal banks of decaying sinusoids.
   - Wind on wires and edges (fence wire, power lines, turbine blades, cab mirrors): Aeolian-tone compact sources
     driven by our wind field.
   - Voiced animals (birds, cattle, frogs): source-filter or sine-with-envelope models.
3. **Aeroacoustic compact sources fit us best.** Selfridge et al. give closed-form equations: the
   Strouhal/Reynolds law for frequency, the bandwidth as a function of Re, the dipole intensity, the harmonic gains
   and the wake noise. Each source costs a handful of bandpass filters (VERIFIED). In their listening tests, swung
   objects were rated as plausible as recordings, except the sword (VERIFIED). Wind speed is already a field in our
   world, so fence wire, power lines, twigs and turbine blades can sing from the same `wind` the grass uses.
4. **Statistical textures (McDermott & Simoncelli 2011) are the right analysis tool, but not a runtime.**
   - Their synthesis is iterative, up to 60 gradient iterations per clip, and they report no runtime (VERIFIED).
   - It works for rain, fire, water and wind. It fails on pitched, rhythmic and reverberant sounds (VERIFIED).
   - Their statistics make a good objective metric for our harness: compare a synthesized texture with Matt's
     memory of a reference, or tune it against a reference. That fits the project's "measure as well as look" rule
     (UNVERIFIED, our proposal).
5. **Granular and concatenative synthesis are out under our rule.** They need recorded grains, and the 2023
   review excludes them from "procedural audio" for exactly that reason (VERIFIED). Grains of *synthesized* sound
   are still allowed (UNVERIFIED, our reading).
6. **Neural and DDSP synthesis belongs offline, as a parameter fitter.** The review judges current neural audio
   synthesis not procedural because it lacks meaningful real-time controls (VERIFIED). DDSP's cheap synthesizer
   (harmonic plus filtered noise) is itself the kind of model we would run anyway (VERIFIED). The useful pattern is
   to fit our DSP model's parameters offline against reference statistics, then ship only the deterministic DSP
   (UNVERIFIED, our proposal; TexEnv/TexStat 2025 shows the texture version, VERIFIED).
7. **Realism evidence is thin, and we should assume we must tune by ear.**
   - Over 60% of the 99 reviewed papers report no meaningful evaluation (VERIFIED).
   - Where comparative tests exist, procedural traffic matched recording-based granular traffic for plausibility
     (VERIFIED, abstract). Medium and high detail fire got close to a recording (VERIFIED).
   - Thunder and bubbles fell well short of recordings (VERIFIED).
8. **Level of detail exists in the literature but is immature.** QMUL's LOAD study found that low-detail fire was
   clearly worse, while medium and high were indistinguishable from each other (VERIFIED). That supports a simple
   two-tier scheme (near and far) rather than a continuum (UNVERIFIED inference).
9. **Every technique we would ship is deterministic.** Filters, oscillators and seeded PRNG noise are bit-stable
   on one machine. Determinism risk sits only in floating-point summation order and in any neural inference on GPU
   (UNVERIFIED, standard DSP knowledge).

## 1. The canon: who to read and what each gives us

### Andy Farnell, *Designing Sound* (MIT Press, 2010)

Farnell coined "procedural audio" and defined it as "nonlinear, often synthetic sound, created in real time
according to a set of programmatic rules and live input" (VERIFIED via the 2023 review). The book's 35 practicals
are grouped as follows (VERIFIED, MIT Press code index):

- **Artificial:** pedestrian crossing, phone tones, DTMF, alarms, police siren.
- **Idiophonics:** telephone bell, bouncing ball, rolling tin can, creaking door, boing.
- **Nature:** fire, bubbles, running water, pouring, rain, electricity, thunder, wind.
- **Machines:** switches, clocks, motors, cars, fans, jet engine, helicopter.
- **Lifeforms:** footsteps, insects, birds, mammals.
- **Mayhem:** guns, explosions, rocket launcher.
- **Sci-fi:** transporter, R2D2, red alert.

The technique chapters are summation (additive), tables, nonlinear, modulation and granular (VERIFIED).

How the models relevant to us are built, all VERIFIED from the patch pages:

| Practical | Construction |
|---|---|
| 18 Wind | A `windspeed` control: a 0.1 Hz oscillator plus a "squall" (noise through two lowpasses and a highpass, active only above a 0.4 threshold) plus a "gust" (very-low-cutoff filtered noise, scaled by speed squared), clipped to 0-1. That control drives several sources: bandpassed noise (`bp~ 800`); howling through a high-Q resonant filter (`vcf~` Q 60) swept 600-1000 Hz by speed; and a full scene with separate "buildings", "doorways", "branches/wires" and "tree leaves" voices, each band-limited noise with its own gating and pan. A delay line lets each voice hear the gust slightly later, so the gust appears to travel across the scene. |
| 15 Rain | Layers: Gaussian-distributed parabolic pulses (the drop impacts), noise bands, water-surface droplets (sine bubbles with randomized pitch and decay), and drops on glass driving a four-resonator window model. |
| 17 Thunder | A strike (noise bursts with short envelopes through bandpasses), a rumble (low-passed noise with sample-and-hold modulation), a deep boom delayed about 1 s, an "afterimage" (bandpassed noise with 0.6 s and 6 s decays), a bank of random multitap delays for echoes, and a distance stage (lowpass plus delay). The demo compares a cheap N-wave with multitap delays to a composite of several N-waves with reverbs. |
| 11 Fire | Three layers sharing one noise source: crackle (enveloped noise bursts at random times through a random bandpass), hiss (noise highpassed around 1 kHz, amplitude-modulated by slow lowpassed noise), and lapping (bandpassed noise near 30 Hz, soft-clipped). Mix about 0.2/0.3/0.6. |
| 13 Running water | Many short sine "bubbles" with a rising pitch glide. The amplitude follows the rate of pitch change, so each bubble is loudest while its pitch moves fastest. Rate and depth are the only two controls that matter. |
| 22 Cars | A four-stroke model: four phase-offset parabolic firing pulses from one `phasor~`, three overtone oscillators, a nonlinear "warped waveguide" exhaust built from cross-coupled delay lines with feedback, and delay-based transmission and body. No tire or road noise. |
| 26 Footsteps | A gait phasor split into left and right, a ground-reaction-force curve (heel, roll and ball polynomials, with weight shifting as speed changes), and surface textures (snow, grass, dirt, gravel, wood) as filtered noise gated by that curve. |
| 27 Insects | Noise or oscillators, band-limited mostly to 4-12 kHz, amplitude-modulated by slow gates, and scheduled by randomized timers. Cicada (gated filtered noise), cricket (oscillator-only chirp, or about 17 ms stridulation pulses through 4.5 kHz bandpasses), locust, fly (noise-driven 640 Hz phasor through a 2 kHz bandpass), bee (two 600 Hz phasors thresholded and bandpassed at 6 kHz), mosquito, a table-driven wing waveform from 1968 measurements, and frogs. |
| 28 Birds | A syrinx (two bronchus pressures, ring modulation, FM, base frequency and pulse width into a variable-pulse oscillator) followed by a two-formant trachea (two `vcf~` bandpasses). Twelve parameter tables are read over a 10-1000 ms tweet. It makes single tweets with no song sequencing. Ducks and gulls come from a non-oscine variant with grainy noise added. |
| 29 Mammals | Source-filter. A glottal "cord" (cosine-shaped phasor with width, ripple and noise) feeds a "tract" of parallel bandpass formants plus an articulation envelope. The demo includes cow and lion sounds, but the cow settings are not documented. |

Takeaway: Farnell's method is *physically informed*. Start from what the physics does (vortices, bubbles,
impacts), then build the cheapest signal chain that has the same perceptual structure. The 2023 review names this
"Physically Informed Design", in contrast to "Physically Derived Equations" (18 versus 57 papers) (VERIFIED). The
SuperCollider port on Wikibooks mirrors several of these models (VERIFIED, partial).

### Perry Cook, *Real Sound Synthesis for Interactive Applications* (A K Peters, 2002) and STK

- **The book** (SOURCE: retailer TOC) runs from wavetable synthesis through digital filters, modal synthesis,
  Fourier and spectral modeling, strings and bars, tubes and air cavities, and 2D/3D structures, with a dedicated
  "Walking Synthesis" chapter. The 2023 review calls Cook "one of the originators of the field" (VERIFIED).
- **PhISEM** (Physically Informed Stochastic Event Modeling) is Cook's most useful idea for us (VERIFIED, from his
  walking paper and the STK docs):
  - Do not simulate every particle. Model the *probability* that a particle makes a sound at each time step.
  - This is a Poisson process: constant probability per step, exponential waiting times between events.
  - Each event excites a noise source with energy equal to the current "system energy", which itself decays
    exponentially.
  - Both exponentials are one-pole filters. Each event's noise burst then goes through resonant filters for the
    particles or the structure.
  - Cost is dominated by the resonant filter order.
  - STK's `Shakers` class ships PhISEM presets that matter to us: Sticks, Crunch, Big Rocks, Little Rocks, Water
    Drops, Sand Paper and Wrench.
  - Cook's walking system ("Bill's Gait") adds gait envelopes, heel and toe sub-events, LPC-extracted surface
    resonances and a wavelet-estimated particle density. Real-time control can come from game collision data.
- **The Synthesis ToolKit (STK)** is the reference C++ implementation of waveguide and modal instruments (`Modal`,
  `ModalBar`, `BandedWG`, `Mesh2D`, `Plucked`, `StifKarp`, `BlowBotl`, `Whistle`, `Shakers` and others) (VERIFIED,
  class list).

### Rocchesso and Fontana, *The Sounding Object* (2003)

A European-project book on physically based contact sounds: impact, friction, rolling, crumpling and breaking. It
is cited as a main source in the review (VERIFIED as a citation). Its follow-on, the Sound Design Toolkit (Baldan,
Delle Monache, Rocchesso 2017), packages these as Max/Pd externals (SOURCE). We did not read either directly.

### QMUL Centre for Digital Music (Reiss, Selfridge, Moffat, Menexopoulos)

- **The 2023 JAES review** "The State of the Art in Procedural Audio" is the single best map of the field
  (VERIFIED, full text read):
  - It sorts sounds into aerodynamic, biotic, contact, machine and nature.
  - It sorts techniques into additive, modal, modulation, physical modeling, physically informed, source-filter,
    subtractive, waveguide and other.
  - Its Table 1 cross-references 99 papers. Wind appears in 12 of them, fire in 13, rain 9, footsteps 9, vehicle
    engine 10, bird call 6 and insects 2.
- **Selfridge's aeroacoustic models** are covered in section 2.6.
- **Nemisindo** (QMUL spinout, 2021) and **FXive** (AES 2018) are browser platforms for procedural sound effects
  with no stored samples, which proves the model runs in a browser (SOURCE).

### Graphics-side physically based sound (SIGGRAPH and TOG)

- **van den Doel, Kry and Pai, FoleyAutomatic** (SIGGRAPH 2001): modal models excited by contact forces sampled
  near audio rate. This is the origin of interactive modal impact, rolling and sliding (SOURCE; survey VERIFIED).
- **Dobashi, Yamamoto and Nishita** (SIGGRAPH 2003): CFD-precomputed "sound textures" of vortex noise, played back
  in real time as a function of object speed or wind speed (swords, wind, cavity tones). A 2004 follow-up does
  flames (VERIFIED, abstract and survey). It needs offline CFD per shape, and it is effectively sample playback of
  precomputed data. Later work shows that flame sound comes mainly from combustion, not vortices (VERIFIED, survey).
- **Chadwick and James, "Animating Fire with Sound"** (SIGGRAPH 2011): low-frequency sound from the simulated flame
  front, plus high-frequency bandwidth extension via a power law and texture synthesis (VERIFIED, survey). This is
  overkill for us, because we have no fire simulation.
- **Liu, Cheng and Tong, "Physically-based statistical simulation of rain sound"** (SIGGRAPH 2019): each drop is
  an impact plus a trapped-bubble pulsation, with bubbles on liquid and material textures on solids, clustering
  into a sound bank, and a source activator for tens of thousands of drops (SOURCE).
- **Xu and Liu, rotating blades** (CGI 2020): the Ffowcs Williams-Hawkings equation for thickness and loading noise
  of fans, helicopters and wind turbines, enriched with MFCC-shaped noise (VERIFIED, survey summary). This is
  directly relevant to our turbines.
- **Liu and Manocha, survey** (2020/2021): a broad map of synthesis, propagation and rendering (VERIFIED).

## 2. Techniques: what, where, how convincing, what it costs

Costs are per voice at 48 kHz on one CPU core and are our estimates (UNVERIFIED). A biquad is about 5 multiply-adds
per sample, so 1000 biquads are about 240 M multiply-adds per second, a few percent of a modern core in WASM or an
AudioWorklet.

### 2.1 Subtractive and noise shaping

- **What it is:** white, pink or brown noise through lowpass, highpass, bandpass and resonant filters, with the
  amplitude and center frequency driven by slow control signals.
- **What it is good for:** anything broadband and statistically stationary over a short window. Wind, leaf and
  crop rustle, rain hiss, fire hiss, tire roar, distant highway, surf, and the "air" bed under everything.
  Subtractive synthesis is the most-used method for nature sounds in the review (VERIFIED).
- **How convincing:** good, if the *control signals* are right. Farnell's wind spends more effort on the
  gust/squall generator than on the filters (VERIFIED). A howl from a single resonant filter sounds cartoonish.
  Realism comes from several decorrelated voices, each tied to a scene element (VERIFIED, Farnell's "complete wind
  scene"). In the QMUL LOAD test, wind listening scores had too much variance to separate detail levels (VERIFIED).
- **Cost:** 2-6 biquads per voice. Trivial.
- **Our sources:** wind bed, canola and cereal rustle, aspen leaf hiss (with modulation), rain bed, highway roar,
  tire noise, the distant train, and the stochastic thunder rumble.

### 2.2 Additive and sinusoidal modeling

- **What it is:** sums of sinusoids with time-varying amplitude and frequency. Serra's "deterministic plus
  stochastic" model adds a filtered-noise residual (VERIFIED, review).
- **What it is good for:** tonal, pitched sounds. Bird whistles, horns, bells, turbine gearbox and generator whine,
  and the tonal parts of engines.
- **How convincing:** Moffat and Reiss (ACM TAP 2018) compared five techniques over eight sound classes and 66
  samples. The additive synthesizer was the only method not significantly different from the reference recordings
  across all classes (SOURCE, abstract snippet; full text was blocked).
- **Cost:** one oscillator per partial. Cheap at tens of partials.
- **Our sources:** songbirds (see Zúñiga and Reiss below), train horn (a chord of a few partials), turbine tonal
  whine, the 60 Hz transformer hum on power infrastructure.

### 2.3 Modal synthesis

- **What it is:** an object is a bank of damped resonators, q_i = a_i e^{-d_i t} sin(2π f_i t + θ_i).
  - Frequencies come from analysis or the eigenmodes of M ẍ + D ẋ + K x = f. Damping uses Rayleigh,
    D = αM + βK (VERIFIED, review equations).
  - Small damping sounds metallic; large damping sounds wooden.
  - Bilbao: "modal synthesis may be viewed as a direct physical interpretation of additive synthesis" (VERIFIED,
    quoted in the review).
- **What it is good for:** impacts, rolling, scraping, anything struck or rung. It is the most-used method for
  contact sounds (VERIFIED, review).
- **How convincing:** high for clearly modal objects. QMUL's weapon study found modal sounds were synthesized
  convincingly but broadband ones were not (VERIFIED, review summary).
- **Cost:** one two-pole resonator per mode. Typically 5-50 modes per object.
- **Our sources:**
  - Rail joint clicks and the wheel-rail "ring".
  - Fence posts and gates in the farmyard, grain bin and steel shed pings, and machinery clanks.
  - Hail on metal roofs during storms.
  - Guardrail resonance, and the bridge expansion-joint thump as a car crosses.

### 2.4 Stochastic event models (PhISEM and particle textures)

- **What it is:** Poisson-timed micro-events, each a short decaying noise burst or a modal or bubble "atom",
  shaped by a decaying system energy (VERIFIED, Cook).
- **Verron's generalization:** five "sound atoms" (modal impact, noise impact, chirp impact, narrow-band noise,
  wide-band noise), distributed stochastically in time and space. Fire, wind, rain, waves and gushes are built from
  them, and high-level controls map to atom parameters and densities (VERIFIED, via Schwarz's survey). In Verron's
  2012 AES paper the same controls drive both particle graphics and sound (SOURCE).
- **What it is good for:** granular-feeling natural sounds without recordings. Rain drops, gravel underfoot or
  under tires, crackle, insects as swarms, and leaves ticking.
- **How convincing:** good to very good for dense textures. Our inference is that it is weakest on single
  isolated events.
- **Cost:** cheap. Two one-pole filters plus the resonator per voice, and events are sparse (VERIFIED, Cook's cost
  note).
- **Our sources:**
  - Rain on canola, gravel, water and metal, each with a different atom.
  - Gravel shoulder crunch under tires.
  - Hail.
  - Aspen leaf flutter: dense ticks, where Farnell's "tree leaves" used gated filtered noise.
  - Fire crackle, if we ever have stubble burning.
- **Bonus:** Verron's coupling of visual particles and sound events matches how our scene already spawns particles
  (dust, rain) from code (UNVERIFIED, our inference).

### 2.5 Physical modeling: waveguides, mass-spring and finite differences

- **Digital waveguides** (Julius O. Smith): bidirectional delay lines model strings and tubes. Loss, dispersion and
  nonlinearity are lumped into loop filters, so the cost is a delay line plus a couple of filters per string or
  tube (VERIFIED, CCRMA PASP). Karplus-Strong is the special case (VERIFIED, review).
  - Good for strings, tubes, resonant cavities, and exhaust pipes (Farnell's car uses a "warped waveguide" exhaust,
    VERIFIED).
- **Mass-spring and CORDIS-ANIMA style networks** (Cadoz et al.): lumped masses and springs integrated at audio
  rate. They are flexible, but cost grows with the node count and stability limits the stiffness (UNVERIFIED,
  general knowledge).
- **Finite-difference time-domain** (Bilbao, *Numerical Sound Synthesis*): the most accurate, and orders of
  magnitude costlier. It is used offline, or for small 2D instruments (Allen et al. simulate at 128 kHz, VERIFIED,
  survey).
- **For our scene:** waveguides for the train horn's air column (optional, since additive likely suffices), engine
  exhausts, slough-reed resonances, and any vibrating fence wire coupled to wind (the Aeolian harp, below).
  Mass-spring and FDTD are not worth it for us (UNVERIFIED judgment).

### 2.6 Aeroacoustic compact sources (Selfridge, Reiss, Avital)

This is the most directly useful physics for a wind-driven world. All of the following is VERIFIED from the AES
141 paper, the ICSV 2017 harp paper and the 2017 *Applied Sciences* swing paper.

- **Frequency:** St = f d / u. The lift-dipole Strouhal number is about 0.2, and the drag dipole is about 0.4 at
  roughly one tenth the amplitude. St depends on Reynolds number Re = ρ d u / μ through St = λ + τ/√Re, with
  tabulated constants per Re band (Roshko-style data). St jumps to about 0.45 in the critical region
  (Re 2×10^5 to 10^6).
- **Bandwidth:** Δf/f grows roughly linearly with Re, as 4.624×10⁻⁵ Re + 0.98 percent up to Re ≈ 193 000, so the
  Q of each bandpass follows the wind.
- **Gain:** lift-dipole intensity scales as u⁶ with a sin²θ cos²φ directivity and a Doppler term. Wake noise
  scales as u⁸, is roughly brown noise above the fundamental, and is highpassed at f_l.
- **Harmonics:** 3f_l at 0.6 I_l and 5f_l at 0.1 I_l for lift; 2f_l and 4f_l for drag at 0.1 and 0.0125 I_l.
- **Implementation:** about 5 bandpass filters plus one brown-noise wake per compact source. Objects are lines of
  compact sources: 8 for a sword, with harmonics pruned to 3f_l for cost.
- **How convincing:** for swung objects (broom handle, baseball bat, golf club, wooden and metal swords),
  participants rated the model as plausible as recordings for most objects, the sword being the exception. The
  Aeolian harp matched spectral-modeling synthesis but stayed below recordings.
- **Lock-in for wires:** when the shedding frequency approaches a string's natural mode, vortex-induced vibration
  locks the tone to the string mode. That is what makes fences and wires "sing" (VERIFIED, harp paper).

What it means for our scene, computed with ρ = 1.2, μ = 1.8×10⁻⁵ (UNVERIFIED arithmetic, but straight from the
equations above):

| Object | d | u | Re | f at St ≈ 0.2 |
|---|---|---|---|---|
| Barbed or fence wire | 2.5 mm | 4 m/s | ~670 | ~320 Hz |
| Barbed or fence wire | 2.5 mm | 8 m/s | ~1 330 | ~640 Hz |
| Power-line conductor | 25 mm | 8 m/s | ~13 000 | ~64 Hz (a low moan) |
| Aspen twig | 5 mm | 6 m/s | ~2 000 | ~240 Hz |

Because the u⁶ gain makes these sources inaudible in light air and prominent in a gust, they become a natural gust
indicator tied to our shared `wind` field. Selfridge's propeller model (Audio Mostly 2017) and Xu and Liu's
rotating-blade model are the starting points for turbine "swish", together with the amplitude modulation at blade
passing frequency (SOURCE and UNVERIFIED respectively).

### 2.7 Source-filter (vocal) models

- **What it is:** a pulse or glottal source through formant resonators. This is Farnell's mammals (VERIFIED) and
  the trachea stage of Farnell's birds (VERIFIED).
- **Bird syrinx alternatives:** Smyth and Smith model the syrinx as a physical source with a tracheal tube (DAFx
  2002, SOURCE).
- **Zúñiga and Reiss (AES 2019):** extract frequency and amplitude envelopes from a recording, fit cubic Bézier
  curves with particle-swarm optimization, and drive one sine plus its odd or odd-and-even harmonics. They did 36
  species, with a real-time web demonstrator, and objective features matched most of the recording's (VERIFIED).
  - That pipeline needs a recording only at *design time*. To stay sample-free, we can hand-author the Bézier
    contours from published spectrograms and field-guide descriptions (UNVERIFIED, our proposal).
- **Our sources:** cattle lowing (source-filter), waterfowl quacks (Farnell's non-oscine syrinx plus noise), frogs
  (Farnell), and songbirds (meadowlark, red-winged blackbird, sparrows) as sine-plus-harmonics with authored
  contours.

### 2.8 Granular and concatenative synthesis

- **What it is:** overlap-adding short grains, either from a corpus selected by descriptors (Schwarz) or under a
  statistical model of grain recombination (VERIFIED, Schwarz survey).
- **How convincing:** concatenative is "highly effective" for texture synthesis (VERIFIED, review citing Schwarz).
- **Why it is excluded:** both require recordings. The review excludes them from procedural audio for that reason
  (VERIFIED), and so does our rule.
- **What survives:** granular *mechanics* over synthesized grains. A grain can be a modal ping, a bubble chirp or a
  noise burst, which is exactly PhISEM and Verron's atoms. Farnell's chapter 21 covers granular methods (VERIFIED,
  index).

### 2.9 Statistical sound textures (McDermott and Simoncelli 2011)

All of the following is VERIFIED from the PMC full text.

- **Model:** 30 cochlear bandpass filters on an ERB scale (52-8844 Hz). Subband envelopes are compressed with a
  0.3 power and downsampled to 400 Hz, then 20 modulation filters run from 0.5-200 Hz.
- **Statistics:** 1515 in all. Marginal moments (mean, variance, skew, kurtosis), cross-band envelope correlations,
  modulation power, and two classes of modulation correlations.
- **Synthesis:** start from noise and iteratively impose the statistics by conjugate gradient. Stop at 30 dB SNR or
  60 iterations, and drop non-converged runs. No runtime is reported.
- **Results:**
  - Marginals alone fail. Adding the correlations yields recognizable, natural textures.
  - Most sounds were rated above 4 out of 7 for realism.
  - Failures (below 2 out of 7) were pitched sounds (bells, speech), rhythmic sounds (tapping, drums) and
    reverberant sounds.
  - Mixtures of distinct sources that overlap in channels (clicks plus slow modulations) also failed.

**For us:**

- **Not a runtime.** It is iterative and offline.
- **Excellent as a metric.** A "texture distance" from a synthesized clip to the statistics of a reference could
  join gold share and frame time in the harness. A reference can be Matt's own field recording kept out of git like
  `reference/drive/`, or statistics computed once and stored as numbers. That way no sample ships and the metric
  still measures (UNVERIFIED, our proposal).
- **A recipe for a cheap runtime.** The 2025 TexEnv synthesizer is exactly filtered-noise subbands times envelopes,
  fitted with a differentiable McDermott-style loss (VERIFIED, arXiv 2506.04073). Its fitted models beat
  NoiseBandNet on rain, river, waterfall and wind by FAD, and they fail on the same pitched, rhythmic and
  reverberant cases. That is a subtractive filterbank we could run in an AudioWorklet with parameters fitted
  offline.

### 2.10 CFD-precomputed sound textures (Dobashi)

Offline CFD produces vortex-sound textures per object shape, and runtime playback is indexed by speed (VERIFIED,
abstract and survey). It is convincing for swords and wind cavities. However, it is in effect precomputed audio, and
the Selfridge equations reach comparable perceptual results analytically (VERIFIED for swing). **Skip**, unless
some aeroacoustic case has no closed form (UNVERIFIED judgment).

### 2.11 Neural and differentiable DSP

- **DDSP** (Engel et al., ICLR 2020): a neural net predicts the controls of an interpretable harmonic-plus-filtered-
  noise synthesizer with reverb (VERIFIED). The DSP half is exactly the additive plus subtractive model above. The
  net half maps pitch and loudness to roughly 100 harmonic amplitudes and 65 noise-band magnitudes per frame
  (VERIFIED, from their parameter count).
- **NoiseBandNet** (Barahona-Ríos and Collins 2023/24): neural control of a 2048-band noise filterbank for sound
  effects (footsteps, thunderstorm, knocking, metal). It beats DDSP's filtered-noise baseline in 9 of 10 categories
  (SOURCE).
- **Zong and Reiss** (ICASSP 2025): a real-time neural synthesizer guided by a physically inspired model, which
  inherits that model's control interface (SOURCE, abstract).
- **The Hayes et al. DDSP review** (Frontiers 2024) covers the area, and flags optimization pathologies and
  robustness as open problems (SOURCE).
- **The 2023 JAES review's position:** neural audio synthesis is high quality but "not procedural", because control
  is limited. Their example is a neural footstep matching recordings for a single step, with no walking, running
  or firmness control (VERIFIED).
- **For us:** a neural net at runtime breaks the "every asset from code" spirit (weights are data) and complicates
  determinism and cost. The defensible use is offline: fit the parameters of our hand-built DSP models
  (filterbank envelopes, modal frequencies, Bézier contours) against reference statistics with a differentiable
  loss, then ship only numbers and DSP (UNVERIFIED, our recommendation).

## 3. Scene source map

These are recommended techniques per source. The convincing column is our expectation from the evidence above
(UNVERIFIED unless a row cites a test).

| Source | Primary technique | Secondary | Expected realism | Notes |
|---|---|---|---|---|
| Wind bed and gust | Subtractive, Farnell gust/squall control | Delayed per-region copies | Good | Share our visual `wind` field so sound gusts arrive with the visual gust |
| Canola and cereal rustle | Subtractive with stochastic ticks (PhISEM) | Density follows `canopyTilt` and wind speed | Good | High band; distance lowpass |
| Aspen bluffs (leaf flutter) | PhISEM ticks plus bandpassed noise | Aeolian twigs | Good | Aspens "quake" at modest wind; dense high ticks |
| Fence wire, power lines | Aeolian compact sources plus harp lock-in | Wake noise | Good (as plausible as recordings for swung objects) | Physically tied to wind speed and wire diameter |
| Wind turbines | Broadband noise amplitude-modulated at blade pass | Rotating-blade FW-H (Xu and Liu), tonal gearbox | Fair to good | Swish modulation is the identity cue |
| Rain | PhISEM or Verron atoms per surface (drops on leaves, soil, water bubbles, metal modal) | Subtractive bed | Good (bed), fair (close drops) | Bubbles alone rated poorly in the LOAD test |
| Thunder | Farnell N-wave plus multitap delays plus rumble | Distance lowpass | Fair at best | QMUL found no procedural thunder close to a recording; an improved model followed |
| Highway traffic | Engine (firing pulses plus exhaust waveguide) plus tire noise (speed-scaled filtered noise) | Doppler, ground effect | Good (similar plausibility to granular in an ABX test) | Fu 2021 thesis is the reference for pass-bys and flow |
| Trains | Diesel engine model, modal rail-joint impacts at wheel-spacing rhythm, additive horn | Wheel squeal (modal) | Good | Rhythm of joint clicks from wheel base and speed |
| Farm machinery | Engine model plus modal clanks plus mechanical periodic noise | Fans (Farnell 23) | Fair to good | |
| Sloughs: water and waterfowl | Bubble sines (Farnell 13, van den Doel) | Duck syrinx plus noise | Fair (water), good (ducks) | |
| Songbirds | Sine plus harmonics with authored Bézier contours | Farnell syrinx and trachea | Good | Zúñiga and Reiss did 36 species this way |
| Insects | Farnell recipes (bee, fly, cricket, cicada); swarms as summed detuned voices | | Good | Honeybee swarm 3-D synthesis (Pekonen and Jylhä 2009) |
| Cattle | Source-filter (cord plus tract) | | Fair | Farnell's cow is undocumented; tune formants by ear |
| Footsteps (if a walking camera) | Cook's walking (PhISEM, GRF envelope), Farnell 26 | | Good | Gravel, grass, dirt presets exist |
| Night ambience | Crickets, frogs (Farnell) | Distant train and highway | Good | |

## 4. Evidence on realism

All VERIFIED unless noted.

- **Evaluation is the field's weak spot.** Of 99 papers, 45 had no evaluation and 15 had only "proto-evaluation".
  Only 18 had comparative subjective tests (JAES 2023). Earlier, in 2011, only 7 of 94 texture papers had any
  perceptual test.
- **Wins:** swung objects were as plausible as recordings (Selfridge 2017). Procedural traffic matched granular
  traffic in plausibility under most conditions (Fu 2021, abstract). Medium and high detail fire came close to a
  recording (Durr et al. 2015). Additive synthesis was not significantly different from references across all
  classes (Moffat and Reiss 2018, SOURCE).
- **Losses:** thunder ("no procedural model for thunder performed at all close to a real recording", per the
  review's summary of Reiss, Tez and Selfridge). Bubbles and water (rated very low in the LOAD test). The Aeolian
  harp stayed below recordings. Statistical synthesis fails on pitched, rhythmic and reverberant sounds.
- **Implication:** budget tuning time per source and listen in context. Matt's ear is the final metric, and the
  texture statistics can be the objective one.

## 5. Cost, determinism and level of detail for our runtime

All UNVERIFIED engineering judgment unless tagged.

- **Budget:** a scene of about 200 active voices at 5-20 biquads or resonators each is about 1-4 k filters, roughly
  0.25-1 G multiply-adds per second. That fits one AudioWorklet thread in WASM or carefully written JS. Distant and
  massed sources (crops, rain, traffic) should be *aggregate* voices, one per region or band, not one per emitter.
  Liu et al.'s "sound source activator" for rain is the same idea (SOURCE).
- **Determinism:** every recommended model is a pure function of the seed, the parameters and the time step.
  - Use a counter-based PRNG (keyed by source id and sample index) so voices can be re-created identically.
  - Fix the summation order, because float addition is not associative.
  - Avoid `Math.random` and any GPU-side audio that might reorder sums.
  - This mirrors the visual rule "derived from (seed, cell, index) with nothing stored".
- **Level of detail:** QMUL's LOAD study supports a near/far split. Low detail was clearly worse for fire, and
  medium and high were indistinguishable (VERIFIED). Near sources get events and modes; far sources collapse into
  the shaped-noise bed of their region.
- **Control rate:** most control signals (wind, gust, density) can run at visual frame rate or slower and be
  interpolated. Only event timing and impacts need audio-rate precision. van den Doel et al. stress near-audio-rate
  contact forces for impacts (VERIFIED, survey).

## 6. Gaps and handoffs

- **Moffat and Reiss TAP 2018 per-class results.** The full text was blocked (403). It is worth reading for which
  technique wins per class (rain, fire, wind, footsteps). Next step: QMRO handle 123456789/36964, or Moffat's 2019
  thesis.
- **Verron and Drettakis 2012 full text.** HAL blocked automated fetch. The atom definitions here come via Schwarz's
  survey.
- **Wind turbine sound specifics:** blade-pass amplitude modulation depth and spectrum. This lane only found Xu and
  Liu via the survey. That belongs to a per-source lane.
- **Fu 2021 thesis internals:** the engine and tire synthesis details (the PDF download truncated). Belongs to the
  traffic lane.
- **Farnell's book text** (not just the patches): the chapters on wind, fans and helicopter would add the reasoning
  behind each patch. The patches themselves are freely readable at the MIT Press code site.

## Sources

- Farnell, *Designing Sound*, MIT Press code index and practicals 11, 13, 15, 17, 18, 22, 26, 27, 28, 29:
  https://mitp-content-server.mit.edu/books/content/sectbyfn/books_pres_0/8375/designing_sound.zip/index.html
  (VERIFIED; each `practicalNN.html` read)
- *Designing Sound in SuperCollider*, Wikibooks:
  https://en.wikibooks.org/wiki/Designing_Sound_in_SuperCollider/Print_version (VERIFIED, partial)
- Menexopoulos, Pestana and Reiss, "The State of the Art in Procedural Audio," JAES 71(12), 2023:
  https://joshreiss.github.io/documents/2023/Procedural%20audio%20review.pdf (VERIFIED, full text)
- McDermott and Simoncelli, "Sound texture perception via statistics of the auditory periphery," *Neuron* 71(5),
  2011: https://pmc.ncbi.nlm.nih.gov/articles/PMC4143345 (VERIFIED, first 100 k chars)
- Selfridge, Reiss, Avital and Tang, "Physically Derived Synthesis Model of an Aeolian Tone," AES 141, 2016:
  https://joshreiss.github.io/documents/2016/Selfridge%20Reiss%20AES141%202016.pdf (VERIFIED)
- Selfridge, Moffat, Reiss and Avital, "Real-Time Physical Model of an Aeolian Harp," ICSV 2017:
  https://joshreiss.github.io/documents/2017/Selfridge%20Moffat%20Reiss%20Avital%20-%20ICSV2017.pdf (VERIFIED)
- Selfridge, Moffat and Reiss, "Sound Synthesis of Objects Swinging Through Air Using Physical Models," *Appl. Sci.*
  7(11) 1177, 2017: https://www.mdpi.com/2076-3417/7/11/1177 (VERIFIED)
- Selfridge et al., "Creating Real-Time Aeroacoustic Sound Effects Using Physically Derived Models," JAES 66(7/8),
  2018; Selfridge PhD thesis 2019: https://qmro.qmul.ac.uk/xmlui/handle/123456789/58445 (SOURCE)
- Durr, Peixoto, Souza, Tanoue and Reiss, "Implementation and Evaluation of Dynamic Level of Audio Detail," AES 56,
  2015: https://joshreiss.github.io/documents/2015/Durr%20et%20al%20-%20AES56%20-%202015.pdf (VERIFIED)
- Zúñiga and Reiss, "Realistic procedural sound synthesis of bird song using particle swarm optimization," AES 147
  e-Brief 555, 2019: https://joshreiss.github.io/documents/2019/20578.pdf (VERIFIED)
- Moffat and Reiss, "Perceptual Evaluation of Synthesized Sound Effects," ACM TAP 15(2), 2018,
  doi:10.1145/3165287: https://qmro.qmul.ac.uk/xmlui/handle/123456789/36964 (SOURCE)
- Cook, "Modeling Bill's Gait: Analysis and Parametric Synthesis of Walking Sounds," AES 22, 2002:
  https://soundlab.cs.princeton.edu/publications/billsgait.pdf (VERIFIED)
- STK `Shakers` class (PhISEM, PhOLIES): https://ccrma.stanford.edu/software/stk/classstk_1_1Shakers.html
  (VERIFIED); STK class list: https://ccrma.stanford.edu/software/stk/classes.html (VERIFIED)
- PhISM overview (Scavone course notes): https://caml.music.mcgill.ca/~gary/618/week12/phism.html (VERIFIED)
- Cook, *Real Sound Synthesis for Interactive Applications*: https://www.cs.princeton.edu/~prc/AKPetersBook.htm
  (VERIFIED, no TOC); TOC via https://www.routledge.com/Real-Sound-Synthesis-for-Interactive-Applications/Cook/p/book/9781568811680
  (SOURCE)
- Smith, *Physical Audio Signal Processing*, digital waveguide models:
  https://ccrma.stanford.edu/~jos/pasp/Digital_Waveguide_Models.html (VERIFIED)
- Schwarz, "State of the Art in Sound Texture Synthesis," DAFx 2011:
  https://dafx.de/paper-archive/2011/Papers/30_e.pdf (VERIFIED, scanned)
- Dobashi, Yamamoto and Nishita, "Real-time rendering of aerodynamic sound using sound textures based on
  computational fluid dynamics," SIGGRAPH 2003: https://history.siggraph.org/?p=115926 (VERIFIED, abstract)
- Liu and Manocha, "Sound Synthesis, Propagation, and Rendering: A Survey," 2020/21:
  https://arxiv.org/pdf/2011.05538 (VERIFIED, scanned: modal, aerodynamic, flame, liquid sections)
- van den Doel, Kry and Pai, "FoleyAutomatic," SIGGRAPH 2001:
  https://www.cs.mcgill.ca/~kry/pubs/foleyautomatic/foleyautomatic.pdf (SOURCE)
- van den Doel, "Physically based models for liquid sounds," ACM TAP 2(4), 2005 (SOURCE)
- Liu, Cheng and Tong, "Physically-based statistical simulation of rain sound," SIGGRAPH 2019:
  https://history.siggraph.org/learning/physically-based-statistical-simulation-of-rain-sound-by-liu-cheng-and-tong/
  (SOURCE)
- Chadwick and James, "Animating Fire with Sound," SIGGRAPH 2011 (VERIFIED via survey summary)
- Verron and Drettakis, "Procedural Audio Modeling for Particle-Based Environmental Effects," AES 133, 2012:
  https://hal.science/hal-00759818 (SOURCE; atoms VERIFIED via Schwarz)
- Fu, *Auralisation of Traffic Flow using Procedural Audio Methods*, PhD thesis, York, 2021:
  https://etheses.whiterose.ac.uk/28802 (VERIFIED, abstract)
- Engel, Hantrakul, Gu and Roberts, "DDSP: Differentiable Digital Signal Processing," ICLR 2020:
  https://arxiv.org/abs/2001.04643 (VERIFIED, abstract and method)
- Gutiérrez, Font, Serra and Wyse, "A statistics-driven differentiable approach for sound texture synthesis and
  analysis" (TexStat/TexEnv), 2025: https://arxiv.org/html/2506.04073v1 (VERIFIED)
- Barahona-Ríos and Collins, "NoiseBandNet," 2023: https://arxiv.org/abs/2307.08007 (SOURCE)
- Zong and Reiss, "Learning Control of Neural Sound Effects Synthesis from Physically Inspired Models," ICASSP
  2025: https://arxiv.org/abs/2503.08806 (SOURCE, abstract)
- Hayes et al., "A review of differentiable digital signal processing for music and speech synthesis," Frontiers in
  Signal Processing, 2024: https://arxiv.org/abs/2308.15422 (SOURCE)
- QMUL Nemisindo launch: https://www.qmul.ac.uk/news/latest-news/2021/se/queen-mary-spinout-nemisindo-launches-online-sound-design-service-based-on-procedural-audio-technology-.html
  (SOURCE)
