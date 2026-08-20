import { CourseData, ModuleData } from '../types';

export const COURSES: Record<string, CourseData> = {
  beginner: {
    id: 'beginner',
    title: 'Beginner Poker Fundamentals',
    description: 'Master Texas Hold’em mechanics, official hand rankings, table positions, and foundational preflop strategies to build a winning edge.',
    totalModules: 18,
    level: 'Beginner',
    estimatedHours: 8,
    badge: '18 Modules',
    iconName: 'Spade',
    color: 'emerald',
    prerequisites: ['No prior poker knowledge required'],
    sequentialOnly: false,
  },
  advanced: {
    id: 'advanced',
    title: 'Advanced Poker Theory & GTO',
    description: 'Deep dive into Game Theory Optimal (GTO) play, 3-bet/4-bet range matrices, pot odds calculation, polarized betting, and river exploitation.',
    totalModules: 33,
    level: 'Advanced',
    estimatedHours: 24,
    badge: '33 Modules',
    iconName: 'Crown',
    color: 'indigo',
    prerequisites: ['Proficiency with fundamental rules and pot calculations'],
    sequentialOnly: false,
  },
};

// Seeded rich modules + full catalog structure (18 beginner + 33 advanced = 51 modules)
export const INITIAL_MODULES: ModuleData[] = [
  // ==========================================
  // BEGINNER COURSE (18 Modules)
  // ==========================================
  {
    id: 'beginner-01',
    courseId: 'beginner',
    moduleNumber: 1,
    slug: 'poker-fundamentals-rules',
    title: 'Texas Hold’em Fundamentals & Card Hierarchy',
    description: 'Learn the core flow of Texas Hold’em: hole cards, community cards, betting rounds, and the absolute poker hand ranking system.',
    estimatedMinutes: 15,
    published: true,
    order: 1,
    tags: ['Rules', 'Hand Rankings', 'Basics'],
    blocks: [
      {
        id: 'b1-h1',
        type: 'heading',
        level: 1,
        title: 'The Foundation of Texas Hold’em',
        subtitle: 'Understanding the mechanics and hierarchy of 5-card poker hands',
        order: 1,
      },
      {
        id: 'b1-t1',
        type: 'text',
        content: `In No-Limit Texas Hold’em, every player receives **two private hole cards** dealt face down. Over four betting rounds (**Preflop, Flop, Turn, and River**), five community cards are dealt face up on the board.

Your objective is simple yet nuanced: construct the highest-ranking **5-card poker hand** using any combination of your two hole cards and the five community cards, or force all opponents to fold before the showdown.`,
        order: 2,
      },
      {
        id: 'b1-kc1',
        type: 'key-concept',
        concept: 'The 5-Card Best Hand Rule',
        takeaway: 'You only ever play the best 5 cards. You can use 2 hole cards + 3 board cards, 1 hole card + 4 board cards, or all 5 board cards ("playing the board"). Extra 6th or 7th cards never break ties.',
        order: 3,
      },
      {
        id: 'b1-info1',
        type: 'infographic',
        infographicType: 'hand_ranks',
        title: 'Official Poker Hand Rankings Hierarchy (Highest to Lowest)',
        caption: 'From the unbeatable Royal Flush down to High Card. Memorize this sequence.',
        order: 4,
      },
      {
        id: 'b1-tip1',
        type: 'poker-tip',
        title: 'Suits Have Equal Value',
        tip: 'In Texas Hold’em, Spades (♠), Hearts (♥), Diamonds (♦), and Clubs (♣) are completely equal in value. A Spade Flush and a Heart Flush of the same denominations result in a chopped (split) pot.',
        order: 5,
      },
      {
        id: 'b1-ex1',
        type: 'interactive-example',
        exampleId: 'ex-hand-ranks-01',
        htmlPath: '/interactive/beginner/module-01/hand-rankings/index.html',
        title: 'Interactive Hand Evaluation Exercise',
        description: 'Test your ability to spot the winning 5-card showdown in real time under game situations.',
        question: 'Which hand wins at showdown between Player A and Player B?',
        height: 480,
        order: 6,
      },
      {
        id: 'b1-warn1',
        type: 'warning',
        title: 'Common Beginner Mistake: The "Three Pair" Illusion',
        message: 'A player holding two pair on a board that pairs again does not have three pair! The best 5 cards will simply select the two highest pairs plus the highest kicker available.',
        order: 7,
      },
      {
        id: 'b1-sum1',
        type: 'summary',
        title: 'Module 1 Key Takeaways',
        bullets: [
          'Every hand consists of the best 5 cards out of the 7 available.',
          'Straights and Flushes beat 3-of-a-Kind, but Full Houses beat Flushes.',
          'All suits hold identical showdown strength in Hold’em.',
          'Kickers decide ties when two players make the same one-pair, two-pair, or trips.',
        ],
        order: 8,
      },
    ],
  },
  {
    id: 'beginner-02',
    courseId: 'beginner',
    moduleNumber: 2,
    slug: 'betting-rounds-table-actions',
    title: 'The Four Betting Rounds & Action Flow',
    description: 'Master the four sequential streets: Preflop, Flop, Turn, and River. Understand Check, Bet, Call, Raise, and Fold dynamics.',
    estimatedMinutes: 18,
    published: true,
    order: 2,
    tags: ['Flop', 'Turn', 'River', 'Action Flow'],
    blocks: [
      {
        id: 'b2-h1',
        type: 'heading',
        level: 1,
        title: 'Anatomy of a Hand: Preflop to River',
        subtitle: 'How chips move across the four betting streets',
        order: 1,
      },
      {
        id: 'b2-t1',
        type: 'text',
        content: `A poker hand unfolds across distinct phases:
1. **Preflop**: Forced blinds (Small Blind and Big Blind) are posted, hole cards are dealt, and betting begins with the player to the left of the Big Blind (Under the Gun).
2. **The Flop**: The dealer burns a card and reveals the first 3 community cards simultaneously.
3. **The Turn**: The 4th community card is dealt. Bets on this street frequently increase in leverage.
4. **The River**: The 5th and final community card is revealed. No more cards will come, and final showdown bets are wagered.`,
        order: 2,
      },
      {
        id: 'b2-img1',
        type: 'image',
        src: 'https://images.unsplash.com/photo-1511193311914-0346f16efe90?auto=format&fit=crop&w=1200&q=80',
        alt: 'Poker felt table with community cards and chips',
        caption: 'The dealer reveals the flop after the preflop round of betting concludes.',
        order: 3,
      },
      {
        id: 'b2-kc1',
        type: 'key-concept',
        concept: 'The Legal Actions on Any Street',
        takeaway: 'Check (pass action without wagering if no bet exists), Bet (place first wager on a street), Call (match existing bet), Raise (increase previous bet), or Fold (surrender cards and forfeit pot).',
        order: 4,
      },
      {
        id: 'b2-tip1',
        type: 'poker-tip',
        title: 'The Aggressor’s Advantage',
        tip: 'Checking and calling are passive actions that allow you to win only when your cards are best at showdown. Betting and raising allow you to win in two ways: by having the best hand, or by forcing your opponent to fold.',
        order: 5,
      },
      {
        id: 'b2-sum1',
        type: 'summary',
        title: 'Module 2 Summary',
        bullets: [
          'Preflop action starts Under The Gun (UTG); postflop action starts with Small Blind.',
          'Action closes on each street only when all active players have contributed equal bets or folded.',
          'Aggressive actions (Bet/Raise) apply pressure and create multiple paths to winning.',
        ],
        order: 6,
      },
    ],
  },
  {
    id: 'beginner-03',
    courseId: 'beginner',
    moduleNumber: 3,
    slug: 'table-positions-power-of-the-button',
    title: 'Table Positions & The Power of the Button',
    description: 'Learn why position is the single biggest predictor of long-term poker profitability and how to exploit playing in position.',
    estimatedMinutes: 20,
    published: true,
    order: 3,
    tags: ['Position', 'Button', 'Preflop Strategy'],
    blocks: [
      {
        id: 'b3-h1',
        type: 'heading',
        level: 1,
        title: 'Position: The Greatest Weapon in Poker',
        subtitle: 'Why acting last confers unmatched strategic advantage on every postflop street',
        order: 1,
      },
      {
        id: 'b3-t1',
        type: 'text',
        content: `In a 9-handed or 6-handed game, seats rotate clockwise around the **Dealer Button (BTN)**. 

Positions are categorized into four major zones:
* **Early Position (EP / UTG)**: Acts first preflop and early postflop. Must play tight, premium ranges.
* **Middle Position (MP / HJ)**: Moderate flexibility, slightly wider opening range.
* **Late Position (Cutoff & Button)**: The sweet spot. You act last on all postflop streets, collecting complete information on opponents’ moves before committing chips.
* **Blinds (SB & BB)**: Post money before cards are dealt, but must act first on all postflop betting rounds.`,
        order: 2,
      },
      {
        id: 'b3-info1',
        type: 'infographic',
        infographicType: 'positions_table',
        title: 'Full Ring & 6-Max Table Seat Map',
        caption: 'Notice how the Button (BTN) and Cutoff (CO) have the positional high ground.',
        order: 3,
      },
      {
        id: 'b3-kc1',
        type: 'key-concept',
        concept: 'Information Asymmetry in Poker',
        takeaway: 'Acting after your opponent means you see whether they checked (weakness), bet small (caution/probing), or bet large (polarization) before you spend a single chip.',
        order: 4,
      },
      {
        id: 'b3-ex1',
        type: 'interactive-example',
        exampleId: 'ex-btn-decision-01',
        htmlPath: '/interactive/beginner/module-03/position-decision/index.html',
        title: 'Button Decision Simulator: A♠ K♠ vs UTG Open',
        description: 'You are dealt Ace-King Suited on the Button. UTG has opened 2.5x. How should position dictate your action?',
        scenarioCards: ['As', 'Ks'],
        tablePosition: 'BTN',
        height: 520,
        explanation: '3-Betting with A♠ K♠ on the Button isolates the raiser, exerts maximum pressure, and allows you to play a big pot in position with great equity blockers.',
        order: 5,
      },
      {
        id: 'b3-tip1',
        type: 'poker-tip',
        title: 'Play Wider on the Button, Tighter UTG',
        tip: 'Professional players open 40-50% of starting hands from the Button, but only 12-15% from Under The Gun. Never treat all positions the same.',
        order: 6,
      },
      {
        id: 'b3-sum1',
        type: 'summary',
        title: 'Module 3 Takeaways',
        bullets: [
          'Position translates directly to winrate in BB/100 hands.',
          'The Button is the most profitable seat at any poker table.',
          'Tighten your opening requirements significantly in Early Position.',
        ],
        order: 7,
      },
    ],
  },
  // Beginner Modules 4 through 18 catalog
  ...generateCatalogModules('beginner', 4, 18, [
    { num: 4, title: 'Starting Hand Selection & Preflop Charts', desc: 'Understanding premium pairs, broadway cards, suited connectors, and unplayable trash.', time: 20 },
    { num: 5, title: 'Pot Odds & Drawing Equity', desc: 'The mathematical foundation of calling draws: calculating outs, the Rule of 2 and 4.', time: 22 },
    { num: 6, title: 'Implied Odds & Reverse Implied Odds', desc: 'How future betting changes your call decisions when chasing speculative monster hands.', time: 18 },
    { num: 7, title: 'Bet Sizing Fundamentals', desc: 'Why sizing matters: value betting, protection sizing, and pot geometry.', time: 15 },
    { num: 8, title: 'Playing the Flop: Dry vs. Wet Textures', desc: 'Board texture analysis: rainbow paired boards vs connected monotone boards.', time: 25 },
    { num: 9, title: 'Continuation Betting (C-Betting) Strategy', desc: 'When to keep the initiative as the preflop raiser and when to check back.', time: 20 },
    { num: 10, title: 'Playing Draws: Semi-Bluffing', desc: 'Turning flush and straight draws into aggressive weaponized semi-bluffs.', time: 18 },
    { num: 11, title: 'The Turn Card: Barrel or Slow Down', desc: 'Navigating fourth street: card safety, turn equity changes, and second barrelling.', time: 20 },
    { num: 12, title: 'River Decision Making: Value vs. Bluff', desc: 'The polarized nature of final street bets and calculating minimum defense frequency.', time: 24 },
    { num: 13, title: 'Basic Player Profiling & HUD Archetypes', desc: 'Categorizing opponents: Tight-Passive (Rocks), Loose-Passive (Calling Stations), LAGs, and TAGs.', time: 16 },
    { num: 14, title: 'Bankroll Management for Beginners', desc: 'The 20-30 buy-in rule for cash games and 100 buy-in rule for tournaments to survive variance.', time: 15 },
    { num: 15, title: 'Tournament Basics: ICM & Blind Pressure', desc: 'How escalating blinds, antes, and payout structures change cash game strategy.', time: 22 },
    { num: 16, title: 'Common Preflop Pitfalls to Avoid', desc: 'Open-limping, cold-calling 3-bets out of position, and playing weak offsuit aces.', time: 18 },
    { num: 17, title: 'Live vs. Online Poker Nuances', desc: 'Tells, etiquette, chip handling, multi-tabling, and software tools overview.', time: 15 },
    { num: 18, title: 'Beginner Capstone: Putting It All Together', desc: 'Full hand walkthrough review applying position, sizing, equity, and player reading.', time: 30 },
  ]),

  // ==========================================
  // ADVANCED COURSE (33 Modules)
  // ==========================================
  {
    id: 'advanced-01',
    courseId: 'advanced',
    moduleNumber: 1,
    slug: 'gto-foundations-nash-equilibrium',
    title: 'Game Theory Optimal (GTO) & Range Construction',
    description: 'Explore the theoretical foundations of unexploitable play, indifference principles, and whole-range equity distributions.',
    estimatedMinutes: 28,
    published: true,
    order: 1,
    tags: ['GTO', 'Game Theory', 'Ranges'],
    blocks: [
      {
        id: 'a1-h1',
        type: 'heading',
        level: 1,
        title: 'Modern Poker Theory: The GTO Framework',
        subtitle: 'Moving beyond single-hand thinking to holistic range vs. range equilibrium',
        order: 1,
      },
      {
        id: 'a1-t1',
        type: 'text',
        content: `Traditional poker thinking evaluates: *"What hand do I have, and what hand does my opponent have?"*

Advanced poker theory evaluates: **"What is my entire range in this spot, what is my opponent's range, and how does this board interact with both ranges?"**

At its core, **Game Theory Optimal (GTO)** is a balanced strategy where your actions make your opponent indifferent to their decisions, ensuring you cannot be exploited even against world-class opposition.`,
        order: 2,
      },
      {
        id: 'a1-kc1',
        type: 'key-concept',
        concept: 'Range Advantage vs. Nut Advantage',
        takeaway: '**Range Advantage** means your overall range has higher average equity across all combos. **Nut Advantage** means your range contains significantly more top-tier monster combos (sets, two pair, flushes) than your opponent.',
        order: 3,
      },
      {
        id: 'a1-info1',
        type: 'infographic',
        infographicType: 'range_chart',
        title: 'Standard GTO 100BB 6-Max 3-Bet Range Grid',
        caption: 'A balanced matrix combining linear value (AA-JJ, AK) with polar suited wheel blockers (A5s-A2s, K9s).',
        order: 4,
      },
      {
        id: 'a1-ex1',
        type: 'interactive-example',
        exampleId: 'ex-3bet-defense-01',
        htmlPath: '/interactive/advanced/module-01/three-bet-defense/index.html',
        title: 'Interactive 3-Bet Defense Matrix Trainer',
        description: 'Test your GTO response frequencies (4-Bet, Call, Fold) against a Button 3-bet when opening from Cutoff.',
        height: 520,
        order: 5,
      },
      {
        id: 'a1-tip1',
        type: 'poker-tip',
        title: 'Exploitative Deviations',
        tip: 'GTO is your baseline anchor. Against weak or imbalanced players, you deliberately deviate from equilibrium to maximize EV (Expected Value).',
        order: 6,
      },
      {
        id: 'a1-sum1',
        type: 'summary',
        title: 'Module 1 Key Concepts',
        bullets: [
          'Poker is played range against range, not hand against hand.',
          'Equilibrium strategies create defensive indifference for opponents.',
          'Identify whether you possess the overall range advantage or the nut advantage to choose bet sizes.',
        ],
        order: 7,
      },
    ],
  },
  {
    id: 'advanced-02',
    courseId: 'advanced',
    moduleNumber: 2,
    slug: 'advanced-pot-odds-equity-realization',
    title: 'Equity Realization (EQR) & Minimum Defense Frequency',
    description: 'Discover why raw equity is deceptive without factoring in positional leverage, playability, and Minimum Defense Frequency (MDF).',
    estimatedMinutes: 25,
    published: true,
    order: 2,
    tags: ['MDF', 'EQR', 'Math'],
    blocks: [
      {
        id: 'a2-h1',
        type: 'heading',
        level: 1,
        title: 'Equity Realization (EQR)',
        subtitle: 'Why some 40% equity hands are wildly profitable while others hemorrhage chips',
        order: 1,
      },
      {
        id: 'a2-t1',
        type: 'text',
        content: `**Raw Equity** is simply your statistical win percentage if all remaining cards are run out without further betting.

However, poker has further betting! **Equity Realization (EQR)** measures how much of your raw equity you actually capture in real-game situations:
$$\\text{Realized EV} = \\text{Pot} \\times \\text{Raw Equity} \\times \\text{EQR}$$

Hands that realize over 100% EQR: Suited connectors in position, pocket pairs, suited aces.
Hands that realize under 70% EQR: Offsuit disconnected cards out of position, dominated broadways.`,
        order: 2,
      },
      {
        id: 'a2-kc1',
        type: 'key-concept',
        concept: 'Minimum Defense Frequency (MDF)',
        takeaway: 'MDF represents the percentage of your range you must continue with (call or raise) to prevent your opponent from showing an automatic profit with zero-equity bluffs: $\\text{MDF} = \\frac{\\text{Pot Size}}{\\text{Pot Size} + \\text{Bet Size}}$.',
        order: 3,
      },
      {
        id: 'a2-info1',
        type: 'infographic',
        infographicType: 'pot_odds_matrix',
        title: 'MDF & Required Break-Even Bluff Percentage Table',
        caption: 'Notice how larger bet sizings demand a lower MDF percentage from the defender.',
        order: 4,
      },
      {
        id: 'a2-tip1',
        type: 'poker-tip',
        title: 'Do Not Over-Defend Out of Position',
        tip: 'In multi-street games, defender EQR drops drastically OOP. Solvers often fold slightly below pure mathematical MDF on earlier streets because future bluffing pressure reduces realized equity.',
        order: 5,
      },
      {
        id: 'a2-sum1',
        type: 'summary',
        title: 'Module 2 Summary',
        bullets: [
          'Position and playability dictate how close you come to realizing 100%+ of your hand equity.',
          'MDF provides the mathematical ceiling for defending against sizing threats.',
          'Use blockers to filter out marginal bluff-catchers near the MDF threshold.',
        ],
        order: 6,
      },
    ],
  },
  // Advanced Modules 3 through 33 catalog
  ...generateCatalogModules('advanced', 3, 33, [
    { num: 3, title: 'Multiway Pot Dynamics & Sizing Reductions', desc: 'How additional players in a pot alter equity distributions and reduce bluffing frequencies.', time: 22 },
    { num: 4, title: 'Polarized vs. Condensed Sizing Strategies', desc: 'Overbets and big bets with nut-or-nothing ranges vs small geometric block bets with merged ranges.', time: 26 },
    { num: 5, title: 'Blocker & Removal Effects in River Decisions', desc: 'Using card removal to determine optimal bluffing combos and unblocking folding ranges.', time: 24 },
    { num: 6, title: 'Deep Stack Play (150BB - 300BB Dynamics)', desc: 'How deep stacks magnify positional advantage, suited potential, and implied odds.', time: 28 },
    { num: 7, title: 'Turn Probe Betting & Delayed C-Bets', desc: 'Attacking capped ranges when the preflop aggressor checks back the flop.', time: 20 },
    { num: 8, title: 'Blind vs. Blind Battles: SB Complete vs. SB Raise', desc: 'Mastering the most frequent and complex positional confrontation in modern poker.', time: 25 },
    { num: 9, title: 'Monotone & Paired Board Strategy', desc: 'Handling high-variance texture boards where equities are closely bunched.', time: 22 },
    { num: 10, title: '4-Bet Pots & 5-Bet Shove Ranges', desc: 'Navigating high-leverage preflop wars: sizing, ranges, and postflop stack-to-pot ratios (SPR).', time: 24 },
    { num: 11, title: 'Exploitative Play: Nodeline Locking & Leak Extraction', desc: 'Adjusting solver baselines to punish over-folders, station players, and unbalanced check-raises.', time: 30 },
    { num: 12, title: 'ICM in Final Table & Satellite Scenarios', desc: 'Independent Chip Model mathematics: risk premium, pay jumps, and bubble aggression.', time: 28 },
    { num: 13, title: 'Check-Raising Flops as Preflop Caller', desc: 'Constructing balanced check-raise ranges with two pair/sets and backdoor high equity semi-bluffs.', time: 22 },
    { num: 14, title: 'Overbetting the Turn and River', desc: 'When and how to use 125% - 200% pot sizing to maximize EV against capped ranges.', time: 26 },
    { num: 15, title: 'Donk Betting: When and Why Solvers Lead', desc: 'The mathematical conditions where out-of-position callers lead into the aggressor.', time: 20 },
    { num: 16, title: 'Range Asymmetry on Ace-High and Broadway Runouts', desc: 'Understanding why Ace-high boards heavily favor the preflop raiser in modern solver models.', time: 24 },
    { num: 17, title: 'Squeeze Play Architecture in Live and Online Games', desc: 'Targeting loose opens and callers with maximum leverage from late position and blinds.', time: 20 },
    { num: 18, title: 'River Bluff Catching: Blockers vs. Value Combos', desc: 'Mathematical criteria for calling down three barrels on complex river runouts.', time: 25 },
    { num: 19, title: 'Pot Geometry: Planning Three-Street Bets', desc: 'Geometric growth of the pot to set up seamless river all-ins at exact SPR levels.', time: 22 },
    { num: 20, title: 'Short Stack Strategy (10BB - 25BB Push/Fold)', desc: 'Nash equilibrium push/fold charts, reshoving over open-raises, and min-raising short.', time: 20 },
    { num: 21, title: 'Advanced HUD Interpretation & Stat Convergence', desc: 'VPIP, PFR, 3-Bet, Fold to 3-Bet, WTSD, W$SD, and sample size reliability thresholds.', time: 18 },
    { num: 22, title: 'Isolating Limpers & Dead Money Capture', desc: 'Sizing up against passive fish to play heads-up pots in position with high SPR.', time: 18 },
    { num: 23, title: 'Triple Barrelling: Constructing 3-Street Bluff Lines', desc: 'Choosing turn and river cards that barrel effectively while maintaining proper value-to-bluff ratios.', time: 26 },
    { num: 24, title: 'Cap Strategy in Straddled & Bomb Pot Games', desc: 'Navigating unique live poker formats with altered preflop math and massive multiway variance.', time: 22 },
    { num: 25, title: 'Mental Game of Poker: Tilt Control & Performance', desc: 'Root causes of tilt (injustice, revenge, desperation) and cognitive frameworks to maintain A-game.', time: 25 },
    { num: 26, title: 'Hand History Review Methodology & Solver Study', desc: 'How to efficiently study with PioSolver, GTO Wizard, and Flopzilla without getting lost in data.', time: 30 },
    { num: 27, title: 'Live Tells & Behavioral Pattern Recognition', desc: 'Physical baseline deviations, breathing patterns, timing tells, and verbal baiting.', time: 20 },
    { num: 28, title: 'Advanced ICM: Bounty & PKO Tournament Strategy', desc: 'Adjusting calling ranges and pot odds calculations for Progressive Knockout bounties.', time: 25 },
    { num: 29, title: 'Heads-Up Poker: The Purest Form of the Game', desc: 'High-frequency button opens, wide BB defense, and unrestricted postflop aggression.', time: 28 },
    { num: 30, title: 'Mixed Strategies: Randomization & Frequency Execution', desc: 'Using second hands or RNG (Random Number Generator) to execute mixed 60/40 solver strategies.', time: 20 },
    { num: 31, title: 'Game Selection & Winrate Optimization', desc: 'Finding soft tables, seat selection relative to recreational players, and rake impact analysis.', time: 18 },
    { num: 32, title: 'High Stakes Case Studies & Hand Breakdowns', desc: 'Dissecting world-class hands played by top tournament and high-stakes cash crushers.', time: 32 },
    { num: 33, title: 'Mastery Capstone: The Complete Poker Blueprint', desc: 'Synthesizing GTO mechanics, exploitative adjustments, bankroll strategy, and mental endurance.', time: 35 },
  ]),
];

