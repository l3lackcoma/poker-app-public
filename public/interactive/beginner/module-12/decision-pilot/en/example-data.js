window.PokerAcademyExerciseData = {
  "completion": {
    "mode": "all-required",
    "requiredHands": 1
  },
  "exampleId": "beginner-12-decision-pilot",
  "hands": [
    {
      "board": [
        "Qc",
        "8c",
        "Ac"
      ],
      "buttonSeat": "BTN",
      "decision": {
        "availableActions": [
          "Fold",
          "Call",
          "Raise 22"
        ],
        "index": 5,
        "pot": 15,
        "potProvenance": "recorded",
        "recommendedAction": "Raise 22",
        "strategy": {
          "actionFrequencies": {},
          "kind": "single-action"
        }
      },
      "display": {
        "heroSeat": "MP (HJ)",
        "heroSeatProvenance": "reconstructed",
        "villainSeatProvenance": "reconstructed",
        "villainSeats": [
          "BTN"
        ]
      },
      "handId": "beginner-12-decision-pilot-hand-1",
      "heroCards": [
        "Qs",
        "Qh"
      ],
      "heroRole": "OOP",
      "heroSeat": "MP (HJ)",
      "participants": [
        "MP (HJ)",
        "BTN"
      ],
      "provenance": {
        "buttonSeat": "reconstructed",
        "heroSeat": "reconstructed",
        "postflop": "recorded",
        "preflop": "recorded",
        "replay": "reconstructed",
        "villainSeats": "reconstructed"
      },
      "replayEvents": [
        {
          "accounting": {
            "contributionDelta": 2,
            "currentCommitment": 0,
            "previousCurrentTarget": 1,
            "raiseIncrement": 1,
            "targetCommitment": 2
          },
          "actionText": "MP (HJ) raises to 2bb",
          "actorSeat": "MP (HJ)",
          "provenance": "recorded",
          "street": "Preflop",
          "targetCommitment": 2,
          "type": "raise",
          "unit": "bb"
        },
        {
          "accounting": {
            "contributionDelta": 2,
            "currentCommitment": 0,
            "previousCurrentTarget": 2,
            "raiseIncrement": null,
            "targetCommitment": 2
          },
          "actionText": "BTN calls",
          "actorSeat": "BTN",
          "provenance": "recorded",
          "street": "Preflop",
          "targetCommitment": 2,
          "type": "call"
        },
        {
          "actionText": "Flop Qc 8c Ac",
          "actorSeat": null,
          "cards": [
            "Qc",
            "8c",
            "Ac"
          ],
          "provenance": "recorded",
          "street": "Flop",
          "type": "deal-board"
        },
        {
          "accounting": {
            "contributionDelta": 2,
            "currentCommitment": 0,
            "previousCurrentTarget": 0,
            "raiseIncrement": null,
            "targetCommitment": 2
          },
          "actionText": "MP (HJ) (OOP) bets 2",
          "actorRole": "OOP",
          "actorSeat": "MP (HJ)",
          "provenance": "recorded",
          "street": "Flop",
          "targetCommitment": 2,
          "type": "bet"
        },
        {
          "accounting": {
            "contributionDelta": 8,
            "currentCommitment": 0,
            "previousCurrentTarget": 2,
            "raiseIncrement": 6,
            "targetCommitment": 8
          },
          "actionText": "BTN (IP) raises to 8",
          "actorRole": "IP",
          "actorSeat": "BTN",
          "provenance": "recorded",
          "street": "Flop",
          "targetCommitment": 8,
          "type": "raise"
        }
      ],
      "replaySnapshots": [
        {
          "actingSeat": null,
          "board": [],
          "commitments": {
            "BB": 1,
            "BTN": 0,
            "CO": 0,
            "MP (HJ)": 0,
            "MP (LJ)": 0,
            "SB": 0.5,
            "UTG": 0,
            "UTG+1": 0,
            "UTG+2": 0
          },
          "currentTarget": 1,
          "folded": {
            "BB": false,
            "BTN": false,
            "CO": false,
            "MP (HJ)": false,
            "MP (LJ)": false,
            "SB": false,
            "UTG": false,
            "UTG+1": false,
            "UTG+2": false
          },
          "heroSeat": "MP (HJ)",
          "lastAction": "Blinds posted",
          "lastActionAccounting": null,
          "potProvenance": "reconstructed",
          "settledPot": 0,
          "stacks": {
            "BB": 99,
            "BTN": 100,
            "CO": 100,
            "MP (HJ)": 100,
            "MP (LJ)": 100,
            "SB": 99.5,
            "UTG": 100,
            "UTG+1": 100,
            "UTG+2": 100
          },
          "street": "Preflop"
        },
        {
          "actingSeat": "MP (HJ)",
          "board": [],
          "commitments": {
            "BB": 1,
            "BTN": 0,
            "CO": 0,
            "MP (HJ)": 2,
            "MP (LJ)": 0,
            "SB": 0.5,
            "UTG": 0,
            "UTG+1": 0,
            "UTG+2": 0
          },
          "currentTarget": 2,
          "folded": {
            "BB": false,
            "BTN": false,
            "CO": false,
            "MP (HJ)": false,
            "MP (LJ)": false,
            "SB": false,
            "UTG": false,
            "UTG+1": false,
            "UTG+2": false
          },
          "heroSeat": "MP (HJ)",
          "lastAction": "MP (HJ) raises to 2bb",
          "lastActionAccounting": {
            "contributionDelta": 2,
            "currentCommitment": 0,
            "previousCurrentTarget": 1,
            "raiseIncrement": 1,
            "targetCommitment": 2
          },
          "potProvenance": "reconstructed",
          "settledPot": 0,
          "stacks": {
            "BB": 99,
            "BTN": 100,
            "CO": 100,
            "MP (HJ)": 98,
            "MP (LJ)": 100,
            "SB": 99.5,
            "UTG": 100,
            "UTG+1": 100,
            "UTG+2": 100
          },
          "street": "Preflop"
        },
        {
          "actingSeat": "BTN",
          "board": [],
          "commitments": {
            "BB": 1,
            "BTN": 2,
            "CO": 0,
            "MP (HJ)": 2,
            "MP (LJ)": 0,
            "SB": 0.5,
            "UTG": 0,
            "UTG+1": 0,
            "UTG+2": 0
          },
          "currentTarget": 2,
          "folded": {
            "BB": false,
            "BTN": false,
            "CO": false,
            "MP (HJ)": false,
            "MP (LJ)": false,
            "SB": false,
            "UTG": false,
            "UTG+1": false,
            "UTG+2": false
          },
          "heroSeat": "MP (HJ)",
          "lastAction": "BTN calls",
          "lastActionAccounting": {
            "contributionDelta": 2,
            "currentCommitment": 0,
            "previousCurrentTarget": 2,
            "raiseIncrement": null,
            "targetCommitment": 2
          },
          "potProvenance": "reconstructed",
          "settledPot": 0,
          "stacks": {
            "BB": 99,
            "BTN": 98,
            "CO": 100,
            "MP (HJ)": 98,
            "MP (LJ)": 100,
            "SB": 99.5,
            "UTG": 100,
            "UTG+1": 100,
            "UTG+2": 100
          },
          "street": "Preflop"
        },
        {
          "actingSeat": null,
          "board": [
            "Qc",
            "8c",
            "Ac"
          ],
          "commitments": {
            "BB": 0,
            "BTN": 0,
            "CO": 0,
            "MP (HJ)": 0,
            "MP (LJ)": 0,
            "SB": 0,
            "UTG": 0,
            "UTG+1": 0,
            "UTG+2": 0
          },
          "currentTarget": 0,
          "folded": {
            "BB": false,
            "BTN": false,
            "CO": false,
            "MP (HJ)": false,
            "MP (LJ)": false,
            "SB": false,
            "UTG": false,
            "UTG+1": false,
            "UTG+2": false
          },
          "heroSeat": "MP (HJ)",
          "lastAction": "Flop Qc 8c Ac",
          "lastActionAccounting": null,
          "potProvenance": "reconstructed",
          "settledPot": 5.5,
          "stacks": {
            "BB": 99,
            "BTN": 98,
            "CO": 100,
            "MP (HJ)": 98,
            "MP (LJ)": 100,
            "SB": 99.5,
            "UTG": 100,
            "UTG+1": 100,
            "UTG+2": 100
          },
          "street": "Flop"
        },
        {
          "actingSeat": "MP (HJ)",
          "board": [
            "Qc",
            "8c",
            "Ac"
          ],
          "commitments": {
            "BB": 0,
            "BTN": 0,
            "CO": 0,
            "MP (HJ)": 2,
            "MP (LJ)": 0,
            "SB": 0,
            "UTG": 0,
            "UTG+1": 0,
            "UTG+2": 0
          },
          "currentTarget": 2,
          "folded": {
            "BB": false,
            "BTN": false,
            "CO": false,
            "MP (HJ)": false,
            "MP (LJ)": false,
            "SB": false,
            "UTG": false,
            "UTG+1": false,
            "UTG+2": false
          },
          "heroSeat": "MP (HJ)",
          "lastAction": "MP (HJ) (OOP) bets 2",
          "lastActionAccounting": {
            "contributionDelta": 2,
            "currentCommitment": 0,
            "previousCurrentTarget": 0,
            "raiseIncrement": null,
            "targetCommitment": 2
          },
          "potProvenance": "reconstructed",
          "settledPot": 5.5,
          "stacks": {
            "BB": 99,
            "BTN": 98,
            "CO": 100,
            "MP (HJ)": 96,
            "MP (LJ)": 100,
            "SB": 99.5,
            "UTG": 100,
            "UTG+1": 100,
            "UTG+2": 100
          },
          "street": "Flop"
        },
        {
          "actingSeat": "BTN",
          "board": [
            "Qc",
            "8c",
            "Ac"
          ],
          "commitments": {
            "BB": 0,
            "BTN": 8,
            "CO": 0,
            "MP (HJ)": 2,
            "MP (LJ)": 0,
            "SB": 0,
            "UTG": 0,
            "UTG+1": 0,
            "UTG+2": 0
          },
          "currentTarget": 8,
          "folded": {
            "BB": false,
            "BTN": false,
            "CO": false,
            "MP (HJ)": false,
            "MP (LJ)": false,
            "SB": false,
            "UTG": false,
            "UTG+1": false,
            "UTG+2": false
          },
          "heroSeat": "MP (HJ)",
          "lastAction": "BTN (IP) raises to 8",
          "lastActionAccounting": {
            "contributionDelta": 8,
            "currentCommitment": 0,
            "previousCurrentTarget": 2,
            "raiseIncrement": 6,
            "targetCommitment": 8
          },
          "potProvenance": "reconstructed",
          "settledPot": 5.5,
          "stacks": {
            "BB": 99,
            "BTN": 90,
            "CO": 100,
            "MP (HJ)": 96,
            "MP (LJ)": 100,
            "SB": 99.5,
            "UTG": 100,
            "UTG+1": 100,
            "UTG+2": 100
          },
          "street": "Flop"
        }
      ],
      "stack": {
        "provenance": "assumed-for-display",
        "startingValue": 100,
        "unit": "bb"
      },
      "street": "Flop",
      "taxonomy": {
        "interactionSuitability": [
          "action-choice"
        ],
        "version": "training-taxonomy/v1"
      },
      "teaching": {
        "explanation": "The preferred line is {POKER:RAISE} to 22. Hero has a set of Queens on a monotone flop; the raise builds value while charging hands that can continue with strong draws or made hands.",
        "headline": "Strong made hand facing a flop raise",
        "prompt": "{POKER:HERO} is in the {POKER:HJ} with Q♠Q♥ on A♣Q♣8♣. After betting and facing a raise from the {POKER:BTN}, choose the best action.",
        "tip": "{POKER:CALL} keeps weaker hands and bluffs in and is strategically understandable, but this example selects the aggressive value line. {POKER:FOLD} gives up too much with this hand."
      },
      "villainSeats": [
        "BTN"
      ]
    }
  ],
  "interaction": {
    "resultClassifications": [
      "correct",
      "reasonable-alternative",
      "incorrect"
    ],
    "type": "action-choice-v1"
  },
  "language": "en",
  "localization": {
    "direction": "ltr",
    "semanticTermIds": [
      "HERO",
      "HJ",
      "BTN",
      "FLOP",
      "RAISE",
      "CALL",
      "FOLD"
    ],
    "terminologyVersion": "poker-terminology/v1"
  },
  "localizedUi": {
    "correct": "Correct",
    "hand": "Hand",
    "incorrect": "Not quite",
    "nextHand": "Next hand",
    "of": "of",
    "previousHand": "Previous hand",
    "prompt": "Choose the best action.",
    "reasonableAlternative": "Reasonable alternative",
    "replay": "Replay",
    "submit": "Submit answer"
  },
  "runtimeVersion": "v1",
  "schemaVersion": "v1"
};
