# Shipped games and engines: procedural, generative and systemic audio in production

Sound lane 02. Researched 2026-12-02. Question: what have shipped games and engines actually generated at runtime
versus played from recordings, why, what did the teams say worked or failed, and what made a large outdoor
ambience feel alive?

**Tags.** VERIFIED = we fetched and read the URL this session (for some Audiokinetic pages, an archived copy, noted).
SOURCE = search-result snippet only, page not read. UNVERIFIED = general knowledge or our inference. Our own
proposals for fields are tagged PROPOSED.

---

## Bottom line

1. **Production almost never synthesized nature ambience, and the most cited procedural-audio director argues
   against it.** No Man's Sky, the flagship "procedural audio" game, synthesized only "the creature vocals and
   background fauna"; ambience and weather were "lots of original recordings". Paul Weir: "I'm not generally in
   favour of using it to create wind or rain effects ... Wind can be cold, gentle, spooky, reassuring ... it's a lot
   harder to do this with synthetic sound." (VERIFIED, Weir Q&A.) Our no-samples rule puts us off the beaten path.
   The bar we have to clear is emotional character, not just plausibility.
2. **What did ship as synthesis follows a clear pattern: noise-shaped, parametric, high-variation sounds.** These are
   wind and whoosh (SoundSeed Air; Breath of the Wild's noise-based wind; Just Cause 4's traffic whoosh), "noise-based"
   assets such as AC units and bicycles (GTA V's AMP), engine intake and transmission (GTA V), creature voices
   (NMS VocAlien), and impacts by modal resynthesis (Crackdown 2). Fournel's criteria predict this list: the sound is
   repetitive, large in memory, needs a lot of control, depends on physics, or has "too many of them to be designed".
   (VERIFIED.)
3. **What makes outdoor ambience feel alive is the placement system, not the sound source.** Every strong open world
   uses the same recipe. They lay down a quiet base bed, then add point-source one-shots spawned around the listener
   from world data and gated by time of day and weather, and they treat distance as its own variant, not just
   attenuation. Breath of the Wild placed birds by rule on trees (not shrubs, stumps or dead trees) and insects on
   damp ground, from an ecosystem map, tuned by time and tree density. Horizon spawns per-bird "interactive sound
   patches" by habitat. Ghost of Yōtei plays bird, insect, amphibian and wind-gust one-shots "procedurally based on
   sub-biomes around the listener" and has "no ambisonic beds in the game at all". (VERIFIED.) This recipe carries
   straight over to synthesis: a synth voice simply replaces each sample.
4. **Wind audio is driven by the game's wind state and localized around the listener.** The Witcher 3 drives blend
   containers from wind intensity, and animal ambiences respond to wind and rain. CRI's example uses two inputs,
   WindPower and TreeDensity. Breath of the Wild builds wind "using noise as a base" with three emitters rotating
   around the player. Yōtei uses a four-mono-emitter wind rig. Ghost of Tsushima's gusts "sound like tall grass
   rustling on your one side and clacking bamboo on the other". (VERIFIED.) In practice, wind is what moves the air
   plus whatever vegetation it is blowing through.
5. **Emitter count is the scaling problem, and it grows fast.** GTA IV to GTA V ambience went from 86 zones, 57 rules
   and 198 static emitters to 949 zones, 1210 rules and 518 static emitters. NMS's "voice allocation can jump around
   substantially", so the team used "a lot of voice limiting based on distance". Frostbite's HDR audio makes loudness
   the priority and "functions as a culling algorithm". Frontier argues for mixing on "context and perceived
   impression rather than raw distance". (VERIFIED.) We need a voice budget and loudness-ranked culling from day one.
6. **"Generative music" in production means rule-driven playback of recordings, not synthesis.** Weir called Pulse
   "a glorified random file player". Spore's planets play "a different sample every 10 to 30 seconds", and its
   ambient music recreated Eno's "Shuffler". Minecraft's cave sounds fire when a hidden "mood" counter, fed by sampling
   darkness, reaches 100%. (VERIFIED.) Spore ran its Pd-based music hardest in the editors, where the simulation was
   idle and CPU was free.
7. **Engines: granular resynthesis of recordings won, and pure synthesis lost.** One sound designer described early
   synthesized engines as sounding like "weed-whackers". GTA V uses a granular engine but *synthesizes* intake,
   induction and transmission, and blends samples with synthesis for traction and aero. (VERIFIED.) Without samples,
   highway traffic heard from the ditch is mostly tire and aero noise, which suits synthesis. The tonal engine at
   close range is the hard case. (UNVERIFIED inference.)
8. **Fournel's method advice is the most useful single idea for us.** He says to work top-down (analyze the target
   sound, then choose a model) rather than bottom-up (simulate the physics), and to "think asset models, not assets".
   He also says "procedural audio is not necessarily more CPU expensive" and that it is "not a magic wand". (VERIFIED.)
   Wargaming's rain was built exactly this way. The designer analyzed the spectrum, read the bubble-acoustics paper,
   then built layered noise plus sine "drops" driven by a single Rain_intensity parameter. (VERIFIED.)
9. **Engines now ship real-time DSP graphs as a first-class source type.** Unreal MetaSounds is a "Digital Signal
   Processing (DSP) rendering graph" with sample-accurate triggers and audio-rate modulation, compiled to static C++.
   Godot's AudioStreamGenerator expects a script to push frames and warns that GDScript is too slow, recommending
   C#/GDExtension or an 11-22 kHz mix rate. (VERIFIED.) The Godot note matters for README's "Godot later" path.
