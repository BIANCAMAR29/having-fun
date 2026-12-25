---
name: mobile-game-layout
description: Lay out a phone game screen in 4 zones (bottom-left and bottom-right for thumbs, centre for the game, top only for what players read) so buttons never sit in thumb paths and nothing covers play. Use whenever placing a HUD, score, coins, level, pause, buttons, signs, banners, popups, daily rewards or tutorials in a mobile game, including one-tap games like ¡Vuela, Guayaba!, or when a game screen feels cluttered, players tap things by accident, or someone asks "where should this button go".
---

# Mobile game layout: the 4 zones

Inspiration: "4 zones" by **yelik.dev** (Roblox mobile UI), shared by Stassi on 25 Dec 2026. Rewritten in our own words.

The reel's point: the same game feels like "leave ✕" or "stay ✓" depending on where things sit. A phone screen held by two thumbs has four zones, and each zone has exactly one job. Design for thumbs, not for the mouse — the reel cites that about 80% of Roblox players are on mobile, and a phone game is 100% thumbs.

## The 4 zones

1. **Bottom-left = movement.** In a classic game, the thumbstick. Nothing else lives there. The reel's bad example: a Shop button sitting where the thumbstick goes, so the shop opens every time the player tries to walk.
2. **Bottom-right = the main action.** Jump / attack. Same problem if menus crowd it: the other thumb hits Pets or Trade instead of Jump.
3. **Centre = the game.** The play area stays clear. **No popups at the start** — the reel crosses out a "Daily reward" modal that covers the game before the player has even started.
4. **Top = only what players read.** Coins and level, small, at the top edge. Nothing tappable that matters mid-play.

"Real games do this": coins at the top, nothing under the thumbstick, nothing sliding into text.

## Adapted to a one-tap game (¡Vuela, Guayaba!)

A one-tap game has no thumbstick and no jump button: **the whole screen is the action.** So the rules shift:

- **Zones 1 + 2 merge into "tap anywhere".** During flight, there must be no tappable UI in the lower two-thirds. Any button there steals flaps and kills runs.
- **Score:** top centre, large tabular digits, inside the safe area (`env(safe-area-inset-top)`), below the Dynamic Island. It is read-only.
- **Pause (if any):** a small icon in a top corner, at least 44×44 pt hit area, away from where thumbs rest. Top-left is safest for right-handed play.
- **Coins / comidas collected, distance:** top row with the score, smaller. Never more than 3 readouts up there.
- **Road signs (letreros) and speech bubbles:** they belong to the world (zone 3), so they scroll with the scene and never block the gap Guayaba must fly through. Bubbles go above or beside Guayaba, never in front of the next obstacle, and stay ≤ 2 lines.
- **Retos progress mid-flight:** a tiny toast at the top edge, ≤ 1.5 s, non-tappable. Not a modal.
- **Before play (Inicio):** the main call to action ("tap pa' volar") is the biggest thing in the bottom third, where the thumb already is. Secondary buttons (outfits, retos, álbum, mapa) sit in a row above it or in the corners — not between the thumb and the CTA.
- **No popups before the first flight.** Daily rewards, news, rating prompts and offers wait until after a game over, and at most one per session.
- **Game over:** "otra vez" bottom-centre under the thumb; score and récord at the top/centre to read; extras (share, outfits) smaller and to the sides.

## Do

- Keep the lower two-thirds free of tappable UI during play.
- Respect the safe areas on all four sides.
- Give every top readout one job, and make it glanceable in 200 ms.
- Delay every reward or announcement until the player chooses to stop.

## Don't

- Don't put any button where a thumb rests or travels.
- Don't open anything over the game at launch.
- Don't let world text (signs, bubbles) overlap obstacles or the flight gap.
- Don't make the score tappable.
- Don't design on a desktop mouse; test on a real phone with thumbs.

## Checklist

- [ ] Mark the 4 zones on a screenshot; every element is in its zone.
- [ ] During flight, no tappable element below the top ~15% of the screen.
- [ ] Score and readouts inside the top safe area, ≤ 3 items.
- [ ] Zero popups before the first flight; ≤ 1 per session after game over.
- [ ] Main CTA in the bottom third on Inicio and game over.
- [ ] Hit areas ≥ 44×44 pt.
- [ ] Tested one-handed and two-handed on an actual iPhone.
