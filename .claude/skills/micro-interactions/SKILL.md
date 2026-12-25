---
name: micro-interactions
description: Exact timings and rules for 11 premium micro-interactions (theme reveal from the tap point, connected progress steps, skeleton-to-content swap, live input feedback, elastic overscroll, swipe actions, hold to confirm, floating toolbar, particle feedback, selection stacking, empty-state transition) plus 10 loading-screen patterns, with how each maps to a phone game UI (score, retos, outfit picker, game over, settings, splash). Use whenever building or reviewing any interaction, transition, loading or splash screen, confirm dialog, progress or checklist UI, or when something "works but feels cheap", even if the person only says "make it feel nicer" or "add some animation".
---

# Micro-interactions

Inspiration: the reel "11 more microinteractions" by **shiv.remastered** (part 2 of "same design, only motion changes") and "10 Claude loading screens" by **stef__builds**, both shared by Stassi on 25 Dec 2026. Everything below is rewritten in our own words.

The core claim: two screens with an identical layout and identical features can feel cheap or premium depending only on motion. Motion is not decoration; it explains what just happened (where the new thing came from, what is connected to what, what got done).

This skill adds to `mobile-ui-polish` (button press, tab indicator, number counter, FLIP sorting, sheet direction, interruptible motion). Read that one for the basics; this one is the next layer. For timing feel and follow-through on characters, see `motion-direction`.

## Global rules (apply to all 11)

- **Animate transform and opacity only.** Never animate width, height, top or left; never cause a layout shift. In a canvas game, nothing here may add per-frame cost while the player is flying.
- **Durations live between 180 and 400 ms.** 200–220 ms for UI state changes, 360 ms for decorative fades, 1.2 s only for deliberate holds.
- **Ease out when something arrives, ease in when it leaves.** Springs for things the finger touched.
- **Never block input.** A tap mid-animation retargets or finishes it.
- **prefers-reduced-motion:** keep the state change, drop the travel (crossfade 120 ms instead).
- **One motion per moment.** If three things animate at once, nothing reads.

## The 11, with numbers

