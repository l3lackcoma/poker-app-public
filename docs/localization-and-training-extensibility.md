# Localization and training extensibility contract (Phase B.5)

This document defines contracts only. It does not add Persian curriculum,
translate modules, export Trainer examples, create training modes, write
Firebase data, or change curriculum progress.

## Supported languages and direction

`src/content/languages.ts` is the canonical Academy registry:

| Language | Code | Direction |
| --- | --- | --- |
| English | `en` | `ltr` |
| German | `de` | `ltr` |
| Spanish | `es` | `ltr` |
| French | `fr` | `ltr` |
| Persian | `fa` | `rtl` |

Direction is metadata, never a language-code conditional. Adding another RTL
language requires one registry entry, after which the shell, curriculum view,
and localized Admin editor derive `dir` from that entry. Persian is a canonical
content language, but no Persian module or UI dictionary is fabricated in this
phase. A request for missing `fa` curriculum remains unavailable; it must not
fall back to an English lesson revision. Missing shell strings may use the
existing English UI fallback and are not curriculum content.

## RTL rendering and poker spatial boundaries

Text, headings, navigation, module lists, callouts, summaries, and localized
Admin inputs follow the active direction. Layout uses inline-start/end utilities
where practical. Semantic terms and structured poker notation use bidirectional
isolation rather than changing the surrounding paragraph.

Poker tables are spatial information, not prose. Seat geometry, Hero/Villain
placement, button/blind relationships, board/card order, bets, and replay
movement must remain in their canonical physical arrangement. Native poker
grids and the interactive iframe stage therefore establish explicit LTR spatial
boundaries. A future localized child exercise may lay out its labels in RTL,
but it must not mirror its table geometry or change its poker-state structure.

## Canonical terminology

`src/content/pokerTerminology.ts` is the single v1 source of truth. It is
source-neutral: it contains stable semantic IDs, canonical displays, categories,
policy, glossary keys, and direction behavior, but no React or Trainer poker
state. Future Phase C tooling must consume this registry rather than introduce
a second display-term list.

Terminology has three conceptual classes:

1. **Protected** terms retain the registry spelling, for example `BTN`, `BB`,
   `3-bet`, `OOP`, `SPR`, `EV`, `NFD`, `OESD`, and `c-bet`.
2. **Policy-controlled** terms are localized only when the product policy in the
   registry explicitly supplies that display. Individual translators do not
   decide independently. V1 currently retains its canonical displays.
3. **Ordinary language** is normal instructional prose. It is translated by a
   human or future provider and is not classified by a broad regex.

Every term has a `glossaryDefinitionKey`. The intended future path is semantic
token → registry → display → optional glossary definition. Definitions can be
localized later without changing token IDs or authored modules.

## Semantic poker tokens

The exact syntax is:

```text
{POKER:STABLE_TERM_ID}
```

Examples: `{POKER:BTN}`, `{POKER:THREE_BET}`, `{POKER:SPR}`. IDs use uppercase
ASCII letters, digits, and underscores, beginning with a letter. Tokens are
plain JSON strings and do not conflict with the supported Markdown markers.
Raw HTML is not a token mechanism.

The React renderer resolves valid tokens to safe nodes. Terms whose registry
direction is `ltr-isolate` render as `<bdi dir="ltr">`; authored HTML remains
escaped. Narrow structured notation—including cards, `12bb`, `SPR 4.2`,
`BTN vs BB`, percentages, and recognizable bet sizes—is similarly isolated.
Ordinary numbers are not globally forced to LTR.

Malformed syntax and unknown IDs fail source schema validation. For matching
stable block IDs, batch validation compares the token-ID multiset in the source
and translation. Removing, modifying, or adding a token changes parity and is
an error; translated prose does not need to equal source prose.

The provider-independent translation workflow is:

```text
author source prose with semantic poker tokens
→ validate source
→ translate ordinary prose only
→ preserve semantic tokens exactly
→ validate translated tokens and per-block parity
→ render tokens through the canonical terminology policy
```

No external translation API is part of this contract.

## Trainer localization boundary

The Phase B public exercise may add an optional `localization` object:

```js
{
  direction: "rtl",
  terminologyVersion: "poker-terminology/v1",
  semanticTermIds: ["BTN", "BB", "THREE_BET"]
}
```

The Academy registry supplies direction and validates the declared IDs during
future Phase C authoring/export. The current Trainer contract validates syntax,
declaration, and version without depending on React, Firebase, or an Academy
runtime. `localizedUi` and optional teaching strings may contain declared
semantic tokens. Existing Phase B exercises without `localization` remain
valid.

Language and localization metadata are outside `hands`. Cards, seats, actions,
board, decision pot, strategy, probabilities, and replay data remain identical
across languages.

## Training taxonomy

The versioned `training-taxonomy/v1` contract uses lowercase kebab-case machine
IDs. It supports `street`, `positions`, `positionSpot`, `heroHandClass`,
`boardTexture`, `actionFamily`, `potType`, `stackDepthBucket`, `potSizeBucket`,
`strategyType`, `difficulty`, `conceptTags`, and `interactionSuitability`.
Localized labels are presentation data and never identity.

Taxonomy is primarily private authoring/selection metadata. A future exporter
may explicitly project only student-safe dimensions needed for an exercise or
result aggregation; it must not project source records, file paths, notes,
selection fingerprints, or shard identities. The same IDs can later drive:

- Practice Mode filters selected by a student;
- curriculum concept → Concept Drill queries;
- weak performance dimension → Weak-Area Training queries;
- controlled difficulty/diversity selection for Daily Challenges;
- performance + difficulty + diversity selection for dynamic sessions.

Millions of library records belong in a dedicated indexed authoring/training
system designed in a later phase, not in curriculum JSON or Firestore lesson
documents. New datasets must preserve versioned contracts, stable IDs,
source/public separation, language-neutral poker state, and optional metadata.

## Decision features and provenance

`decision-features/v1` is optional and additive. A hand with no future features
is valid. A feature has a stable `featureId`, optional machine `unit`, optional
JSON value, provenance, and evidence use. Supported provenance is `recorded`,
`solver-derived`, `calculated`, `inferred`, `assumed-for-display`, or `unknown`.
An unknown feature has no value and is unavailable. An assumed-for-display
feature can be used only for display, never as strategic evidence.

This supports a future pipeline without redesigning today's explanation text:

```text
optional decisionFeatures
→ provenance-aware reasoning evidence
→ explanation generation
→ localized teaching prose with semantic tokens
```

The current explanation engine is unchanged. It must later distinguish recorded
or solver evidence from calculations, inferences, display assumptions, and
unknowns before making claims.

## Progress domain boundary

Curriculum progress and training performance are different domains. Existing
curriculum completion remains at `users/{uid}/progress/{moduleId}` and is not
changed or overloaded. A later training-analytics design may aggregate attempts,
correctness, score, and trend by the stable taxonomy IDs, but this phase creates
no Firestore path or analytics store.
