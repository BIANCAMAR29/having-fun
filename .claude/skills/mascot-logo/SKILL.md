---
name: mascot-logo
description: Design a mascot (character) logo or app icon the way strong brand marks are made - one dominant silhouette from a few big shapes, three meaning-carrying colours, 3 directions then variations, tested at 16 px, in one colour and on a shelf next to competitors, with a pick checkpoint before building the full kit (app icon, favicon, black and white, guidelines). Also covers shading mascot art and sprites with Color Burn instead of black. Use whenever someone wants a logo, app icon, mascot, character mark, favicon or brand kit, says their logo looks "vibe-coded" or generic, or is drawing or shading a character like Guayaba the parrot.
---

# Mascot logo

Inspiration, rewritten in our own words:
- **archieauburn**'s reel on the open-source **IP as Logo** skill — GitHub `s1dashu/ip-as-logo-skill` (MIT licence, "a compact Agent Skill for highly simplified, rounded, subtly neo-skeuomorphic IP mascot logos"), with a free gallery at ipaslogo.com. We only summarise the method here; read the repo for the original wording, and keep its MIT notice if you copy any of its files.
- **tunestechtips**' reel on a free "logo-design" skill ("If you vibe coded your app, your logo is probably the giveaway").
- **kamidelstudio**'s "Stop sleeping on Color Burn" (Layer modes for artists, part 3) for shading.

Shared by Stassi on 25 Dec 2026.

## Part 1 — the shape rules (IP as Logo method)

1. **One dominant silhouette.** The character must be recognisable as a filled black shape. Build it from roughly 4–7 large, rounded shapes. If you need a detail to recognise it, the silhouette is wrong.
2. **Few, big shapes; tiny details are removed.** No feather textures, no fingers, no outlines. Eyes are dots or short arcs; one small highlight at most. Soft, rounded, a little 3D ("subtly neo-skeuomorphic"): a gentle shade on one side, never a gradient sheen.
3. **Three semantic colours.** Two base colours that *are* the character, plus one accent that means something (the beak, the cheek, the tag). Background is a single flat colour that contrasts with the silhouette.
4. **Familiar, broadly appealing subject**, front or 3/4 view, centred in a rounded square with even margin (≈ 12–16% padding).
5. **3 directions first, then variations.** Propose three clearly different directions (e.g. full body, head only, head + wing gesture). The person picks one; only then make ~6 independent variations of that direction.

For Guayaba: a Puerto Rican parrot — green body, the red forehead patch, the blue flight feathers. Silhouette = round head + beak + one wing raised. Base colours: parrot green and a deep green shade; semantic accent: the red forehead (it's the "this is a cotorra puertorriqueña" signal). Optionally, guava pink as background. Check with `palette-fixer` that the logo colours match the game's roles.

## Part 2 — the workflow and tests (logo-design skill)

1. **Study references first.** That skill studies 1,400+ real logos before drawing. Do the cheap version: collect 20–40 real app icons and mascot marks in the category (casual games, bird/animal mascots) and note what the strong ones share.
2. **Sketch about 10 ideas** as quick rough concepts (labelled sticky-note style), different from each other.
3. **Build the best 3 as real vector files** (clean SVG paths, no embedded raster, no effects that fail in one colour).
4. **Test every one:**
   - **16 × 16 px favicon** — does it still read? (Squint test: shrink and blur.)
   - **One colour** — solid black on white and white on black; it must still be the character.
   - **On the shelf** — place it in a fake App Store row / home screen between 8–12 competitor icons. Does it stand out, or blend?
5. **Checkpoint: stop and let the person pick.** Show the 3 with their test results and a recommendation. Don't build the kit before approval.
6. **On approval, make the full kit:** app icon (1024 px master + iOS sizes), favicon (16, 32, `.ico` + SVG), black and white versions, and a one-page brand guideline (clear space, minimum size, colours with hex, do/don't).

## Part 3 — shading the art with Color Burn

See `references/color-burn-shading.md`. In short: for shadows on mascot art and sprites, use a Color Burn layer with a saturated darker hue instead of painting with black or grey. Formula per channel (0–1): **Result = 1 − (1 − base) / blend**. It darkens *and* keeps (even raises) saturation, so shadows stay juicy instead of muddy. In canvas, use it only when pre-rendering sprites, never per frame.

## Do

- Judge the silhouette in solid black before adding colour.
- Keep it to three colours plus background.
- Present 3 directions, then variations of the chosen one.
- Run all three tests (16 px, one colour, shelf) and show results.
- Stop at a checkpoint before producing the kit.

## Don't

- Don't use gradients, glows, outlines or text inside the mark.
- Don't make 10 polished options — rough 10, polish 3.
- Don't copy an existing mascot or the gallery's characters; draw our own subject.
- Don't ship a logo that only works at 1024 px.
- Don't shade with black at low opacity — it goes grey and dull.

## Checklist

- [ ] Silhouette recognisable in solid black, 4–7 big shapes.
- [ ] Exactly 2 base colours + 1 semantic accent + flat background.
- [ ] ~10 sketches → 3 vectors → tests at 16 px, one colour, shelf.
- [ ] Person picked one at the checkpoint.
- [ ] Kit: app icon sizes, favicon (ico + svg), black, white, guideline page.
- [ ] Sources credited; any MIT-licensed files copied keep their licence notice.

## Logo animation reveal (for splash or intro)
Keep the reveal to 2–3 s on a clean, calm background. The mascot flies in on an arc, a swoosh trail draws itself, and the character lands and settles into the exact logo pose with a small overshoot. Hold the frame for 0.5 s, then exit or cross-fade to the app. Use one motion idea only, and the final frame must equal the static logo.
