# The prairie night, synthesis

Sources: `01-night-sky.md` (what is up there in a Saskatchewan July), `02-rendering-stars.md` (procedural stars,
Milky Way, moon), `03-night-lights.md` (man-made lights). Written 2026-12-02. The lead review at the top wins.

Caveat: lane 2 had no web access (all its sources UNVERIFIED; we use only what we can check by looking). Lane 1's
Bortle/SQM rows, the twilight threshold and the dark-sky preserve are OPENED; star counts and extinction are from
memory. Lane 3's turbine lighting rule (Transport Canada Standard 621) is OPENED; yard-light numbers are SNIPPET.

## Lead review (the decisions)

1. **How dark** (lane 1): at 50 N the midnight sun only reaches -16.6 deg (June 21) to -18.5 deg (mid-July), so a
   July night never gets fully dark: a glow stays in the north all night. The ground goes near black (done: the
   night fade in `sunTints`).
2. **Stars** (lanes 1-2): a dark rural sky (Bortle 2-3, limiting magnitude ~6.5-7). Procedural, in the sky dome's
   fragment shader: a cell grid on the faces of a cube in celestial coordinates, a few layers by brightness, about
   three times as many stars per magnitude, each drawn as a flux-conserving Gaussian at least ~0.6 px wide so faint
   stars dim instead of flickering; colors from B-V (desaturated), extinction per airmass toward the horizon, and a
   gentle twinkle near the horizon (a pure function of time). They fade in as the sky darkens (sky radiance vs the
   star's brightness), and the clouds and the twilight glow cover them.
3. **The sky turns** (lane 1): the celestial pole stands 50 deg up in the north (+z); the sky rotates at the
   sidereal rate around it, starting at a July-evening sidereal time that puts the galactic center low in the south
   (~11 deg at transit) and the Milky Way arching overhead through Cygnus toward the northeast.
4. **Milky Way** (lane 2): a band along the galactic plane, brightest toward the center, with noise star clouds and
   dark dust lanes (the Great Rift), 10-30% above the sky floor (lane 1, UNVERIFIED); evaluated per pixel (a baked
   cube is the fallback if it costs too much).
5. **Moon**: deferred (one more param, and July nights in the photos are moonless by choice); the twilight arch,
   noctilucent clouds and aurora are deferred too.
6. **Lights** (lane 3): red CL-864 beacons on the perimeter turbines of each wind farm, all flashing together at
   30 flashes a minute (20-40 allowed); amber high-pressure-sodium yard lights (~2100 K) on a pole in most farmyards
   (AUTO: 70%; some are white LEDs); warm 3000 K streetlights in the rail towns; all as additive glow sprites with a
   minimum on-screen size and haze, switched on as the sun sets (photocells). City light domes deferred (no source
   for their range).

## Adopted and rejected

- Adopted: cube-cell stars in the sky shader, flux-normalized Gaussians, B-V colors, airmass extinction, galactic
  band with dust lanes (lane 2); the dark July sky and turning sky (lane 1); synchronized perimeter beacons and
  sodium yard lights (lane 3).
- Rejected: a star catalog (files; we draw from code), point sprites for stars (aliasing at 0.02 deg per pixel),
  baking unless the per-pixel band is too slow.

## Open questions

- The real flash period on a Saskatchewan wind farm and whether radar-triggered lighting is used (lane 3).
- Yard-light density per township; the Regina light dome's reach (lane 3).
- Twilight sky brightness to set when stars appear (lane 1: Patat 2006).
