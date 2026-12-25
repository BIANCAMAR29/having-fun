---
name: mobile-ui-polish
description: Make a phone screen feel finished with small motion and clean forms. Use when buttons or screens feel cheap, stiff or jumpy, when building or fixing a form or text field on mobile, or when someone asks for polish, micro-animations or "make it feel like a real app".
---

# Mobile UI polish

These notes come from two reels Stassi shared on 24 Dec 2026: one from shiv.remastered ("13 micro-animations, same design, same layout") and one from gadirlabs (mobile forms).

## Micro-animations that pay off on a phone

1. **Button press.** The button scales to about 0.96 on press and springs back on release. The tap action never waits for the animation.
2. **Tab indicator.** One indicator slides to the new choice with translateX, instead of the highlight jumping.
3. **Number counter.** When a number changes it counts up quickly (about 400 ms, eased) using `font-variant-numeric: tabular-nums`, so the digits don't jitter and nothing around them moves.
4. **Animated sorting.** When an item changes place in a list (a leaderboard climb, for example), it slides to its new spot with the FLIP technique.
5. **Slide direction.** Sheets slide up from the bottom and slide down when closed. Going forward slides left and going back slides right.
6. **Interruptible.** A tap during an animation is never blocked. The animation retargets or finishes at once.
7. **Icon morph.** A two-state icon (sound on/off, for example) crossfades or morphs between its states.
8. **Expanding cards and buttons.** An element grows in place so the person doesn't lose their position.

Mouse spotlight and magnetic buttons are desktop ideas, so skip them on phones.

## Mobile forms

- **Font size.** The input font is at least 16px, because iPhone zooms in on anything smaller.
- **Labels.** The label stays visible outside the box, never only as a placeholder.
- **The right keyboard.** Use inputmode="numeric" for numbers, a typed date with a numeric keypad instead of a calendar for a birthday, and set autocapitalize, autocomplete, enterkeyhint and spellcheck to fit the field.
- **Toggles.** Use a segmented toggle instead of small radio buttons for 2 or 3 choices.
- **The thumb.** The main button sits at the bottom, where the thumb is.
- **Errors.** Errors are in plain words, right under the field, and they show only after the person tries to submit.
- **Useful feedback.** Show something useful as the person types (for example "You're 30" under a birthday).

## Rules for doing it

- **Cheap motion.** Animate transform and opacity only, with no layout changes and nothing running while the screen is idle. Measure that idle DOM mutations stay at zero and that taps are not slower.
- **Reduced motion.** Respect prefers-reduced-motion and turn the animations off there.
- **Nothing moves by itself.** If a measured layout-shift test exists (cardshift in the Guayaba suite), it must stay at 0 px.
- **Show it.** Show before and after as a short clip or frame strip before shipping.

## UX laws (from motion_ui_interface, "Six laws, six side-by-side proofs")

- **Closure.** Let the next card peek at the edge, so people can tell the row keeps going. A row that fits exactly looks finished.
- **Figure-ground.** Dim the background (about 70%) behind a sheet or dialog, so there is only one thing to look at.
- **Banner blindness.** People skip anything that looks like an ad. Style an important notice like content, inside the flow, and not as a bright box at the top.
- **Parkinson's law.** Shrink the task. Fill in what you already know, and replace typing with a lookup or a choice.
- **Connectedness.** A line joining the steps of a flow reads as one group and shows the order.
- **Choice overload.** Show fewer options up front (about 6 instead of 24), and put the rest one tap away.

## Icon style (from Uber Eats category icons, shared 25 Dec 2026)

- **The look.** The icons are flat with no outlines. Each object has 2 or 3 tones (a base, a shade on one side and one small highlight) and sits at a slight 3/4 angle. The shapes are big and simple, and a plain label sits under each icon.
- **One palette for the whole set.** Every icon uses the same few warm colours. A single dark accent (black or near-black) appears sparingly, for example as the inside of a bowl, a straw or a lid.
- **The same rules for every icon.** They share one light direction, one corner radius and one visual weight, so a row of them reads as a family.
- **Use them instead of emoji.** In an app's UI, draw icons in this style (inline SVG) rather than using Apple emoji, which look different on every device and clash with the palette.
- **For Guayaba.** This style fits the game's food and album pictures and the Centro's section icons. Draw our own subjects, never copy someone else's drawings.
