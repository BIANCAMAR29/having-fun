# Loading screens: the 10 patterns and when to use each

From stef__builds' "10 Claude loading screens (#6 makes people want to wait)", rewritten.

| # | Pattern | What it is | Use it when | For Guayaba |
|---|---|---|---|---|
| 1 | Skeleton | Grey shapes of the real layout, fading to content in the same bounds | Lists and cards whose shape you know | Retos list, álbum grid, leaderboard |
| 2 | Progress ring | A ring filling to a check | A short, measurable task | Saving / syncing progress |
| 3 | Liquid fill | A container fills (50% → 100%) | A measurable load you want to feel physical | A guava filling with pink pulp — only if the % is real |
| 4 | Dot wave | Dots rising and falling in sequence | "Typing" or thinking, < 2 s | Guayaba's speech bubble before a line appears |
| 5 | Morphing blob | A soft shape morphing with "Generating…" | AI or creative work | Not needed in the game |
| 6 | **Mini game** | A tiny playable game while you wait; "Ready! one more round?" when done | Long, unavoidable waits (cold start, first download) | **Flap Guayaba in place on the splash while assets load** |
| 7 | Rocket launch | Object rises, altitude % and a vertical gauge | Playful, measurable progress | Guayaba climbing with altitude % on first launch |
| 8 | Text scramble | Letters decode into a greeting | Welcome-back moments | "¡Wepa, de vuelta!" decoding — once, short |
| 9 | Orbit | Planet with orbiting dots and % | Space-themed or ambient waits | Skip — off-brand |
| 10 | Curtain reveal | A colour panel wipes away to reveal the screen | Scene changes, app open | Brand-colour wipe between Inicio and a ride |

## Rules

- Under ~300 ms: show nothing extra. A loader that flashes for 100 ms looks like a glitch.
- Use real progress or none. A bar that hangs at 99% destroys trust.
- The mini game must be the real flap control (one tap), not a new mechanic to learn.
- When loading finishes during the mini game, don't yank the player out: show "¡Lista! Tap pa' volar" and let the next tap start the real ride.
- Keep the loader cheap: it must not slow the load it is covering. Draw with a few cached sprites.
