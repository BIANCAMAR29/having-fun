---
name: design-system-first
description: Set up a written design system (a DESIGN.md) before building screens, so everything Claude or any agent makes looks like the same brand. Use when starting a new app, site, deck or dashboard, when designs look generic or inconsistent, when several agents or chats build parts of one product, or when someone wants work "on brand".
---

# Design system first

These notes come from two reels Stassi shared on 25 Dec 2026. One is by nick_saraev ("premium design with Claude Code") and the other by thecoachbraydon ("Everyone's Claude Design looks identical, fix it in 30 seconds").

Both make the same point. Generated design looks generic because every chat starts from zero and guesses. To fix it, write the brand down once and make every chat read it.

## 1. Collect real references first

- **Inspiration.** Gather 3 to 5 screens or sites you want it to feel like: curated galleries, apps you like, or your own best screen. A model copies a direction much better than it follows adjectives like "premium" or "clean".
- **The existing brand.** If a brand already exists (a website, a logo, a deck), use it as the source. In Claude Design you can paste the company website, upload the logo and fonts, or link the code, and it builds the system from them.

## 2. Write a DESIGN.md

The DESIGN.md is one plain file at the root of the project. Every chat and agent reads it before building anything. It contains:

- **Colours with roles.** List 4 or 5 colours and give each one a job (hero, accent, text, surfaces), with the hex value and the contrast pairs that pass.
- **Typography.** Use one display font and one text font, with sizes for title, heading, body and small text. Typography is the biggest single tell between premium and generic.
- **Spacing and shape.** Use one spacing scale (for example 4, 8, 12, 16, 24, 32), one corner radius and one shadow style.
- **Components.** Describe how a primary button, a secondary button, a card, a list row, a sheet and an input look, plus their pressed and disabled states.
- **Icons and images.** Pick one icon style and say what photos or illustrations look like.
- **Voice.** Describe how the words sound, with 3 example lines and a list of words never to use.
- **Do and don't.** Give 5 to 10 rules learned from feedback, for example "never more than one bright colour per screen".

The "Awesome DESIGN.md" collection on GitHub has examples extracted from real websites, which are useful for seeing the format.

## 3. Check every screen against a short list

These checks are based on the Web Interface Guidelines that Vercel publishes.

- **Tap targets.** They are at least 44 px on mobile.
- **Inputs.** Their text is at least 16 px, so iPhone doesn't zoom. Inputs never lose what was typed.
- **Focus.** It is always visible when using a keyboard.
- **Loading.** Show a loading state on any button that waits, and avoid flicker on fast loads.
- **Optimistic updates.** Update the screen right away and undo it if the server fails.
- **Destructive actions.** Ask for confirmation or offer undo.
- **Text.** Don't block paste, and keep the text selectable.
- **The URL.** It keeps state such as tabs and filters, so back and refresh work.

## 4. Keep it alive

When the person corrects a design, add the lesson to the DESIGN.md right away. The next screen then starts from it.

## For Guayaba

The game and the Centro each get a DESIGN.md once Stassi picks the palette and the Centro layout. Every agent that touches UI reads it first.
