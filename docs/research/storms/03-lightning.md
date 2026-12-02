# Lightning in numbers a renderer can use (20-150 km, dusk and night)

Scope: timing, geometry, brightness and color of lightning, for a procedural prairie storm seen from 20-150 km, with a
southern Saskatchewan July climatology. Tags: OPENED = we fetched and read the page; SNIPPET = seen only in a search
result or a fetch summary that did not carry the figure; UNVERIFIED = from memory or our own arithmetic, no source
checked. Honest gap: we found no sourced number for channel luminance in cd/m^2, for sky-glow color, or for
intracloud flash duration. Those are marked UNVERIFIED and should be tuned by eye against the reference photos.
Rakov and Uman was not openable; every figure attributed to it below is a recollection, not a read.

## 1. Top findings

1. A negative cloud-to-ground (CG) flash averages about 3.7-3.9 return strokes; roughly 20-33% are single-stroke.
   Source: Saba et al. high-speed video studies. SNIPPET.
   https://nhess.copernicus.org/articles/21/1909/2021/nhess-21-1909-2021.xml
2. Interstroke interval is about 60 ms (geometric mean; 61.5 ms in the São Paulo/Arizona comparison). The interval
   before a stroke that makes a new ground contact is about 18% longer. SNIPPET (same search).
3. Multiple-stroke flash duration is about 200-370 ms (226 ms and 371 ms in two data sets); duration rises with stroke
   count. A flash can run to about 1 s with continuing current (17.5% of flashes had long continuing current). SNIPPET.
4. About half of CG flashes (49.5-60% of the multi-stroke ones) hit the ground at more than one point; mean 1.6-1.7
   ground contacts, max 6. NSSL agrees: "about half" strike more than one point. SNIPPET plus NSSL OPENED.
   https://www.nssl.noaa.gov/education/svrwx101/lightning/faq/
5. Positive CG flashes are mostly single-stroke (81%, mean 1.2 strokes) with a longer interval (94 ms). They are the
   rare "bolt from the blue" and anvil-crawler type; NSSL records one that traveled about 16 km sideways. SNIPPET plus
   NSSL OPENED.
6. The visible channel is thin: NSSL says one to two inches (2.5-5 cm); Britannica says a 1-2 cm current core inside a
   1-10 m corona sheath. It zigzags down in roughly 50-yard (about 45 m) steps. Return stroke speed is about 1/3 c.
   Channel heats to 18,000-60,000 F (NSSL), peak at least 30,000 K (National Academies). NSSL OPENED; rest SNIPPET.
   https://books.nap.edu/read/898/chapter/21
7. Radiated power: peak optical power per meter of channel about 1e8 W/m (Guo and Krider, via NAP); whole-channel VNIR
   peak about 130 MW and 20 kJ per negative return stroke (Sandia). SNIPPET. Useful only as a ratio: a stroke is a
   thin source a thousand times brighter than the cloud it lights.
8. Storm flash rate: most storms peak at 1-10 flashes/min (total lightning, IC plus CG); severe storms exceed 60/min,
   some reach 450-500/min; a rapid jump (20 to over 100/min per minute) precedes severe weather by 5-20 min. SNIPPET.
   https://www.weather.gov/media/mlb/research/tli_svr.pdf
9. Visibility: a flash at altitude h is hidden by the horizon when h is below d^2/(2R). That is 0.07 km at 30 km, 0.2
   km at 50 km, 0.8 km at 100 km, 1.8 km at 150 km (our arithmetic, no refraction). UNVERIFIED but simple geometry.
   Cloud illumination is seen to roughly 160 km at best (popular sources, loose). SNIPPET.
10. Heat lightning is just distant lightning: NSSL says you can see a storm too far for its thunder to reach you.
    Thunder is normally audible about 10 miles (16 km) (NWS). Both OPENED.
    https://www.weather.gov/safety/lightning-science-overview
11. Climatology: Saskatchewan 1999-2018 mean flash density is 1.2/km^2/yr in the southeast, 0.8 in the south, 0.5 in
    the center, 0.25 in the northeast; Canada-wide it is at most about 3, mostly 0.5-1.5. OPENED.
    https://www.canada.ca/en/environment-climate-change/services/lightning/statistics/maps-hotspots.html