10. **The closest artistic precedent is Proteus, and the closest technical precedent is Breath of the Wild.**
    Proteus gave each visible thing its own sound or motif and let the player's walk "re-compose" the soundscape.
    Breath of the Wild has no looping overworld music, uses ambient sound as the default, places emitters by rule and
    synthesizes wind from noise. (VERIFIED.)

---

## 1. Generated versus sampled, by title

| Title / system | Generated at runtime | Sampled | Why (as stated) | Tag |
|---|---|---|---|---|
| No Man's Sky (2016) | Creature vocals (VocAlien vocal-tract synth), background fauna | Ambience, weather, wind, rain, vehicles, UI, music stems | Synthesis "only makes sense if it solves a problem"; too "expensive and risky" to use widely | VERIFIED |
| NMS Pulse music | Rule-driven selection, pitch, pan, timing | All 65daysofstatic material | Non-linear game; avoid repetition | VERIFIED |
| Spore (2008) | Music sequencing, harmony and counterpoint scripts in EAPd (Pure Data), editor music reacting to parts | Drum and instrument samples, Eno's sounds, creature voices (recorded actors plus animal recordings, processed) | Music that "doesn't repeat" and responds to play | VERIFIED |
| GTA V (2013) | Intake/induction, transmission, part of traction/aero; AMP noise-based assets | Granular engine from in-motion recordings; nearly everything else | "dynamic assets, fidelity, memory" | VERIFIED |
| Crackdown 2 (2010) | Impact variations from modal models fitted to recordings | Source impact recordings | Less console memory than multiple clips | VERIFIED |
| Breath of the Wild (2017) | Wind "using noise as a base"; rule-placed emitters | Grass footsteps, birds, insects, water | Make the open air feel present without a music loop | VERIFIED |
| Ghost of Tsushima / Yōtei | Placement and timing of one-shots by sub-biome; gust routing on splines | All content recorded (bamboo flute for gusts; Hokkaido wildlife for Yōtei) | Small team, world 14x the studio's previous | VERIFIED |
| Horizon Zero Dawn (2017) | Spawning of per-bird sound patches by habitat | Bird and environment recordings | Place "large parts of the content automatically" | VERIFIED |
| Just Cause 4 | Traffic whoosh-by (brown plus white noise synth in FMOD) | Rest | More control over the whoosh | VERIFIED (via Splice) |
| Peggle Blast (mobile) | Most SFX built from Wwise synths | Special cases only | Tiny memory budget | VERIFIED (via Splice) |
| SoundSeed Air (Wwise) | Wind and woosh, fully synthesized | none needed | "virtually no runtime memory and CPU" | VERIFIED (product page) |
| Dreams (2020) | Granular playback, oscillator, effects | Samples cut into slices | User creation tool | VERIFIED |
| Minecraft | Nothing synthesized; rule-timed playback (mood counter, per-sound chances) | All | n/a | VERIFIED |

---

## 2. Per title and system

### 2.1 No Man's Sky (Hello Games, audio director Paul Weir)

- **Definitions he uses.** "Generative means it is a randomised process with some rules of logic to control the range
  of values, it does not need to be interactive. Procedural ... involves real-time synthesis that is live and
  interactive, controlled by data coming back from the game systems." (VERIFIED, Weir Q&A.)
- **Scope.** "Very little of the audio is procedurally created, only the creature vocals and background fauna. At the
  moment it's too expensive and risky to widely use this approach." (VERIFIED.)
- **VocAlien.** This is a physically modeled vocal-tract synthesis plugin, the subject of the GDC 2017 talk "The Sound
  of No Man's Sky" (VERIFIED, GDC Vault overview). It was prototyped in Flowstone, hosted in Wwise through a VST bridge
  written by Sandy White, then rewritten in C++ for PS4/PC. "VocAlien is not just a synthesiser, it's several
  components, including a MIDI control surface and MIDI read/write module." (VERIFIED.) Weir *performed* each creature
  archetype's vocal "energy" live on a tablet, the performances were captured, and real-time creature data then warped
  them in game (VERIFIED, Kill Screen; Splice). The vocal cords, pharynx and mouth interact in White's model (SOURCE,
  New Yorker snippet). **Lesson:** a synthesizer was played by a human and then varied by data. Pure parameter
  randomization was not the method.
- **CPU and voices.** "VocAlien is very efficient and on average our CPU usage is low. However ... where we can't
  predict the range of creatures or sound emitting objects on a planet, the voice allocation can jump around
  substantially. We have to use a lot of voice limiting based on distance." (VERIFIED.)
- **Ambience driven by game state.** The game passes "what planet biome you're on, what the weather is doing, where you
  are relative to trees, water or buildings, whether you're close to a cave or in a cave, underwater, in a vehicle".
  For example, a 'storminess' RTPC combined with an indoor flag let a designer add interior "shakes and creaks" without
  a programmer. (VERIFIED.)
- **Pulse.** "Really just a glorified random file player with the ability to control sets of sounds based on gameplay
  mechanics." An instrument is a set of variations placed on a 'canvas' with logic for how often it plays, plus its
  pitch, pan and volume. There are four soundscape types: planet, space, wanted and map. Dropping WAVs into the tool
  generates the Wwise XML. (VERIFIED.) The sessions of 65daysofstatic were mined for parts after the album was done
  (VERIFIED, Vice; Laced).
