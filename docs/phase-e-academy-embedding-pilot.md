# Phase E — Academy embedding pilot

## Scope

Phase E embeds the reviewed Phase D replay runtime into Poker Academy without changing iframe security, Firestore, authentication, routing, or progress identity.

## Curriculum placement correction

The authoritative curriculum contains 95 modules: Beginner 01–30, Advanced 31–70, Tournament 71–80, Cash 81–88, and Live 89–95. Internal stable IDs remain course-local (`beginner-01`–`beginner-30`, `advanced-01`–`advanced-40`, and equivalent specialization IDs) so existing progress/bookmark identity does not need a destructive migration. The Academy derives the curriculum's global module number from the course plus local module number.

The Phase D hand is a monotone-flop decision. It therefore belongs with **Beginner Module 12 — Board Texture**, after students have learned rules, hand reading, poker language, position, starting hands, opening ranges, preflop decisions, 3-betting, blinds, flop hand reading, and draws/outs. It no longer appears in Module 01 or Module 08.

- Module 01 — Texas Hold'em Fundamentals: no strategic replay pilot.
- Module 02 — Poker Hand Rankings & Reading Hands: preserves the simple showdown evaluator.
- Module 04 — Position: preserves the position-oriented fixture.
- Module 08 — Introduction to 3-Betting: no flop-texture pilot.
- Module 12 — Board Texture: contains the Phase E replay integration pilot.

The pilot remains a development/draft fixture, not final authored Module 12 lesson content.

## Public assets

- Shared runtime: `/interactive/runtime/v1/`
- Pilot: `/interactive/beginner/module-12/decision-pilot/en/index.html`
- Public example ID: `beginner-12-decision-pilot`
- Public package contains only the self-contained `index.html` plus source-neutral `example-data.js` used for deterministic verification.
- Source/dataset provenance remains outside Poker Academy.

## Security and behavior

The iframe contract remains `sandbox="allow-scripts"` with no `allow-same-origin`. Because that sandbox gives the child document an opaque origin, the pilot does not depend on runtime JavaScript or CSS subresource loads. Instead, the Academy pilot embeds an exact hash-authorized snapshot of the reviewed runtime v1 files, source-neutral exercise data, and runtime CSS directly in the exercise document. The verifier reconstructs the inline bundle from canonical files and requires a byte-for-byte match.

Network connections remain disabled with `connect-src 'none'`; no `allow-same-origin`, remote origins, or `unsafe-inline` are added. The existing validated `postMessage` bridge is unchanged.

## Progress constraint

The Academy currently treats an accepted `EXAMPLE_COMPLETED` event as completion of the enclosing module. Until progress architecture is intentionally revisited, each module may have at most one progress-bearing exercise. Module 12's Phase E pilot is the only progress-bearing exercise in its current draft/seed fixture.
