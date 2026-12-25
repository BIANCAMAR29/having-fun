# Game Center (next step, after the paid Apple account)

Status: prepared, not switched on. The JS side is wired and tested against a fake plugin.
The native side is a small local plugin in `extras/gamecenter/` that is **not in the Xcode
target yet**, so the app builds and runs today without it, including on a free Personal Team
(which cannot use the Game Center capability).

## Why a local plugin and not an npm one
Checked npm on 2026-12-22 (Capacitor 9.2.0 is the current stable):
* `@openforge/capacitor-game-connect` last release 5.0.2 (Dec 2023), unmaintained.
* Forks `capacitor-game-connect-8`, `@ni2khanna/capacitor-game-connect` 8.0.1,
  `@osmanraifgunes/capacitor-game-connect` 8.1.0: one-person forks, Capacitor 8, no 9 release.
* `@bavrk/capacitor-game-center` 0.1.0: peer dep `<9.0.0`, single release.
* `@idleflowgames/capacitor-play-games` 0.4.0: peer dep `^8.5.1`.
None declares Capacitor 9 support or has a maintenance record worth depending on. GameKit
needs only four calls, so `GameCenterPlugin.swift` (~100 lines) is simpler to own.
It has **not been compiled** (no Xcode on Linux). Expect to fix small Swift errors, if any,
on the first build.

## What the app does with it (src/app-native.js)
* On launch: `GameCenter.signIn()` (Apple shows its sign-in sheet or the welcome banner).
  After sign-in, every medal already earned is reported (Game Center ignores repeats).
* On every crash: `submitScore({ leaderboardId: 'vg_best', score })`. Game Center keeps the best.
* On every new medal: `reportAchievement({ achievementId: 'vg_medal_<id>', percent: 100 })`.
* The Ajustes sheet (header gear), group «En el iPhone», shows a Game Center row whose «Abrir» opens the leaderboard.
* Off switch: `GAME_CENTER = false` in src/app-native.js, or the plugin simply not installed.

## App Store Connect setup (owner does this, no keys involved)
1. App record for `pr.vuelaguayaba.app` exists (MAC_STEPS step 24).
2. In the app: Features (or Services) > Game Center. Turn Game Center on for the app version.
3. Leaderboard: Classic, ID `vg_best`, reference name "Mejor puntuación", score format Integer,
   sort High to Low, submission type Best Score. Localization Spanish name "Mejor puntuación",
   English "Best score".
4. Achievements, one per medal. ID = `vg_medal_` + medal id. Each needs a name, two
   descriptions (before and after earning), points (total for the app must be 1000 or less),
   and an image 512x512 or 1024x1024 (Claude can render these from the medal emoji).

| Achievement ID | Medal | How it is earned |
|---|---|---|
| vg_medal_trota | 🗺️ Trotamundos | Play every map |
| vg_medal_noche | 🌙 Nocturna | Last until the moon comes out |
| vg_medal_cien | 💯 Centenaria | 100 pts in one game |
| vg_medal_hard | 🎯 Sin miedo | 40 pts in Hard |
| vg_medal_huracan | 🌀 Sobreviviente | 50 pts in Huracán |
| vg_medal_retadora | 📅 Retadora | 5 daily challenges |
| vg_medal_semana | 🔥 Una semana | 7 day streak |
| vg_medal_col20 | 📖 Coleccionista | 20 album items |
| vg_medal_dorado | 🌟 Suerte dorada | Catch the golden coquí |
| vg_medal_full | 👑 ¡Álbum completo! | Whole album |
| vg_medal_trasnocha | 🌙 Trasnochá | Reach night on 3 maps the same day |
| vg_medal_antojera | Antojera | 3 rare treats in a day |
| vg_medal_mipueblo | Mi pueblo | Same map 3 days in a row |
| vg_medal_navlarga | La Navidad más larga | Play every week from Nov 15 to the SanSe |

The list comes from `MEDALS` in cotorra/index.html (`grep -n "MEDALS" cotorra/index.html`).
If a medal is added to the game, add an achievement with the matching id. An id that does not
exist in App Store Connect just fails quietly.

## Xcode steps (on the Mac, after enrolling)
1. Drag `extras/gamecenter/GameCenterPlugin.swift` and `GuayabaViewController.swift` into the
   `App` folder in Xcode's left column. Tick "Copy items if needed" and target "App".
2. In `ios/App/App/CapacitorView.swift` change `CAPBridgeViewController()` inside
   `makeUIViewController` to `GuayabaViewController()` (leave the return type as is).
3. Target App > Signing & Capabilities > + Capability > Game Center (paid team only).
4. Build to a real iPhone signed into a Game Center sandbox or real account, play, crash,
   open Ajustes > Game Center. Scores can take a few minutes to show.