- **Mixing randomness.** "I always know the upper and lower limits of any sound and so over time you reach a reasonably
  satisfactory equilibrium in the mix ... you're never going to have a perfect mix with this type of title, so just
  embrace the chaos." (VERIFIED.)
- **Against synthetic wind and rain.** This is quoted in the bottom line. He also says, "It's still a poor way to create
  realistic sounds." (VERIFIED.)

### 2.2 Spore (Maxis/EA, Kent Jolly, Aaron McLeran, with Brian Eno)

- **EAPd.** EA's customized Pure Data drove the music. Jolly's demo used a metronome that triggers a random drum each
  beat and loops every eight beats, and changing the seed changes the rhythm. Scripts added pitch, harmony and
  counterpoint, could switch keys, and synced counterpoint to basslines. (VERIFIED, GameSpy via moredarkthanshark;
  BeyondSims.)
- **World-driven.** In the creature editor, instruments change with menus, short themes play when parts are added, a
  beak adds a bird-like screech, and combat parts shift the music to a minor key. Sessions start energetic and slow
  down after long play. (VERIFIED.) On planets, "a system plays a different sample every 10 to 30 seconds" with set
  volume and pan ranges (VERIFIED, Mix).
- **Design goal.** Music that is "not distracting, doesn't repeat, is playful". McLeran: "composing in probabilities"
  (VERIFIED). Eno's week with the team went from random notes on day one to "filter notes into scales and modes" on
  day two (VERIFIED).
- **Cost.** "Our biggest concessions were CPU-oriented." There was little 5.1 "for CPU reasons", and late LOD thinning
  limited some sounds to a handful of simultaneous instances. Music was heaviest in the editors, where the simulation
  is idle. (VERIFIED, Mix; GameSpy.)
- **Creature footsteps** depended on foot size, count and surface. Larger feet got a lower high-pass, and left/right
  feet were assigned by bisecting the creature. This is parametric control of samples. (VERIFIED, Mix.)
- Jolly's later Pd paper, "Usage of Pd in Spore and Darkspore", returned 403 to us (SOURCE). The 2008 talk audio is on
  archive.org (VERIFIED listing; we did not listen).

### 2.3 Middleware procedural plugins

- **SoundSeed Air (Wind, Woosh).** Wind "creates seamlessly looping exterior ambiences, aircraft engines and other air
  displacement based special effects". The product page claims "an infinite variety of wind and whoosh effects using
  virtually no runtime memory and CPU", game variables such as "speed and distance" connected to parameters, and use
  "alone or combined as a layer with other pre-recorded sounds". (VERIFIED, archived product page 2019.) The Wwise
  handbook has sections "SoundSeed Wind - Deflectors / Properties / RTPC" (SOURCE). Wind is modeled as air over a
  set of virtual deflector objects, each a resonant band, with time-varying speed and gust automation (UNVERIFIED
  detail; the docs pages would not load).
- **SoundSeed Impact** does modal resynthesis of impacts, and **SoundSeed Grain** is a granular source (SOURCE;
  Audiokinetic pages refused automated fetches).
- **Fournel on Heavenly Sword:** "about 30 Mb of whooshes on disk, about 3 Mb in memory at all times", the case for a
  synthesized whoosh (VERIFIED, CEDEC slides).
- **AudioGaming AudioWeather/AudioWind/AudioRain** shipped as an FMOD weather system in 2012. AudioWind was used in film
  (Django Unchained). We found no confirmed game credit. (SOURCE.)
- **REV (Crankcase Audio)** splits engine recordings into individual firing cycles and plays them faster by skipping
  cycles and slower by repeating them. Its makers say a model takes "on the order of 10 minutes" against "3 to 4 days"
  for loops. (VERIFIED, Designing Sound.) Mad Max used it (SOURCE). **AudioMotors** (AudioGaming) shipped in WRC 5
  (SOURCE).

### 2.4 Nicolas Fournel (SCEE, later Tsugi/GameSynth)

- **Definition** (CEDEC 2010 slides): "Real-time sound synthesis with control parameters coming from other
  sub-systems." Existing systems then were SoundSeed, AudioGaming and SCEE's Spark. (VERIFIED.)
- **When to use it.** It suits sounds that are "Repetitive (footstep, impacts)", have a "Large memory footprint (wind,
  ocean waves)", "Require a lot of control (car engine, creature vocalizations)", are "Highly dependent on the game
  physics", or come in "Just too many of them to be designed (vast universe ...)". (VERIFIED.)
- **Models shown.** Wind is noise plus bandpass filters (top-down), contrasted with CFD aerodynamic sound (bottom-up,
  Dobashi et al.). Whoosh uses Kármán vortex shedding, approximated more cheaply by subtractive synthesis. Bubbles and
  rain use damped sinusoids with frequency from radius, and "statistical distributions used to generate streams /
  rain". Solids use modal synthesis with impact versus friction excitation. Creatures use a Kelly-Lochbaum waveguide
  vocal tract with a glottal oscillator. (VERIFIED.)
- **Cons.** "Still harder to implement and to debug", owing to a lack of trained people, tools, runtimes and
  ready-to-use models. Patching "requires a PhD in mechanics, animal anatomy, physics". Vendor models are "limited to
  the idea the vendor has of the sound". (VERIFIED.)
