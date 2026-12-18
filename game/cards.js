// Lanterns of the Ninth Tide — card library, duel campaign and keeper lines.
// Every card carries a suit, a lantern cost and one readable effect, so a
// screenshot alone tells a judge exactly how a turn works.

const SUITS = {
  ember: { glyph: "✦", name: "Ember", color: "#ff9a3c" },
  wave:  { glyph: "≈", name: "Wave",  color: "#39c2d7" },
  root:  { glyph: "❧", name: "Root",  color: "#7ed957" },
  star:  { glyph: "☾", name: "Star",  color: "#c792ff" },
};

// kind: strike (damage), guard (block), mend (heal), venom (poison ticks),
// draw (cards), surge (extra lanterns this turn), echo (damage + draw).
const CARD_LIBRARY = {
  cinder_jab:   { name: "Cinder Jab",    suit: "ember", cost: 1, kind: "strike", value: 6,  text: "Deal 6 damage." },
  lantern_arc:  { name: "Lantern Arc",   suit: "ember", cost: 2, kind: "strike", value: 11, text: "Deal 11 damage." },
  ninth_flare:  { name: "Ninth Flare",   suit: "ember", cost: 3, kind: "strike", value: 17, text: "Deal 17 damage. The tide notices." },
  tide_wall:    { name: "Tide Wall",     suit: "wave",  cost: 1, kind: "guard",  value: 8,  text: "Gain 8 Guard." },
  harbour_veil: { name: "Harbour Veil",  suit: "wave",  cost: 2, kind: "guard",  value: 14, text: "Gain 14 Guard." },
  undertow:     { name: "Undertow",      suit: "wave",  cost: 1, kind: "venom",  value: 3,  text: "Apply 3 Venom. Ticks each turn." },
  kelp_poultice:{ name: "Kelp Poultice", suit: "root",  cost: 1, kind: "mend",   value: 7,  text: "Restore 7 life." },
  grove_heart:  { name: "Grove Heart",   suit: "root",  cost: 2, kind: "mend",   value: 13, text: "Restore 13 life." },
  thorn_seed:   { name: "Thorn Seed",    suit: "root",  cost: 1, kind: "echo",   value: 4,  text: "Deal 4 damage. Draw 1 card." },
  star_chart:   { name: "Star Chart",    suit: "star",  cost: 1, kind: "draw",   value: 2,  text: "Draw 2 cards." },
  moon_oil:     { name: "Moon Oil",      suit: "star",  cost: 0, kind: "surge",  value: 1,  text: "Gain 1 lantern this turn." },
  comet_ledger: { name: "Comet Ledger",  suit: "star",  cost: 2, kind: "echo",   value: 8,  text: "Deal 8 damage. Draw 1 card." },
};

// The keeper's deck: eighteen cards, four suits, no dead draws.
const PLAYER_DECK = [
  "cinder_jab", "cinder_jab", "cinder_jab", "lantern_arc", "lantern_arc", "ninth_flare",
  "tide_wall", "tide_wall", "harbour_veil", "undertow", "undertow",
  "kelp_poultice", "kelp_poultice", "grove_heart", "thorn_seed", "thorn_seed",
  "star_chart", "moon_oil",
];

// Opponent cards share the same readable language; intent shows the next one.
const FOE_CARDS = {
  gull_snap:    { name: "Gull Snap",    suit: "wave",  cost: 1, kind: "strike", value: 5,  text: "Deal 5 damage." },
  brine_lash:   { name: "Brine Lash",   suit: "wave",  cost: 2, kind: "strike", value: 9,  text: "Deal 9 damage." },
  shell_guard:  { name: "Shell Guard",  suit: "root",  cost: 1, kind: "guard",  value: 9,  text: "Gain 9 Guard." },
  reef_mend:    { name: "Reef Mend",    suit: "root",  cost: 2, kind: "mend",   value: 8,  text: "Restore 8 life." },
  ink_venom:    { name: "Ink Venom",    suit: "star",  cost: 1, kind: "venom",  value: 2,  text: "Apply 2 Venom." },
  ash_hammer:   { name: "Ash Hammer",   suit: "ember", cost: 3, kind: "strike", value: 15, text: "Deal 15 damage." },
  ember_ward:   { name: "Ember Ward",   suit: "ember", cost: 1, kind: "guard",  value: 7,  text: "Gain 7 Guard." },
  dusk_drain:   { name: "Dusk Drain",   suit: "star",  cost: 2, kind: "echo",   value: 7,  text: "Deal 7 damage. Draw 1 card." },
};

