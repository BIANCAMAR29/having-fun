# Color Burn shading (for mascot art, sprites and promo frames)

Inspired by kamidelstudio's "Stop sleeping on Color Burn" (Part 3: Layer modes for artists). Rewritten.

## The idea

In the darkroom, "burning" means giving part of a print more light so it gets darker. The Color Burn blend mode does the digital version: it darkens the layer below by pushing its colours toward the blend colour, and it **increases contrast and saturation** while it darkens. Painting shadows with black (Normal or Multiply with grey) darkens but also dulls; Color Burn darkens and keeps the colour alive.

## The formula (per channel, values 0–1, white = 1, black = 0)

Result = 1 − (1 − base) / blend   (clamped to 0…1)

Worked with blend = 0.5:
- base 0.9 → 1 − 0.1/0.5 = **0.8** (light areas darken a little)
- base 0.7 → 1 − 0.3/0.5 = **0.4**
- base 0.5 → 1 − 0.5/0.5 = **0.0** (mid-tones go to full dark fast)

On a colour, RGB (0.4, 0.9, 0.1) burned with 0.5 → (0.0, 0.8, 0.0): the weak channels drop to zero and the strong one survives, so the result is darker **and more saturated**. That is why a green parrot shaded this way stays a rich green instead of going olive-grey.

Practical consequences:
- White blend (1.0) does nothing. The darker the blend colour, the stronger the burn.
- Mid-tones and darks collapse quickly; use a light-to-mid blend colour (0.6–0.85 range) and low layer opacity for soft shadows.
- Pick the blend colour as a warm or cool tint of the shadow you want (e.g. a soft violet for Guayaba's green shadows, a warm rose for the guava).

## In code (canvas 2D)

```js
// Pre-render once, e.g. when building the sprite cache — never inside the frame loop.
const c = new OffscreenCanvas(w, h), g = c.getContext('2d');
g.drawImage(baseSprite, 0, 0);
g.globalCompositeOperation = 'color-burn';
g.globalAlpha = 0.35;            // soft
g.drawImage(shadowShape, 0, 0);  // shadow area filled with the tint
g.globalCompositeOperation = 'source-over';
g.globalAlpha = 1;
// then use `c` as the cached sprite
```

Rules: blend modes other than source-over are slower on many phones, so **only use 'color-burn' while baking sprites or still promo frames, never per frame during flight.** Check the result on device: iOS Safari supports `color-burn` in canvas 2D, but test the exact look before committing.

## Do / Don't

- Do shade with a coloured burn layer; keep its opacity low (20–40%).
- Do test on the real background colour.
- Don't burn over already-dark areas — they go to black.
- Don't use it in the game loop.