- **Interview (2012).** A wind model might be "a few dozen bytes of filter coefficients". He says "very few models would
  support a blind test with recordings", calls procedural audio "just an extra tool in your toolbox, not a magic wand",
  and says "this bottom-up approach has failed for a number of reasons". For a horde, he suggests rendering procedural
  variants offline and keeping a live model only for the nearest creature. Less important background ambience can get
  by on layering and randomization. (VERIFIED, Designing Sound.) The GDC 2010 talk "Procedural Audio for Video Games:
  Are We There Yet?" exists (SOURCE, Vault listing).

### 2.5 GTA V (Rockstar North, Alastair MacGregor, GDC 2014)

From the slides (VERIFIED):
- **Vehicles in layers:** "detail/close, mid and far", plus "Highways", "Distant one-shots" and "City noise". Distant
  traffic is its own system, not attenuated close cars.
- **Individual vehicle:** "Granular engine; Synthesised intake/induction, transmission; Combination of samples and synth
  for traction/aero; Suspension, chassis, rumble." The granular runtime separates engine and exhaust, uses a
  "Granular clock ... to sync oscillators", and "NPC engines use exported loop data". The expensive model is kept for
  the player.
- **AMP synthesis:** the motivation was "dynamic assets, fidelity, memory". It was "Particularly good for noise-based
  sounds", "Enabled sound-designer-authored effects chains", and gave "Real-time cost feedback".
- **Ambience growth:** GTA IV had 86 zones, 57 rules and 198 static emitters. GTA V had 949 zones, 1210 rules and 518
  static emitters.
- **Environmental audio:** "Environment produces sound; Affects sounds playing within it; Responds to sound", along with
  distance effects, occlusion, reflections, reverb, resonances and shockwaves.
- Splice quotes MacGregor: "There is no point in creating something that's cool and looks great but is too expensive
  to use in game." AC units and bicycle movement were AMP assets. (VERIFIED, Splice.)

### 2.6 Vehicle engines elsewhere (Designing Sound, 2014; VERIFIED)

- Crossfaded loops "remain the most widely used". Project CARS used 100+ wave files per car in FMOD. Forza 5 drives
  hundreds of physics parameters, with separate RPM for engine, turbo, supercharger and transmission, plus throttle,
  load, boost, clutch and gear.
- Synthesized engines sounded like "weed-whackers". Pitch-shifted loops are muddy low and chipmunk-like high, and
  granular interpolation "can sound synthetic".
- Greg Hill: the sound model is the instrument and the physics is the player.

### 2.7 Crackdown 2 (Microsoft Research, I3D 2011; VERIFIED)

"From a recorded impact sound, we compute a modal model, which we use to synthesize variations of the sound on the
fly." It "consumes less of the limited console memory" and was "in most cases indistinguishable from recorded clips"
when a residual was added. It shipped on Xbox 360 through existing middleware. This is the clearest shipped case of
synthesis winning a blind comparison, and it worked because the residual (the noisy part) carried the realism.

### 2.8 Ghost of Tsushima and Ghost of Yōtei (Sucker Punch)

- **Problem.** A small team, and a world "about 14 times larger" than any previous studio project. The GDC talk "Big
  World, Small Team: Designing a Scalable Ambience System" (Bansal, Meyer) covers an adaptive system reacting to "time,
  weather, region and other game parameters". (VERIFIED, Vault overview.)
- **Data-driven, with hand-placed exceptions.** "We control what species play when, where, and how often." Hand-placing
  emitters "would not be possible". Missions and shrine climbs kept hand-placed emitters and volumes. Biomes differ in
  biophony: dense forest is lush with birdsong, wetlands add amphibians and cranes, and the snowy highlands have black
  kites and sparse song, with EQ for snow absorption. (VERIFIED, A Sound Effect.)