// Five numbered duels up the lighthouse stairs. Each has a goal checklist
// that pays embers, so winning well is worth more than winning barely.
const DUELS = [
  {
    foe: "Pell the Gull-Keeper", title: "Duel 1 · The Gull Steps", hp: 34, lanterns: 2,
    deck: ["gull_snap", "gull_snap", "shell_guard", "gull_snap", "ink_venom", "shell_guard", "brine_lash", "gull_snap"],
    goals: [
      { id: "win", text: "Win the duel", embers: 20 },
      { id: "healthy", text: "Finish with 30+ life", embers: 10, need: 30 },
      { id: "swift", text: "Win by round 6", embers: 10, need: 6 },
    ],
    intro: "Pell counts gulls the way other men count debts. Beat him before the tide bell.",
  },
  {
    foe: "Mother Brine", title: "Duel 2 · The Salt Chapel", hp: 46, lanterns: 2,
    deck: ["brine_lash", "shell_guard", "ink_venom", "gull_snap", "reef_mend", "brine_lash", "shell_guard", "ink_venom", "gull_snap"],
    goals: [
      { id: "win", text: "Win the duel", embers: 25 },
      { id: "healthy", text: "Finish with 28+ life", embers: 12, need: 28 },
      { id: "venom", text: "Let Venom deal 9+ damage", embers: 12, need: 9 },
    ],
    intro: "Mother Brine baptises sailors in seawater and old grudges. Her venom is patient.",
  },
  {
    foe: "The Ash Cartographer", title: "Duel 3 · Maps of Burnt Coast", hp: 58, lanterns: 3,
    deck: ["ash_hammer", "ember_ward", "dusk_drain", "brine_lash", "ember_ward", "ink_venom", "ash_hammer", "shell_guard", "dusk_drain", "brine_lash"],
    goals: [
      { id: "win", text: "Win the duel", embers: 30 },
      { id: "healthy", text: "Finish with 26+ life", embers: 14, need: 26 },
      { id: "swift", text: "Win by round 8", embers: 14, need: 8 },
    ],
    intro: "He draws coastlines that only exist while they burn. Guard the big hammer turns.",
  },
  {
    foe: "Sister Undertow", title: "Duel 4 · The Drowned Choir", hp: 70, lanterns: 3,
    deck: ["dusk_drain", "ink_venom", "reef_mend", "brine_lash", "shell_guard", "dusk_drain", "ink_venom", "ash_hammer", "reef_mend", "brine_lash", "shell_guard"],
    goals: [
      { id: "win", text: "Win the duel", embers: 40 },
      { id: "healthy", text: "Finish with 24+ life", embers: 16, need: 24 },
      { id: "venom", text: "Let Venom deal 12+ damage", embers: 16, need: 12 },
    ],
    intro: "The choir sings under the harbour. Every verse is a card you did not guard.",
  },
  {
    foe: "The Ninth Tide Itself", title: "Duel 5 · The Lamp Room", hp: 88, lanterns: 3,
    deck: ["ash_hammer", "dusk_drain", "ember_ward", "ink_venom", "brine_lash", "reef_mend", "ash_hammer", "dusk_drain", "shell_guard", "ink_venom", "brine_lash", "ember_ward"],
    goals: [
      { id: "win", text: "Light the ninth lamp", embers: 60 },
      { id: "healthy", text: "Finish with 20+ life", embers: 25, need: 20 },
      { id: "swift", text: "Win by round 10", embers: 25, need: 10 },
    ],
    intro: "Eight tides took eight keepers. You are the ninth hand on the lamp. Play like it.",
  },
];

// Two-option trades between duels: every price is printed before you choose.
const TRADES = [
  [
    { id: "heal", name: "Kelp & Honey Tea", cost: 25, text: "Restore 14 life before the next duel." },
    { id: "lantern", name: "Brass Wick Trimmer", cost: 45, text: "+1 lantern every turn, for the rest of the climb." },
  ],
  [
    { id: "heal", name: "Chapel Cot & Soup", cost: 30, text: "Restore 18 life before the next duel." },
    { id: "heart", name: "Grove Heart Charm", cost: 50, text: "+10 maximum life and restore 10 now." },
  ],
  [
    { id: "heal", name: "Cartographer's Brandy", cost: 30, text: "Restore 18 life. It tastes of burnt maps." },
    { id: "lantern", name: "Moon-Oil Reservoir", cost: 55, text: "+1 lantern every turn, for the rest of the climb." },
  ],
  [
    { id: "heal", name: "Choir Silence", cost: 35, text: "Restore 22 life before the final duel." },
    { id: "heart", name: "Ninth-Tide Pearl", cost: 55, text: "+12 maximum life and restore 12 now." },
  ],
];

const KEEPER_LINES = {
  start: [
    "Keeper: Lanterns lit. Their hand is face-up — read the intent, then spend.",
    "Keeper: Guard fades at your next turn. Spend it the round it matters.",
  ],
  hurt: [
    "Keeper: That one rang the bell in my ribs. Guard earlier next round.",
    "Keeper: The tide keeps receipts. So do I.",
  ],
  bigHit: [
    "Keeper: Seventeen! Somewhere a gull just filed a complaint.",
    "Keeper: That is how a lamp answers the dark.",
  ],
  lowHp: [
    "Keeper: Life is thin as wick smoke. Mend, or finish it now.",
  ],
  win: [
    "Keeper: Duel won. The stairs remember your name a little longer.",
  ],
  lose: [
    "Keeper: The lamp gutters… but a keeper relights. Again, from this duel.",
  ],
};
