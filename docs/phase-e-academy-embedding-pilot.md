# Phase E — Academy embedding pilot

## Scope

Phase E embeds the reviewed Phase D replay runtime into Poker Academy without changing iframe security, Firestore, authentication, routing, or progress identity.

## Curriculum placement correction

The first draft temporarily targeted Beginner Module 01. Browser review showed that was pedagogically inappropriate: Module 01 teaches card hierarchy and should keep its simple showdown hand-evaluation exercise. A replay hand that uses position labels, betting actions, sizing, and flop texture assumes knowledge students have not yet learned.

The integration pilot therefore targets **Beginner Module 08 — Playing the Flop: Dry vs. Wet Textures**. By Module 08, the pathway has already introduced action flow, position, starting-hand selection, pot odds, implied odds, and bet sizing. The Phase D hand is a monotone-flop decision and is suitable as an integration pilot there.

Module 01 is explicitly preserved unchanged.

## Public assets

- Shared runtime: `/interactive/runtime/v1/`
- Pilot: `/interactive/beginner/module-08/decision-pilot/en/index.html`
- Public example ID: `beginner-08-decision-pilot`
- Public package contains only `index.html` and `example-data.js`.
- Source/dataset provenance remains outside Poker Academy.

## Security and behavior

The iframe contract remains `sandbox="allow-scripts"` with no `allow-same-origin`. Because that sandbox gives the child document an opaque origin, the pilot does not fetch JavaScript or CSS subresources at runtime. Instead, the Academy build embeds an exact hash-authorized snapshot of the reviewed runtime v1 files, the exercise data, and runtime v1 CSS directly into the exercise document. The verifier reconstructs that inline bundle from the canonical runtime files and requires a byte-for-byte match. Network connections remain disabled with `connect-src 'none'`; no `allow-same-origin`, remote origins, or `unsafe-inline` are added. The existing validated `postMessage` bridge is unchanged.

The pilot remains draft-only and must not be published to students as final curriculum prose. It exists to verify end-to-end integration through the Academy renderer and progress bridge.

## Progress constraint

The Academy currently treats an accepted `EXAMPLE_COMPLETED` event as completion of the enclosing module. Until progress architecture is intentionally revisited, each module may have at most one progress-bearing exercise. Module 08's Phase E pilot is the only such exercise in its draft/seed fixture.
