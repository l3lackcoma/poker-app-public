# Google AI Studio handoff - Poker Academy public app

This branch preserves the current public-app state, including previously unpushed work.

No visual cleanup or redesign was performed automatically in this repository.
The goal of this branch is to make the current public app safely available on GitHub before the
frontend is rebuilt or integrated in Google AI Studio.

## Related PokerTrainer repository

The PokerTrainer authoring/data repository has its own `google-ai-studio-handoff` branch.

That repository contains:
- PokerBench production data
- normalized-hand logic
- poker explanation logic
- runtime/public contracts
- the AI Studio build prompt for rebuilding the poker replayer visuals

## Rule for Google AI Studio

Treat this public app repository as the Academy/application shell and integration target.

Do not silently change poker semantics, normalized-hand fields, pot/stack accounting or source provenance.

When rebuilding the hand replayer:
- use a responsive layout system
- keep full element bounding boxes inside the frame
- keep Hero and opponent cards fully visible
- make the table the dominant visual
- use side controls in landscape Study mode
- avoid whole-page scrolling in landscape
- do not show a green "Hero to act" banner in Study mode
