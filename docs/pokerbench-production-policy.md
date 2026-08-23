# PokerBench production policy

The current production training corpus is PokerBench only: 510,000 examples (33,063 flop; 211,250 turn; 265,687 river).

PokerBench supplies one recorded preferred action, not a mixed-strategy distribution. The UI may explain why alternatives could become viable under different known factors, but it must never fabricate frequencies, EV, or opponent tendencies.

TexasSolver data remains outside the production Academy until a future solver corpus has the context required for trustworthy student presentation.