| # | Pattern | The rule (numbers as shown in the reel) | Without it |
|---|---|---|---|
| 1 | **Theme switching** | The new theme reveals as a circle growing from the **exact point that was tapped** (origin = centre of the toggle). | The whole screen flips at once. |
| 2 | **Progress indicators** | When a step completes, a line **fills from the done step to the next node, and the next node lights up: fill + next node in 220 ms.** The steps read as one connected path. | The checkmark just appears; steps feel separate. |
| 3 | **Skeleton transition** | Placeholders fade into the real content **in the same bounds, with no layout shift.** The skeleton is the exact shape of what replaces it. | The skeleton vanishes and content pops in somewhere else. |
| 4 | **Input feedback** | Requirements tick off **live as the person types** (12+ characters, a number, a symbol), with a strength bar filling. | Errors appear only after submit. |
| 5 | **Elastic overscroll** | At the end of a list, the content **moves with resistance** (a fraction of the finger's travel), **then springs back on release.** | A dead stop. |
| 6 | **Swipe actions** | **Drag → reveal → snap.** The action (e.g. Archive) is revealed progressively under the row as the finger moves, then snaps open or closed. | The action buttons appear all at once. |
| 7 | **Hold to confirm** | For destructive actions: **hold 1.2 s, the button fills while held, early release cancels** (it drains back). A completed hold shows "✓ Done". | A tap deletes instantly, or a modal nags. |
| 8 | **Floating toolbar** | Controls appear **anchored to the selection bounds**, right where the person just selected. | A fixed toolbar far away. |
| 9 | **Particle feedback** | A small burst on completion — **decorative, fades in 360 ms.** Never blocks, never repeats on the same item. | A completed task is just a tick. |
| 10 | **Multi-selection stacking** | When several selected items are dragged, they **gather into one stack under the finger with a count badge** (e.g. "3 files"). (No timing was shown; use 200–240 ms with a slight stagger.) | Several ghosts fly separately. |
| 11 | **Empty-state transition** | When the last item is done, it **collapses (200 ms), then the empty state rises into place (220 ms).** | The list snaps to "all caught up". |

## Mapping to ¡Vuela, Guayaba!

- **Score (in flight):** no particles and no layout motion during play. The score number changes with tabular digits, no bounce. Particles (9) only at the moment of a new récord, on the game-over card, 360 ms, once.
- **Retos list:** progress (2) for multi-step retos — fill to the next node in 220 ms. When a reto completes: particle (9) on its check, then the row collapses 200 ms and the next reto rises 220 ms (11). When all are done, the empty state ("¡Ya terminaste los retos de hoy!") rises the same way.
- **Outfit picker:** previewing an outfit is a crossfade on Guayaba in place (3: same bounds). Locked outfits show live requirements (4): "faltan 3 vuelos" ticking down. A horizontal row of outfits gets elastic overscroll (5) at both ends.
- **Game over:** the card rises 220 ms after the crash shake settles; the "otra vez" button sits under the thumb and is tappable immediately (never wait for the animation). New récord → particles (9).
- **Settings:** day/night or theme reveals from the toggle (1). "Borrar progreso" uses hold to confirm (7), 1.2 s, release cancels — never a single tap.
- **Álbum / collections:** swipe actions (6) only if there is a real action; selection stacking (10) only if multi-select exists. Don't add these just to have them.
- **Loading / splash:** see below.

## Loading screens (stef__builds, "10 loading screens")

The ten patterns: skeleton, progress ring, liquid fill, dot wave, morphing blob, **mini game**, rocket launch (altitude % with a vertical gauge), text scramble ("Welcome back, Sam" decoding), orbit (planet with % below), curtain reveal (a colour panel wipes away to the real screen).

The one called out: **#6 mini game makes people want to wait** — a tiny runner ("press to play while you wait"), with "Ready! (one more round?)" when loading finishes. The lesson: if waiting is unavoidable, give the thumb something to do; if it's short, don't show a loader at all.

For Guayaba (see `references/loading-for-guayaba.md` for details):
- **Under ~300 ms:** no loader. Show the splash art only.
- **Cold start / big asset load:** the splash *is* a mini game — Guayaba already flaps on tap, so let the player flap in place over the splash while assets load; show "¡Lista! Tap pa' volar" when done. Never take control away mid-flap.
- **Between scenes:** curtain reveal in the brand colour (one wipe, ≤ 300 ms), not a spinner.
- **Real percentage known:** liquid fill or a guava filling up — only if the number is real. Never fake progress.

## Do

- Put the motion where the cause is: from the tapped point, from the selection, from the finished step.
- Keep the same bounds when swapping placeholder → content.
- Give destructive actions friction (hold), and cheap actions none.
- Make decorative motion skippable and short (≤ 360 ms).

## Don't

- Don't animate during gameplay frames anything that isn't the game.
- Don't stack particle + bounce + glow on one event.
- Don't use a spinner when a skeleton of the real shape is possible.
- Don't fake a progress bar. Don't make anyone wait for an animation to tap.
- Don't add patterns (swipe, stacking, floating toolbar) where the screen has no matching action.

## Checklist

- [ ] Each animation names its origin (tap point, selection, previous step).
- [ ] Durations: 200–220 ms state, 360 ms decorative, 1.2 s hold; nothing over 400 ms except holds.
- [ ] Zero layout shift (skeleton and content share bounds).
- [ ] Destructive action uses hold-to-confirm; release cancels.
- [ ] No extra per-frame cost during flight; idle screen does zero work.
- [ ] Reduced-motion path exists.
- [ ] Loader only if the wait is > 300 ms; mini game for long cold starts.
- [ ] Before/after clip recorded and compared.

## Sound variation (avoid the "machine gun effect")
A sound that repeats identically sounds fake. For every repeated sound (flap, point, hit, tap), randomize the pitch by about ±6–8 % and the volume by about ±10 %, and rotate round-robin through 2–4 variations. If the sounds are synthesized, vary the frequency and envelope slightly. This costs nothing per call.
