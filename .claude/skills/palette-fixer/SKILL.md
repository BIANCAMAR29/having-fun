---
name: palette-fixer
description: Pick or fix the colour palette of a screen, app, game UI, brand or poster so it reads as one family with clear roles and readable text. Use when someone says there are too many colours, a button gets lost or blends in, a screen looks messy, or they ask for a palette, a colour scheme or colour options.
---

# Palette fixer

This method comes from a reel by color.palette.studio ("How to fix a color palette"), which Stassi shared on 24 Dec 2026. It is adjusted with what we learned on the ¡Vuela, Guayaba! home screen.

## The method

1. **Pick one hero colour.** It is the brand colour, and the strongest call to action wears it. There is only one hero.
2. **Add 2 or 3 accent colours.** Each accent has one job, for example "the Mapa button" or "the selected difficulty". An accent with no job gets cut.
3. **Add two neutrals.** Use a light neutral (a cream or soft white with a little warmth, never pure #fff) and a dark neutral (a deep version of the brand, never pure black). Backgrounds and most text use the neutrals.
4. **Give every colour a role and write the roles down.** List each UI element and the colour it gets: title, main button, secondary buttons, tile borders, labels, the player's own row, chips, body text and bubbles. A colour that shows up without a role is a stray, so remove it.
5. **Test every text and background pair for contrast.** Normal text needs at least 4.5:1. Large or bold UI text, titles and outlines need at least 3:1. Fix a pair that fails by lightening or darkening the same hue rather than swapping in a new colour. Report the lowest ratio.
6. **Keep the total at 4 or 5 colours.** That count includes both neutrals.

## What we learned on Guayaba

- **Too many colours** (turquoise reto, pink outfit, purple álbum and blue mapa all together) reads as a mess. **Too few** (everything green and gold) makes the important button disappear. The fix is roles, not more or less colour.
- **Colour should mean "you can tap this".** Mobile games such as Royal Match, Brawl Stars and Clash use that pattern. Buttons get colour, and info tiles stay neutral.
- **The main call to action** ("tap pa' volar") is the single strongest filled colour on the screen. Nothing else competes with it.
- **Check brand colours on the real background.** The Guayaba red #e8343a is only 2.97:1 on the dark green card, so titles use a lighter tint of it.
- **Small accents leak in quietly.** A mint bubble border or a pink notification dot adds a sixth colour without anyone noticing. Audit every border, dot and chip.
- **PR light blue is #6cc0ee.**

## How to deliver

- **Never send only one option, and never just two.** Give 3 or 4 named options. Each option shows its swatches with role names and hex codes, plus real screenshots of the actual screens, not a mock drawing.
- **Render on the real file with a CSS override.** Shoot at phone size with deviceScaleFactor 2 for pictures the person will see, and include the busiest state (for the game, game over with a new record).
- **Put everything on one contact sheet** that is readable on a phone, in two rows of two.
- **Recommend one option** and say why in one sentence. Change nothing in the live product until the person picks.
- **Keep the CSS for each option in its own file**, so the chosen one can ship right away.