- **Guiding wind.** Sound "travels on three splines pointing towards the player's current objective", one over the
  player and one about 5 m to each side. Gusts take on nearby terrain ("tall grass rustling on your one side and
  clacking bamboo on the other"). The team deliberately avoided a "magical quality" or "overt vocal layer" and used
  imperfectly played bamboo flute for breathy tonal layers. Mixing wind "from gentle breezes to full-on blizzards"
  without white-noise buildup was an ongoing challenge. (VERIFIED.)
- **Visual wind feeding systems.** Vorticles are summed "little spheres of wind", plus Perlin-modulated global wind and
  "no real modeling of fluid dynamics" (VERIFIED, Game Developer). Whether audio read the vorticles is not stated.
- **Yōtei revision (what they changed after Tsushima).** Tsushima "relied on a lot of looping sounds and events in our
  ambience that didn't move around the world". Yōtei moved to point sources: "There are no ambisonic beds in the game at
  all." One-shots of birds, insects, amphibians and wind gusts play "procedurally based on sub-biomes around the
  listener". "Sound Scenes" are emitter groups that spawn at random points in a drawn volume with time-of-day gating,
  minimum spawn distance and delay limits ("a huge reduction in implementation time"). Each asset has near, mid and far
  renders with baked reverb, EQ and delay, blended by distance, which "sounded better" than doing it live. The
  four-mono-emitter wind rig gained story-region layers (turbulent plains, tonal and whispery ridge). Rain reused the
  four-mono-emitter approach keyed to the material it hits. Rain and snow beds are 8-channel cubes, cheaper than
  36-channel ambisonics. (VERIFIED, A Sound Effect Yōtei.)

### 2.9 The Legend of Zelda: Breath of the Wild (Nintendo, CEDEC 2017)

From Game Watch's report (VERIFIED, Japanese, read via machine translation) and a translated thread (VERIFIED, gist):
- **Layers:** base noise, water, birds, insects, wind, grass footsteps. The base noise is "a faint air sound" that
  supports everything and changes indoors versus outdoors, near water, and with vegetation, time of day, creature
  activity and rain.
- **Wind:** built on a noise source, with **three emitters rotating around the character** so the wind wraps the player
  as they move.
- **Insects in big grassland:** a hex-shaped area, where the sound plays from a point inside the hex and the point moves
  with the player. This gives a localizable source instead of a diffuse wash.
- **Automatic placement (Jenkins):** birds near trees, excluding low shrubs, stumps and dead trees. Insects go on damp,
  soil- or turf-like ground where tall grass does not grow. An ecosystem map picks which sources to place, and the
  SLink tool adjusts them by time of day and tree density.
- **Music:** no looping overworld track. Sparse random piano phrases hide the loop, and environment sound is the
  default. Environmental effects pause during battle.

### 2.10 Horizon Zero Dawn (Guerrilla, Decima)

- Each bird is an "interactive sound patch that constantly keeps its eye out for changing circumstances", chosen from
  about 750 North American species. The system "constantly monitors the environment around you and 'spawns' these
  virtual 'birds'" by habitat. Sounds "remain locked to the same location (both horizontally and vertically)". Spawn
  logic "helped us place large parts of the content automatically". Rain on leaves responds "real time to changing
  conditions". (VERIFIED, PlayStation Blog.)
- The GPU procedural placement system assembles environments "complete with sounds, effects, wildlife and game-play
  elements" (VERIFIED, 80.lv). How audio emitters are placed is not described there.
- The GuDA dynamic audio system tracks game state to choose music, reverb and wildlife (SOURCE; the site's TLS
  certificate failed).

### 2.11 The Witcher 3 (CD Projekt Red, Wwise Tour; VERIFIED, archived)

The global weather system is built from blend containers reacting to wind intensity, rain and thunderstorms. Local
ambiences override it through a volume RTPC. "Animals are integrated as ambiences as well, reacting to parameters such
as time, wind and rain intensity." Ambient zones follow the listener inside a volume and clamp to the boundary outside
it. Crowd walla is split into four quadrants that count NPCs and their proximity and state. Volumes for trees and
rivers were generated automatically, and bushes emit sound when the player brushes past.

### 2.12 Ghost Recon Advanced Warfighter 2 multiplayer wind (VERIFIED, Designing Sound)

Three base wind loops (Breezy, Windy, Gusty) crossfade by zone and elevation, each with random gust overlays. The
**RMS of the playing wind** becomes a force that pushes particles, trees and Havok debris. Emitters map RMS to playback
interval ("-6 RMS" every 2-6 s, "-40 RMS" every 20-30 s), with high-wind creaks and rattles and low-wind groans. The
point for us is that one wind signal drove both what you see and what you hear. We would run the arrow the other way:
our visual wind field drives audio.

### 2.13 Massive (The Division 2, Avatar)

- Location and actions change the soundscape, street width and day/night shape it, and room size and wall materials
  come from the level maps (VERIFIED, massive.se).
- The GDC 2020 talk covers "audio ray-casting, real-time near-field space estimation, real-time early reflections,
  procedurally generated impulse responses and ambiances". GDC 2024 scaled this to a "planetary scale" open world in
  Avatar. (VERIFIED, Vault overviews.)
- Avatar's deep dive: leaves on the Lift Vine move with world wind strength and their sound follows. Swarm emitters
  mirror the player's position, and a distance blend container swaps assets by range. The content was recorded props.
  (VERIFIED, Game Developer.)

### 2.14 Frontier (Elite Dangerous, Planet Zoo; GDC 2021; VERIFIED)

"How Distance Has Shaped the Sound of Our Games": thousands of audio items under a free camera, handled with runtime
strategies, object-based mixing, and "context and perceived impression, rather than raw distance" to make data-driven
mix decisions. We found nothing primary on procedural planet audio in Elite Dangerous (gap).

### 2.15 Frostbite HDR audio (DICE; VERIFIED, slides)

"Measure loudness at Listener position - Scale all sound sources accordingly" across "some 130 dB". "HDR Audio
functions as a culling algorithm", and "Priority is set according to loudness". It is "Not the Silver Bullet". Applied
to us, a passing grain train or a gust should temporarily push crickets below the window, and they return afterward.

### 2.16 Red Dead Redemption (2010) and RDR2

RDR1 had "unique ambiences for each of the three main regions", further broken down, with bugs, birds and animals
"refined to respect things like weather and time of day". Wildlife sets the tone: flies at outhouses, a morning rooster
at the ranch, crows for trouble. (VERIFIED, Designing Sound.) For RDR2 we found no primary technical source on the
ambience system (gap). RDR2 audio techniques were trialled in GTA V (SOURCE, Yahoo).

### 2.17 Far Cry 5 (Ubisoft Montreal; VERIFIED, A Sound Effect)

Audio director Tony Gronick recorded ambience in a childhood valley **in Saskatchewan**: "grasshoppers, wind through
wheat, water lapping at a dock and beach, and crickets at night". A darker ambience with fewer birds "didn't seem
right". This is a direct real-world reference for our target soundscape, and the recordings exist as listening targets.

### 2.18 Minecraft (VERIFIED, Minecraft Wiki)

Cave ambience works on a "mood" from 0 to 100%. Each client tick, the game samples one random block in a 17x17x17 cube
around the eye. Mood rises 1/6000 at block light 0 and falls with sky light and block light. At 100% one of 23 sounds
plays and the mood resets, so total darkness gives about one sound every 5 minutes. Nether biomes have a loop, "loop
additions" with per-sound chances, and mood sounds. This is a cheap, stateful world-sampling trigger, and it maps
cleanly onto "how close to a slough is the listener, how dark is it".

### 2.19 Proteus (Ed Key, David Kanaga, 2013)

"All visual art has its own sound and musical motif". The rain carries a toy-piano layer over the rainfall, the snowy
mountain has breezy drones, and the music changes with season and time of day. Walking over flowers or past
dragonflies triggers cues, and the player "re-composes" the soundscape by moving (VERIFIED, Game Developer case study).
"All the music is done in Ableton." (VERIFIED, IGF interview.) It was sample-based with proximity mixing, as far as we
can tell (UNVERIFIED).

### 2.20 Dreams (Media Molecule; VERIFIED, docs)

Each voice "plays the audio in individual lumps called grains". Samples are cut into slices, and the sound features
include an oscillator. Budgets are an audio cost meter of voices, instances, grains and effects, with 128 instances, a
128-voice graph and a default polyphony of 20 per sound. A "readiness" thermometer tracks the memory kept ready. It
shows how a user-facing engine exposes cost.

### 2.21 Engines: MetaSounds and Godot (VERIFIED, docs)

- **MetaSounds:** "fundamentally a Digital Signal Processing (DSP) rendering graph". Timing is sample-accurate, "Many
  MetaSound node parameters can be modulated by audio buffers", the graph is rendered asynchronously to the mixer, and
  each graph "automatically converts to an optimized static, non-virtual C++ object". The Quick Start builds a wind
  sound whose gain follows a PawnSpeed input (SOURCE for the Quick Start detail).
- **Godot AudioStreamGenerator:** it "expects a script to generate audio data for it". The buffer defaults to 0.5 s. "Due
  to performance constraints, this class is best used from C# or from a compiled language via GDExtension", or with a
  mix_rate of 11,025 or 22,050 Hz from GDScript.

### 2.22 Synthesis-first prototypes by working sound designers

- **Wargaming (World of Tanks), "Generating Rain With Pure Synthesis".** The designer synthesized "wind, birds singing,
  insects chirping" by reverse engineering. "First, a spectrum analysis is performed, then aspects like waveform and
  pitch are recreated." Rain comes from the bubble paper: "a sine wave with a modulated pitch and duration of about
  10-20 ms", summed to a pink-noise-like spectrum. The layers are a randomly gated white-noise bed with random-LFO
  bandpass "bubbles", a pink-noise "boiling" layer, a wide hard-panned pink layer, and enveloped sine drops. All are
  driven by a single Rain_intensity RTPC. A video of all-synthesized nature for World of Tanks is linked. (VERIFIED,
  archived Audiokinetic blog.) We did not confirm whether it shipped (gap).
- **CRI wind system.** WindPower crossfades 4-5 looping wind intensities and drops a bandpass cutoff. TreeDensity
  crossfades leaves. Variations were generated with GameSynth (Fournel's tool) from meta-parameters. (VERIFIED.)

---

## 3. Patterns: what made large outdoor ambience feel alive

1. **Bed plus events, with the bed nearly silent.** BotW's "base noise" is "a faint air sound". Tsushima-era loops gave
   way to point sources in Yōtei. Fournel says background can be layering plus randomization. (VERIFIED.) The bed sets
   the room tone, and the events make it alive.
2. **Emitters placed from world data, near the listener.** BotW (rules on trees and ground type, ecosystem map), Horizon
   (habitat spawns), Yōtei (sub-biomes around the listener), The Witcher 3 (auto volumes for trees and rivers), GTA V
   (zones and rules). (VERIFIED.) Nobody hand-placed a whole open world.
3. **Localize diffuse sources.** BotW's hex-cell insect point, three rotating wind emitters, Yōtei's four mono wind
   emitters and Tsushima's three gust splines all turn "everywhere" into a few positioned voices. (VERIFIED.) A diffuse
   wash reads as a recording, and positioned voices read as a place. (UNVERIFIED, our reading.)
4. **Gate by time, weather and wind.** The Witcher 3's animals respond to time, wind and rain. RDR1's bugs and birds
   respect weather and time of day. BotW adjusts by time and tree density. NMS uses storminess and indoor flags.
   (VERIFIED.)
5. **Make distance a variant, not just a fader.** GTA V has close/mid/far vehicle layers plus highway and city-noise
   systems. Yōtei bakes near/mid/far renders. Avatar uses distance blend containers. Frontier mixes on perceived
   impression. (VERIFIED.)
6. **Let wildlife set the tone of a place.** RDR1 uses flies, a rooster and crows. In Far Cry 5, fewer birds "didn't
   seem right". Tsushima gives each biome its own biophony. (VERIFIED.)
7. **Use loudness-ranked culling and mix states.** Frostbite HDR, NMS distance voice limiting, Tsushima's ambience
   peaking in exploration and dropping in tension, and BotW pausing ambience in combat. (VERIFIED.)
8. **Keep the music sparse or absent so the world carries it.** BotW and NMS both do this. Proteus makes the world the
   music. (VERIFIED.)

## 4. What teams said failed or was hard

- **Realism and emotion of synthesized nature** (Weir). Fournel doubts most models pass a blind test (VERIFIED). The
  counterexample is Crackdown 2 impacts with a residual (VERIFIED).
- **Tooling and debugging:** "harder to implement and to debug" (Fournel). GRAW2's in-game behavior differed from the
  tools. Their helicopter foliage looked "more like a hurricane". (VERIFIED.)
- **Unpredictable voice counts** in a generated world (NMS) (VERIFIED).
- **White-noise buildup** when wind scales to a blizzard (Tsushima) (VERIFIED). Pitching wind with speed sounds "like a
  vacuum cleaner" (SOURCE, indie dev post).
- **Static looping beds** felt less enveloping, and Sucker Punch rebuilt them as point sources for Yōtei (VERIFIED).
- **Coverage risk** in a huge world: areas "might not ... get adequate coverage" (Tsushima) (VERIFIED). Systemic
  placement is the cure.
- **Minecraft's mood counter rarely fills in big new caves** (SOURCE, Mojang bug report). Stateful triggers need tuning
  when the world they sample changes.

## 5. Implications for fields (PROPOSED)

These are proposals for the synthesis lead. None is decided.

1. **Copy the BotW/Yōtei placement architecture and swap the samples for synth voices.** We can query a CPU world
   function for the listener's neighborhood: `fieldAtCpu`, `cropAtCpu`, `yardOfCpu`, `gridDistCpu` and `trackDist` in
   `src/landcover.js`, plus `windProfileCpu` and `windDirCpu` in `src/wind.js`. From that query we spawn a small, capped
   set of positioned voices: meadowlarks on fence lines, red-winged blackbirds on cattails, crickets in ditch grass at
   night, frogs in sloughs, and canola rustle on the field side. The world is "seed + code" already, so the audio
   placement can be too.
2. **Wind audio reads the same wind the grass reads.** The base bed is noise driven by `windAt` speed. On top go a few
   rotating or anchored wind emitters (BotW/Yōtei), each colored by the cover in its direction (Tsushima: grass on one
   side, aspen on the other). This is the visual-audio coupling GRAW2 had, run in the other direction.
3. **Pick top-down models per sound and set a listening target for each.** Following Fournel and Wargaming, every model
   gets a reference recording as its target (Far Cry 5's Saskatchewan wheat wind is exactly the scene). **Open
   question for Matt:** may we *analyze* reference recordings offline to fit model parameters, as long as no sample
   ships? That is Fournel's and Microsoft's method, and it is the cheapest route past Weir's objection.
4. **Budget voices and rank them by loudness from the start** (Frostbite HDR, NMS). Near, mid and far should be separate
   models, not one model attenuated: highway traffic at 300 m is a filtered noise swell, not a quiet engine.
5. **Spend synthesis effort where the evidence says it wins.** That means wind, rustle, rain, insects (noise and pulse
   trains), water and bubbles, whooshes of passing traffic, and impacts. It is hardest for birdsong, cattle and close
   engines. For those, follow VocAlien's lesson: perform or hand-tune a few archetypes, then vary them with data.
6. **Make the audio tunable through the bridge.** Expose voice count, the loudness of the culled set and per-layer
   levels through `window.fields`, so the loop can measure sound the same way it measures gold share.

## 6. Gaps

- RDR2 ambience internals: no primary source found.
- SoundSeed Wind deflector model details, Impact and Grain: Audiokinetic docs refused automated fetches. Next step is
  the Wwise help pages in a browser.
- Spore's Pd paper (403) and the GDC 2008 audio (not listened to).
- The GDC Vault talks for Tsushima ambience, NMS and Fournel 2010 are members-only. Videos may exist on the GDC YouTube
  channel. Transcribing them, as the grass lane did, is the next step if the synthesis needs specifics.
- Elite Dangerous, Kerbal Space Program and Assassin's Creed ambience: nothing primary found on procedural audio.
- Whether Wargaming's synthesized nature shipped in World of Tanks.

---

## Sources

Opened this session unless marked SOURCE.

- Weir Q&A, "Behind the Sound of No Man's Sky" (Audiokinetic blog; read via archived copy):
  https://www.audiokinetic.com/en/blog/behind-the-sound-of-no-mans-sky-a-qa-with-paul-weir-on-procedural-audio ;
  https://web.archive.org/web/2020id_/https://blog.audiokinetic.com/behind-the-sound-of-no-mans-sky-a-qa-with-paul-weir-on-procedural-audio/
- Same interview, republished: https://www.asoundeffect.com/no-mans-sky-sound-procedural-audio/
- GDC 2017, "The Sound of No Man's Sky" (overview): https://gdcvault.com/play/1024067/The-Sound-of-No-Man
- Vice, Weir interview: https://www.vice.com/en/article/paul-weir-no-mans-sky-audio-generative-music-interview/
- Laced Records, Weir interview: https://www.lacedrecords.com/blogs/blog/interview-hello-games-audio-director-on-the-sound-and-music-of-no-man-s-sky
- Kill Screen, VocAlien: https://www.killscreen.com/watch-creates-no-mans-sky-creature-sounds
- Splice, procedural audio in games: https://splice.com/blog/?p=16269
- Spore GDC 2008 coverage (GameSpy repost): https://moredarkthanshark.org/eno_int_gspy-feb08.html
- BeyondSims, Spore dynamic music: https://beyondsims.com/2008/02/the-beat-goes-on-dynamic-music-in-spore/
- Mix, Spore sound: https://www.mixonline.com/sfp/sfp-magical-world-spore-369211
- archive.org, GDC 2008 Jolly: https://archive.org/details/GDC2008Jolly
- SOURCE: Jolly, Usage of Pd in Spore and Darkspore: https://www.uni-weimar.de/kunst-und-gestaltung/wiki/images/Usage_of_Pd_in_Spore_and_Darkspore.pdf
- SoundSeed Air product page (archived 2019): https://web.archive.org/web/2019id_/https://www.audiokinetic.com/products/plug-ins/soundseed-air/
- SOURCE: SoundSeed Air current page: https://www.audiokinetic.com/en/wwise/plugins/soundseed-air/
- Fournel, CEDEC 2010 slides: https://cedec.cesa.or.jp/2010/archive/files/C10_P0051/C10_P0051.pdf
- Fournel interview, Designing Sound: https://designingsound.org/2012/06/04/procedural-audio-an-interview-with-nicolas-fournel/
- SOURCE: GDC 2010 Fournel listing: https://gdcvault.com/play/1012704/Procedural-Audio-for-Video-Games
- MacGregor, "The Sound of Grand Theft Auto V" slides: https://gta.com.ua/img/news/sound-of-gta5-gdc2014.pdf
- Designing Sound, engine design (Project CARS, Forza 5, REV): https://designingsound.org/2014/08/11/vehicle-engine-design-project-cars-forza-motorsport-5-and-rev/
- SOURCE: REV, Mad Max: https://blog.audiokinetic.com/make-racing-engine-sound-based-on-rev2/
- Microsoft Research, impact synthesis (Crackdown 2): https://www.microsoft.com/en-us/research/?p=309038
- GDC 2020, Tsushima ambience (overview): https://www.gdcvault.com/play/1026976/Big-World-Small-Team-Designing
- A Sound Effect, Ghost of Tsushima: https://asoundeffect.com/ghost-of-tsushima-sound/
- A Sound Effect, Ghost of Yōtei: https://asoundeffect.com/ghost-of-yotei-game-audio/
- Game Developer, Tsushima vorticles: https://www.gamedeveloper.com/design/using-vorticles-to-simulate-wind-in-i-ghost-of-tsushima-i-
- Game Watch, CEDEC 2017 BotW sound: https://game.watch.impress.co.jp/docs/news/1078827.html
- Translated CEDEC 2017 thread: https://gist.github.com/idbrii/e39fe96279aa1670319bfa521d907399
- PlayStation Blog, Horizon 3D audio: https://blog.playstation.com/2017/08/31/completing-the-experience-3d-audio-and-the-sound-of-horizon-zero-dawn/
- 80.lv, Horizon procedural placement: https://80.lv/articles/the-procedural-nature-of-the-horizon-zero-dawn
- SOURCE: Sound Architect, Horizon GuDA: https://thesoundarchitect.co.uk/?p=19721
- Witcher 3 Wwise Tour (archived): https://web.archive.org/web/2020id_/https://blog.audiokinetic.com/the-witcher-3-wild-hunt-game-audio-wwise-tour/
- Designing Sound, GRAW2 wind: https://designingsound.org/2010/10/audio-implementation-greats-9-ghost-recon-advanced-warfighter-2-multiplayer-dynamic-wind-system
- Massive, Division 2 audio: https://www.massive.se/?p=5183
- GDC 2020, Division 2 acoustics (overview): https://gdcvault.com/play/1026702/contactUs
- GDC 2024, Avatar acoustics (overview): https://gdcvault.com/play/1034363/Finding-Space-for-Sound-Acoustics
- Game Developer, Avatar living world: https://gamedeveloper.com/audio/deep-dive-sound-design-for-the-living-world-in-avatar-frontiers-of-pandora
- GDC 2021, Frontier distance (overview): https://gdcvault.com/play/1027544/How-Distance-Has-Shaped-the
- Frostbite HDR audio slides: https://www.slideshare.net/slideshow/adaptive-mixing-in-frostbite/3128152
- Designing Sound, Red Dead Redemption: https://designingsound.org/2010/08/20/red-dead-redemption-exclusive-interview-with-audio-director-jeffrey-whitcher/
- SOURCE: Yahoo, RDR2 music: https://news.yahoo.com/music-red-dead-redemption-2-050000775.html
- A Sound Effect, Far Cry 5: https://www.asoundeffect.com/far-cry-5-sound
- Minecraft Wiki, Ambience: https://minecraft.wiki/w/Ambience
- SOURCE: Mojang bug MC-223865: https://bugs-legacy.mojang.com/browse/MC-223865
- Game Developer, Proteus case study: https://www.gamedeveloper.com/audio/the-sound-and-music-of-proteus-an-academic-case-study
- Game Developer, Road to the IGF, Proteus: https://gamedeveloper.com/business/road-to-the-igf-key-and-kanaga-s-i-proteus-i-
- Dreams Audio Tech: https://docs.indreams.me/en/help/dreams-audio-tech
- Unreal MetaSounds: https://dev.epicgames.com/documentation/en-us/unreal-engine/metasounds-the-next-generation-sound-sources-in-unreal-engine
- Godot AudioStreamGenerator: https://docs.godotengine.org/en/stable/classes/class_audiostreamgenerator.html
- Wargaming, rain with pure synthesis (archived): https://web.archive.org/web/2022id_/https://blog.audiokinetic.com/generating-rain-with-pure-synthesis/
- CRI wind system: https://blog.criware.com/index.php/2023/11/15/wind-system/
- SOURCE: AudioGaming AudioWeather: https://designingsound.org/2012/02/22/audiogaming-to-launch-audioweather-plugin-at-gdc-2012
- SOURCE: Oasis in Curses wind effects: https://mysteriousj.github.io/wind_effects.html
