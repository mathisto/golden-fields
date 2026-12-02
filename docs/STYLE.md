# Style guide (living)

Started 2026-12-01. This grows as we discover the look; nothing here is final until it is marked **settled**.

## How style stays unified

In a world built from code, the style guide is code too. Every system reads the same small set of shared style
sources instead of picking its own colors and light:

- **Palette:** named colors in one module (canola gold, stalk green, ditch green, asphalt, sky), first measured from
  Matt's drive photos (`reference/README.md`).
- **Light:** one sun, one sky model, one ambient/bounce rule, one fog/atmosphere. Nothing brings its own lights.
- **Grade:** one final color-grading pass applied to the whole frame. Changing the mood of the world is a change
  here, not in every shader.
- **Variation:** one hashing/noise convention for per-plant and per-clump variation, so randomness has the same
  character everywhere.

Style is then just another field the world reads, and a change to the look lands everywhere at once.

## Leanings (not settled)

- Grounded in the real drive: measured colors, real proportions, real wave physics. Whether the final look is
  near-photographic, painterly, or stylized is open. We decide after the first field renders, and the grade layer
  keeps that choice reversible.
- Big skies matter as much as the ground: layered stratocumulus and cumulus, often overcast with blue gaps.

## Settled

Nothing yet.