12. July is the peak month nationally, then August, then June (about 900,000 strikes Canada-wide in July). SNIPPET.
    https://www.canada.ca/en/environment-climate-change/services/lightning/statistics.html

## 2. Details

### Timing
- CG flash envelope (SNIPPET, Saba): N strokes with N ~ 1 + Poisson-ish, mean 3.7, so draw N from 1-8. Gaps near
  60 ms, log-normal, spread about a factor 2 either way (spread UNVERIFIED). Total 200-400 ms typical, up to 1 s.
- Each return stroke lights the channel for only a few milliseconds ("a few thousandths of a second", NSSL OPENED).
  Between strokes the channel dims to a faint glow, and long continuing current keeps a dim channel lit for tens to
  hundreds of ms. At 60 fps (16.7 ms) a 3 ms stroke is a one-frame spike; fade over 2-4 frames to read as flicker.
- Dark leader and stepping happen before the first stroke and are invisible at distance. Skip them beyond 20 km.
- Strokes after the first re-light the same channel (or a new branch with 18% longer gap), so the eye sees a
  stutter, not separate bolts. Brightness of later strokes is usually lower than the first (UNVERIFIED, recollection of
  Rakov and Uman: subsequent peak currents about a third to a half of first).
- Intracloud (IC) flashes outnumber CG by roughly 3:1 to 10:1 on the Plains (UNVERIFIED). They run hundreds of ms to
  over a second, show no sharp return strokes, and look like a cloud-wide glow that flickers and spreads along
  branches inside the cloud for 100-300 ms (UNVERIFIED, no number found; Parise/NSSL LMA paper has duration spectra but
  we did not open it: https://www.nssl.noaa.gov/projects/parise/2010mwr3574.pdf).
- Flash rate to simulate: ordinary storm 1-10/min total; strong storm 20-60/min; severe 60+/min (SNIPPET). Use
  a rate that drifts (a slow random walk), with bursts, since jumps are the real signal.
- Thunder: 340 m/s. 30 km is 88 s late; 100 km is 294 s; beyond about 16-25 km thunder is gone, so the far lane is
  silent flashes (heat lightning). Thunder is the only sound lag the renderer needs.

### Geometry
- CG channel: tortuous, with 45 m-scale steps (NSSL), branches pointing down (branches of the stepped leader) and
  thin; length 5-10 km total with the sub-cloud part 2-5 km (UNVERIFIED, recollection; we found no source).
- Angular size: a 5 km channel at 30 km spans about 9.5 degrees (tall and bright); at 100 km, about 2.9 degrees; at
  150 km, 1.9 degrees if visible at all. A 4 cm channel is far below one pixel at every range, so it renders as a line
  whose width is bloom and atmospheric scatter, not geometry.
- Beyond about 100 km the sub-cloud channel sits below the horizon line of the ground (hidden 0.8-1.8 km up) and only
  the upper cloud lights up. This is the "heat lightning" look: a soft blob that blinks with no visible bolt.
- Horizontal discharges: spider lightning (long horizontal branches under the anvil, tens of km) and anvil crawlers
  are mostly positive and show up as a long glowing ribbon along the anvil base (UNVERIFIED, recollection). The 2025
  megaflash record (ASU) is a reminder that single flashes can span hundreds of km:
  https://news.asu.edu/20250731-environment-and-sustainability-asu-researchers-measure-recordsetting-megaflash (SNIPPET).
- Bolts from the blue leave the cloud sideways up to about 16 km (NSSL OPENED); render as a rare clear-sky strike.

### Brightness and color
- Source temperature of 30,000 K is blue-white by blackbody, but VNIR emission is dominated by ionized atomic lines
  (SNIPPET, triggered-lightning luminosity abstract), so the near-field channel is white with a blue-violet edge and,
  with exposure, a pinkish red from H-alpha at 656 nm (UNVERIFIED, recollection).
- Why distant flashes look orange, pink or purple: Rayleigh scattering removes blue over the path, so reddish light
  survives; at 30-100 km through prairie haze, dust and smoke the shift is large. The cloud then reflects that
  warmed light. Color temperature of a lit cloud drops from about 6500 K at 10 km toward 3500-4500 K at 100 km
  (UNVERIFIED, our estimate; tune by eye). No source found for exact pink/purple causes.
- At night the rod-dominated eye is blue-shifted and sees the cloud as pale lavender-gray even when the light is
  warm; at dusk (mesopic) the sky afterglow adds orange-pink (UNVERIFIED).
- Relative brightness: the illuminated cloud is a few percent to tens of percent of the flash's direct brightness but
  is still hundreds to thousands of times brighter than the moonless night sky (UNVERIFIED; we found no number).
  For rendering, pick the ratio by the camera exposure: night-sky floor near 1e-3 cd/m^2, lit cloud peaking 1-100
  cd/m^2 for 20-60 km (UNVERIFIED).
- Illumination spread: an IC flash lights regions of the cloud in sequence over 100-300 ms rather than all at once, so
  a point-source flash that lights one chamber then the next, each with its own flicker, reads right.
- Distance falloff: direct flash brightness falls as 1/d^2 times extinction. A flash at 100 km is about 11x dimmer
  than at 30 km before scatter loss, so beyond 60 km we render the cloud glow only.

### Climatology (southern Saskatchewan, July)
- Annual density 0.8-1.2/km^2/yr in the south and southeast (OPENED, 1999-2018). Compare 0.25 in the northeast.
- July is the peak month (SNIPPET); the season runs about May-September, July and August concentrated. If July holds
  roughly 30% of the year, we get about 0.25-0.35 flashes/km^2 in July, so about 0.01 per km^2 per day averaged, but
  storms are clumped, so one storm night is hundreds of flashes within a 30 km radius (UNVERIFIED arithmetic).
- Diurnal: peak in the late afternoon to evening, with storms still going at dusk (UNVERIFIED, recollection of
  Burrows and Kochtubajda; the Vaisala PDF at https://www.vaisala.com/sites/default/files/documents/8.Burrows,%20Kochtubajda.pdf
  was fetched but arrived as binary and could not be read).
- Note: CLDN flash counts are CG only; total lightning including IC is higher.

## 3. Calibration table

| Quantity | Value | Tag |
|---|---|---|
| Strokes per CG flash | mean 3.7-3.9, 20-33% single | SNIPPET |
| Interstroke interval | about 60 ms (positive: 94 ms) | SNIPPET |
| Flash duration | 200-370 ms typical, up to 1 s | SNIPPET |
| Single stroke visible time | a few ms | OPENED |
| Ground contacts per flash | 1.6-1.7 mean, half multiple | SNIPPET / OPENED |
| Channel width | 1-5 cm core, 1-10 m corona | OPENED / SNIPPET |
| Return stroke speed | about 1/3 c | SNIPPET |
| Channel temperature | 18,000-60,000 F | OPENED |
| Peak optical power | 1e8 W/m, 130 MW per stroke VNIR | SNIPPET |
| Channel length | 5-10 km | UNVERIFIED |
| Storm flash rate | 1-10/min typical; 60+/min severe | SNIPPET |
| Horizon hide (h at d) | 0.07 / 0.2 / 0.8 / 1.8 km at 30/50/100/150 km | UNVERIFIED |
| Thunder lag | 2.9 s/km (88 s at 30 km) | physics |
| Audible range | about 16 km | OPENED |
| Max cloud-glow range | 100 mi (160 km) at best | SNIPPET |
| SK flash density | 1.2 SE, 0.8 S, 0.5 central, 0.25 NE /km^2/yr | OPENED |
| Peak month | July | SNIPPET |

Suggested renderer defaults: N~3-4 strokes at 60 ms; per-stroke pulse 3 ms rise-and-decay over 2-4 frames; flash
envelope 250 ms; IC glow ramp 150 ms with 2-3 sub-pulses; range 20-60 km show channel plus cloud glow; 60-100 km
cloud glow plus partial channel; 100-150 km glow only; tint shifts from white-blue to orange-pink with distance.

## 4. Open questions

- Source for intracloud flash duration and lighting sequence (Parise 2010 and LMA papers need opening).
- Measured luminance or lux of flash-lit cloud at known distance; none found.
- Month-by-month and hour-by-hour CLDN distribution for Saskatchewan (hotspot page gives annual only; Vaisala PDF
  needs a text extraction tool such as pdftotext).
- Whether to model refraction (standard atmosphere raises the horizon limit about 7%) and Earth curvature hiding.
- Real channel length and tortuosity numbers from Rakov and Uman (book not opened).
- Color: we should compare with Matt's road-trip photos in `reference/` for what distant flashes actually look like
  before trusting the 3500-4500 K estimate.