// Helper to generate catalog module placeholders for remaining modules
function generateCatalogModules(
  courseId: 'beginner' | 'advanced',
  startNum: number,
  endNum: number,
  metaList: Array<{ num: number; title: string; desc: string; time: number }>
): ModuleData[] {
  return metaList.map((item) => ({
    id: `${courseId}-${String(item.num).padStart(2, '0')}`,
    courseId,
    moduleNumber: item.num,
    slug: item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    title: item.title,
    description: item.desc,
    estimatedMinutes: item.time,
    published: true,
    order: item.num,
    tags: [courseId === 'beginner' ? 'Fundamentals' : 'Advanced GTO', 'Strategy'],
    blocks: [
      {
        id: `${courseId}-${item.num}-h1`,
        type: 'heading',
        level: 1,
        title: item.title,
        subtitle: `Module ${item.num} of the ${courseId === 'beginner' ? 'Beginner' : 'Advanced'} Curriculum`,
        order: 1,
      },
      {
        id: `${courseId}-${item.num}-t1`,
        type: 'text',
        content: `### Overview
${item.desc}

In this module, we examine key strategic concepts, mathematical formulas, and practical hand examples designed to give you an undeniable edge in modern games.`,
        order: 2,
      },
      {
        id: `${courseId}-${item.num}-kc1`,
        type: 'key-concept',
        concept: `Core Principle of ${item.title}`,
        takeaway: 'Consistent disciplined execution of high-EV decisions produces compounding edge over large hand samples regardless of short-term variance.',
        order: 3,
      },
      {
        id: `${courseId}-${item.num}-tip1`,
        type: 'poker-tip',
        title: 'Pro Strategy Tip',
        tip: 'Always analyze the board texture and opponents’ preflop tendencies before committing large portions of your stack.',
        order: 4,
      },
      {
        id: `${courseId}-${item.num}-sum1`,
        type: 'summary',
        title: 'Module Summary',
        bullets: [
          'Review the mathematical foundation and position criteria.',
          'Execute balanced ranges with careful attention to sizing.',
          'Mark hands in this spot for post-session database review.',
        ],
        order: 5,
      },
    ],
  }));
}
