(function(global){
"use strict";
const projection={
  "terms": [
    {
      "canonicalDisplay": "UTG",
      "category": "position",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.utg",
      "id": "UTG",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "UTG+1",
      "category": "position",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.utg_1",
      "id": "UTG_1",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "UTG+2",
      "category": "position",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.utg_2",
      "id": "UTG_2",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "LJ",
      "category": "position",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.lj",
      "id": "LJ",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "HJ",
      "category": "position",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.hj",
      "id": "HJ",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "CO",
      "category": "position",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.co",
      "id": "CO",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "BTN",
      "category": "position",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.btn",
      "id": "BTN",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "SB",
      "category": "position",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.sb",
      "id": "SB",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "BB",
      "category": "position",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.bb",
      "id": "BB",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "IP",
      "category": "positional",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.ip",
      "id": "IP",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "OOP",
      "category": "positional",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.oop",
      "id": "OOP",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "Hero",
      "category": "participant",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.hero",
      "id": "HERO",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "Villain",
      "category": "participant",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.villain",
      "id": "VILLAIN",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "bb",
      "category": "metric",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.bb_unit",
      "id": "BB_UNIT",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "Check",
      "category": "action",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.check",
      "id": "CHECK",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "Bet",
      "category": "action",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.bet",
      "id": "BET",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "Call",
      "category": "action",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.call",
      "id": "CALL",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "Fold",
      "category": "action",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.fold",
      "id": "FOLD",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "Raise",
      "category": "action",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.raise",
      "id": "RAISE",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "All-in",
      "category": "action",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.all_in",
      "id": "ALL_IN",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "Open",
      "category": "action",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.open",
      "id": "OPEN",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "2-bet",
      "category": "action",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.two_bet",
      "id": "TWO_BET",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "3-bet",
      "category": "action",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.three_bet",
      "id": "THREE_BET",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "4-bet",
      "category": "action",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.four_bet",
      "id": "FOUR_BET",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "5-bet",
      "category": "action",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.five_bet",
      "id": "FIVE_BET",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "limp",
      "category": "action",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.limp",
      "id": "LIMP",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "iso",
      "category": "action",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.iso",
      "id": "ISO",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "c-bet",
      "category": "action",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.continuation_bet",
      "id": "CONTINUATION_BET",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "donk bet",
      "category": "action",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.donk_bet",
      "id": "DONK_BET",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "probe",
      "category": "action",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.probe",
      "id": "PROBE",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "delayed c-bet",
      "category": "action",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.delayed_continuation_bet",
      "id": "DELAYED_CONTINUATION_BET",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "overbet",
      "category": "action",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.overbet",
      "id": "OVERBET",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "block bet",
      "category": "action",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.block_bet",
      "id": "BLOCK_BET",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "check-call",
      "category": "action",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.check_call",
      "id": "CHECK_CALL",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "check-fold",
      "category": "action",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.check_fold",
      "id": "CHECK_FOLD",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "check-raise",
      "category": "action",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.check_raise",
      "id": "CHECK_RAISE",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "bet-call",
      "category": "action",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.bet_call",
      "id": "BET_CALL",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "bet-fold",
      "category": "action",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.bet_fold",
      "id": "BET_FOLD",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "bet-raise",
      "category": "action",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.bet_raise",
      "id": "BET_RAISE",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "Preflop",
      "category": "street",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.preflop",
      "id": "PREFLOP",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "Flop",
      "category": "street",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.flop",
      "id": "FLOP",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "Turn",
      "category": "street",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.turn",
      "id": "TURN",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "River",
      "category": "street",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.river",
      "id": "RIVER",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "Pot",
      "category": "metric",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.pot",
      "id": "POT",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "Stack",
      "category": "metric",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.stack",
      "id": "STACK",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "Effective stack",
      "category": "metric",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.effective_stack",
      "id": "EFFECTIVE_STACK",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "EV",
      "category": "metric",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.ev",
      "id": "EV",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "Equity",
      "category": "metric",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.equity",
      "id": "EQUITY",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "Fold equity",
      "category": "metric",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.fold_equity",
      "id": "FOLD_EQUITY",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "SPR",
      "category": "metric",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.spr",
      "id": "SPR",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "Pot odds",
      "category": "metric",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.pot_odds",
      "id": "POT_ODDS",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "TP",
      "category": "hand-draw",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.top_pair",
      "id": "TOP_PAIR",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "2P",
      "category": "hand-draw",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.two_pair",
      "id": "TWO_PAIR",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "set",
      "category": "hand-draw",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.set",
      "id": "SET",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "trips",
      "category": "hand-draw",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.trips",
      "id": "TRIPS",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "FD",
      "category": "hand-draw",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.flush_draw",
      "id": "FLUSH_DRAW",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "NFD",
      "category": "hand-draw",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.nut_flush_draw",
      "id": "NUT_FLUSH_DRAW",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "OESD",
      "category": "hand-draw",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.oesd",
      "id": "OESD",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "GS",
      "category": "hand-draw",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.gutshot",
      "id": "GUTSHOT",
      "policy": "protected"
    },
    {
      "canonicalDisplay": "combo draw",
      "category": "hand-draw",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.combo_draw",
      "id": "COMBO_DRAW",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "overcards",
      "category": "hand-draw",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.overcards",
      "id": "OVERCARDS",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "value bet",
      "category": "strategy",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.value_bet",
      "id": "VALUE_BET",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "bluff",
      "category": "strategy",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.bluff",
      "id": "BLUFF",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "semi-bluff",
      "category": "strategy",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.semi_bluff",
      "id": "SEMI_BLUFF",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "thin value",
      "category": "strategy",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.thin_value",
      "id": "THIN_VALUE",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "protection",
      "category": "strategy",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.protection",
      "id": "PROTECTION",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "pot control",
      "category": "strategy",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.pot_control",
      "id": "POT_CONTROL",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "Range",
      "category": "strategy",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.range",
      "id": "RANGE",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "polarized",
      "category": "strategy",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.polarized",
      "id": "POLARIZED",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "merged",
      "category": "strategy",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.merged",
      "id": "MERGED",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "Blocker",
      "category": "strategy",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.blocker",
      "id": "BLOCKER",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "unblock",
      "category": "strategy",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.unblock",
      "id": "UNBLOCK",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "range advantage",
      "category": "strategy",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.range_advantage",
      "id": "RANGE_ADVANTAGE",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "nut advantage",
      "category": "strategy",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.nut_advantage",
      "id": "NUT_ADVANTAGE",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "rainbow",
      "category": "board-texture",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.rainbow",
      "id": "RAINBOW",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "two-tone",
      "category": "board-texture",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.two_tone",
      "id": "TWO_TONE",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "monotone",
      "category": "board-texture",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.monotone",
      "id": "MONOTONE",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "paired",
      "category": "board-texture",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.paired",
      "id": "PAIRED",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "connected",
      "category": "board-texture",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.connected",
      "id": "CONNECTED",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "dry",
      "category": "board-texture",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.dry",
      "id": "DRY",
      "policy": "policy-controlled"
    },
    {
      "canonicalDisplay": "wet",
      "category": "board-texture",
      "directionBehavior": "ltr-isolate",
      "glossaryDefinitionKey": "poker.terms.wet",
      "id": "WET",
      "policy": "policy-controlled"
    }
  ],
  "version": "poker-terminology/v1"
};
projection.terms=Object.freeze(projection.terms.map(term=>Object.freeze(term)));
global.PokerAcademyTerminologyRegistry=Object.freeze(projection);
})(window);
