---
name: no-ai-slop
description: Keep an app, site, deck or page from looking AI-made. It has a stop-using list of AI design tells, the 18-point checklist for app screens, and how to give an app character. Use whenever designing or reviewing any screen, and when someone says it looks generic, cheap, like every other AI app, or "slop".
---

# No AI slop

These notes come from 5 reels Stassi shared on 25 Dec 2026, by willfrancis, arshan.adili, markpyvo, charles.unemployed and buildercult.

## 1. Stop using these (they are the AI tells)

Put this list in the project's DESIGN.md (see the design-system-first skill) so every chat avoids them:

- the beige background with a serif headline and orange accents (the "Claude look")
- purple or blue-to-pink gradients, and gradient text
- glow, glossy blobs, and blurred colour orbs behind things
- emoji in the navigation or as section icons
- a small pill or badge above every headline
- hype words: "Unlock", "Elevate", "Seamless", "Ultimate", "Journey", "Effortless"
- everything centred
- fake reviews and fake numbers
- pill-shaped corners on everything
- a banner at the top of the page
- many words in ALL CAPS
- icons sitting inside coloured boxes
- bouncing or wiggling animations
- cards inside cards, and "everything equal" layouts where nothing leads

Preferences instead:
- brief, clear wording with no redundant text
- a font chosen on purpose rather than the default (Inter and Instrument Serif are what AI picks every time)

## 2. The 18-point checklist for app screens (arshan.adili)

1. Left-align text.
2. Use one icon set.
3. Use real names and real pictures, never "John Doe" or stock smiles.
4. Choose colour last. Get the layout working in greys first.
5. Keep titles to one line.
6. Keep labels short.
7. Space things equally.
8. Use fewer lines and dividers.
9. Let names wrap instead of cutting them off.
10. Use no gradients.
11. Use one card style.
12. Crop every image the same way.
13. Respect the status bar.
14. Make screens keyboard-safe. The main button stays above the keyboard.

Points 15 to 18 weren't visible in the reel. Fill them in if the reel is seen again.

## 3. Let Claude see its own work (markpyvo)

- Build from a real component library (for example Base UI or Radix) instead of inventing every button, dialog and breadcrumb.
- Give Claude a way to look at what it built, such as screenshots or the Chrome DevTools MCP, so it catches its own layout bugs.
- Use a design skill that offers several completely different directions instead of one safe default. willfrancis's popular "impeccable" skill does this.

## 4. Give the app character (buildercult)

Apps that people remember have at least one of these:

- **Character.** This is a mascot or personality that makes people want to come back.
- **Atmosphere.** The whole app has a world and mood, not just a colour.
- **One big number.** A single hero stat that means something to the person.
- **A widget or a surprise.** Something that lives outside the app, or something unexpected.

The most boring apps are just a dashboard. Guayaba already has the hardest one, a mascot with a voice. Lean on it on every screen.

## How to use this

Before showing any screen, check it against sections 1 and 2 and fix every hit. When offering design options, make them truly different directions, never the same layout in three colours.
