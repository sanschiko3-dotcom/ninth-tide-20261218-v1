// Lanterns of the Ninth Tide — duel engine, campaign flow and rendering.
// A complete card game: five numbered duels, a face-up opponent hand with a
// glowing intent card, lantern energy, guard, venom, goal checklists that
// pay embers, and a two-option trade (prices printed) between duels.

"use strict";

// ---------- deterministic RNG (screenshot states are reproducible) ----------
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const params = new URLSearchParams(location.search);
let rng = mulberry32(parseInt(params.get("seed") || "20261218", 10));
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const pick = (arr) => arr[Math.floor(rng() * arr.length)];

// ---------- state ----------
const S = {
  screen: "title",        // title | table | trade | end
  duelIndex: 0,
  player: null, foe: null,
  hand: [], foeHand: [], deck: [], discard: [], foeDeck: [], foeDiscard: [],
  lanterns: 3, lanternsMax: 3, round: 1, tide: 0,
  embers: 0, score: 0, selected: 0, busy: false, paused: false,
  venomDealt: 0, cardsPlayed: 0, duelsWon: 0,
  log: [], lastGoals: [], campaignWon: false,
};

function newCombatant(name, hp) {
  return { name, hp, maxHp: hp, guard: 0, venom: 0 };
}

function startCampaign() {
  S.duelIndex = 0; S.embers = 0; S.score = 0; S.duelsWon = 0;
  S.lanternsMax = 3; S.campaignWon = false;
  S.player = newCombatant("You — the Ninth Keeper", 44);
  startDuel(0);
}

function startDuel(index) {
  const duel = DUELS[index];
  S.duelIndex = index;
  S.foe = newCombatant(duel.foe, duel.hp);
  S.deck = shuffle(PLAYER_DECK); S.discard = []; S.hand = [];
  S.foeDeck = shuffle(duel.deck); S.foeDiscard = []; S.foeHand = [];
  S.round = 1; S.tide = 0; S.venomDealt = 0; S.cardsPlayed = 0;
  S.player.guard = 0; S.player.venom = 0;
  S.log = [];
  drawCards(5); drawFoeCards(4);
  S.lanterns = S.lanternsMax; S.selected = 0; S.busy = false;
  logLine(duel.title + " — " + duel.intro);
  keeper(pick(KEEPER_LINES.start));
  showScreen("table");
  render();
}

function drawCards(n) {
  for (let i = 0; i < n; i++) {
    if (S.hand.length >= 7) return;
    if (S.deck.length === 0) { S.deck = shuffle(S.discard); S.discard = []; }
    if (S.deck.length === 0) return;
    S.hand.push(S.deck.pop());
  }
}
function drawFoeCards(n) {
  for (let i = 0; i < n; i++) {
    if (S.foeHand.length >= 5) return;
    if (S.foeDeck.length === 0) { S.foeDeck = shuffle(S.foeDiscard); S.foeDiscard = []; }
    if (S.foeDeck.length === 0) return;
    S.foeHand.push(S.foeDeck.pop());
  }
}

// The foe's intent: the strongest card they can afford next, shown glowing.
function foeIntentIndex() {
  const duel = DUELS[S.duelIndex];
  let best = -1, bestScore = -1;
  S.foeHand.forEach((id, i) => {
    const c = FOE_CARDS[id];
    if (c.cost > duel.lanterns) return;
    const score = c.value + (c.kind === "strike" ? S.tide : 0);
    if (score > bestScore) { bestScore = score; best = i; }
  });
  return best;
}

// ---------- card effects (one readable language for both sides) ----------
function applyCard(card, actor, target, actorIsPlayer) {
  const who = actorIsPlayer ? "You" : actor.name;
  if (card.kind === "strike" || card.kind === "echo") {
    let dmg = card.value + (actorIsPlayer ? 0 : S.tide);
    const blocked = Math.min(target.guard, dmg);
    target.guard -= blocked; dmg -= blocked;
    target.hp = Math.max(0, target.hp - dmg);
    if (actorIsPlayer) S.score += dmg * 10;
    logLine(who + " played " + card.name + " — " + dmg + " damage" +
      (blocked ? " (" + blocked + " guarded)" : "") + ". " + target.name + ": " + target.hp + " life.");
    floater(actorIsPlayer ? "foe-box" : "player-box", "-" + dmg, "#ff8a8a");
    shake(actorIsPlayer ? "foe-box" : "player-box");
    Sfx.strike();
    if (actorIsPlayer && card.value >= 15) keeper(pick(KEEPER_LINES.bigHit));
    if (!actorIsPlayer && dmg >= 9) keeper(pick(KEEPER_LINES.hurt));
    if (card.kind === "echo") {
      if (actorIsPlayer) drawCards(1); else drawFoeCards(1);
      logLine(who + " drew a card from " + card.name + ".");
    }
  } else if (card.kind === "guard") {
    actor.guard += card.value;
    logLine(who + " played " + card.name + " — +" + card.value + " Guard (now " + actor.guard + ").");
    floater(actorIsPlayer ? "player-box" : "foe-box", "⛨ +" + card.value, "#a8d8ff");
    Sfx.guard();
  } else if (card.kind === "mend") {
    const healed = Math.min(card.value, actor.maxHp - actor.hp);
    actor.hp += healed;
    logLine(who + " played " + card.name + " — restored " + healed + " life (now " + actor.hp + ").");
    floater(actorIsPlayer ? "player-box" : "foe-box", "+" + healed + " life", "#7ed957");
    Sfx.mend();
  } else if (card.kind === "venom") {
    target.venom += card.value;
    logLine(who + " played " + card.name + " — " + target.name + " takes " + card.value +
      " Venom (now " + target.venom + ", ticks each turn).");
    floater(actorIsPlayer ? "foe-box" : "player-box", "☠ venom " + target.venom, "#c6ff9e");
    Sfx.venom();
  } else if (card.kind === "draw") {
    if (actorIsPlayer) drawCards(card.value); else drawFoeCards(card.value);
    logLine(who + " played " + card.name + " — drew " + card.value + " cards.");
    Sfx.draw();
  } else if (card.kind === "surge") {
    if (actorIsPlayer) S.lanterns += card.value;
    logLine(who + " played " + card.name + " — +" + card.value + " lantern this turn.");
    floater("player-box", "✦ +" + card.value + " lantern", "#ffc857");
    Sfx.coin();
  }
}

function playPlayerCard(index) {
  if (S.screen !== "table" || S.busy || S.paused) return;
  const id = S.hand[index];
  if (!id) return;
  const card = CARD_LIBRARY[id];
  if (card.cost > S.lanterns) {
    Sfx.denied();
    keeper("Keeper: Not enough lanterns for " + card.name + " — it costs " + card.cost + ".");
    render();
    return;
  }
  S.lanterns -= card.cost;
  S.hand.splice(index, 1);
  S.discard.push(id);
  S.cardsPlayed++;
  S.selected = Math.max(0, Math.min(S.selected, S.hand.length - 1));
  Sfx.playCard();
  applyCard(card, S.player, S.foe, true);
  if (checkDuelEnd()) return;
  if (S.player.hp <= 12) keeper(pick(KEEPER_LINES.lowHp));
  render();
}

function tickVenom(combatant, isPlayer) {
  if (combatant.venom <= 0 || combatant.hp <= 0) return;
  const dmg = combatant.venom;
  combatant.hp = Math.max(0, combatant.hp - dmg);
  if (!isPlayer) { S.venomDealt += dmg; S.score += dmg * 10; }
  logLine("Venom ticks on " + combatant.name + " for " + dmg + " (" + combatant.hp + " life left).");
  floater(isPlayer ? "player-box" : "foe-box", "☠ -" + dmg, "#c6ff9e");
}

function endTurn() {
  if (S.screen !== "table" || S.busy || S.paused) return;
  S.busy = true;
  Sfx.endTurn();
  logLine("— " + S.foe.name + "'s turn —");
  render();
  // Foe phase: guard fades, venom ticks, then they spend their lanterns
  // on the intent card first, then whatever else they can afford.
  setTimeout(() => {
    S.foe.guard = 0;
    tickVenom(S.foe, false);
    if (checkDuelEnd()) return;
    let energy = DUELS[S.duelIndex].lanterns;
    const step = () => {
      const idx = foeIntentIndexFor(energy);
      if (idx < 0 || S.foe.hp <= 0 || S.player.hp <= 0) { finishFoeTurn(); return; }
      const id = S.foeHand.splice(idx, 1)[0];
      const card = FOE_CARDS[id];
      energy -= card.cost;
      S.foeDiscard.push(id);
      applyCard(card, S.foe, S.player, false);
      render();
      if (checkDuelEnd()) return;
      setTimeout(step, 620);
    };
    step();
  }, 420);
}

function foeIntentIndexFor(energy) {
  let best = -1, bestScore = -1;
  S.foeHand.forEach((id, i) => {
    const c = FOE_CARDS[id];
    if (c.cost > energy) return;
    const score = c.value + (c.kind === "strike" ? S.tide : 0) + (c.kind === "mend" && S.foe.hp < S.foe.maxHp / 2 ? 6 : 0);
    if (score > bestScore) { bestScore = score; best = i; }
  });
  return best;
}

function finishFoeTurn() {
  drawFoeCards(1);
  S.round++;
  if (S.round % 4 === 1 && S.round > 1) {
    S.tide++;
    logLine("The tide rises — foe strikes now deal +" + S.tide + " damage.");
    keeper("Keeper: Tide's up. Their strikes hit harder from here — finish it.");
  }
  S.player.guard = 0;
  tickVenom(S.player, true);
  if (checkDuelEnd()) return;
  S.lanterns = S.lanternsMax;
  drawCards(2);
  S.busy = false;
  S.selected = 0;
  logLine("— Round " + S.round + ": your turn, " + S.lanterns + " lanterns —");
  render();
}

// ---------- duel / campaign resolution ----------
function goalMet(goal) {
  if (goal.id === "win") return S.foe.hp <= 0;
  if (goal.id === "healthy") return S.foe.hp <= 0 && S.player.hp >= goal.need;
  if (goal.id === "swift") return S.foe.hp <= 0 && S.round <= goal.need;
  if (goal.id === "venom") return S.foe.hp <= 0 && S.venomDealt >= goal.need;
  return false;
}

function checkDuelEnd() {
  if (S.foe.hp > 0 && S.player.hp > 0) return false;
  S.busy = false;
  const duel = DUELS[S.duelIndex];
  if (S.foe.hp <= 0) {
    S.duelsWon++;
    S.lastGoals = duel.goals.map((g) => ({ goal: g, met: goalMet(g) }));
    const earned = S.lastGoals.filter((x) => x.met).reduce((s, x) => s + x.goal.embers, 0);
    S.embers += earned;
    S.score += 500 + S.player.hp * 10;
    keeper(pick(KEEPER_LINES.win));
    Sfx.win(); Sfx.coin();
    if (S.duelIndex >= DUELS.length - 1) {
      S.campaignWon = true;
      showEnd(true, "The Ninth Lamp Is Lit",
        "The tide goes out the way it came in — quietly, and owed nothing. " +
        "Five duels, one keeper still standing, and a lamp room bright enough " +
        "that the gulls file their complaints somewhere else now.",
        earned);
    } else {
      showTrade(earned);
    }
  } else {
    S.lastGoals = duel.goals.map((g) => ({ goal: g, met: false }));
    keeper(pick(KEEPER_LINES.lose));
    Sfx.lose();
    showEnd(false, "The Lamp Gutters…",
      duel.foe + " takes the landing, and the sea takes notes. But a keeper " +
      "relights: your embers and lanterns stay yours, and this duel can be " +
      "fought again at full life.",
      0);
  }
  return true;
}

function showTrade(earned) {
  const duel = DUELS[S.duelIndex];
  document.getElementById("trade-title").textContent =
    duel.title + " — won. The landing between duels";
  document.getElementById("trade-text").textContent =
    "Goals paid ◆ " + earned + " embers (you hold ◆ " + S.embers + ", " +
    S.player.hp + " / " + S.player.maxHp + " life). Two offers, prices printed. " +
    "Pick one, or sail on for free. Next: " + DUELS[S.duelIndex + 1].title +
    " — " + DUELS[S.duelIndex + 1].foe + ".";
  const box = document.getElementById("trade-options");
  box.innerHTML = "";
  TRADES[S.duelIndex].forEach((trade) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "trade-card";
    btn.disabled = S.embers < trade.cost;
    btn.innerHTML = "<h3>" + trade.name + "</h3><p>" + trade.text + "</p>" +
      '<div class="price">◆ ' + trade.cost + " embers" +
      (btn.disabled ? " — not enough" : "") + "</div>";
    btn.addEventListener("click", () => {
      S.embers -= trade.cost;
      if (trade.id === "heal") S.player.hp = Math.min(S.player.maxHp, S.player.hp + (S.duelIndex === 0 ? 14 : S.duelIndex === 3 ? 22 : 18));
      if (trade.id === "lantern") S.lanternsMax += 1;
      if (trade.id === "heart") { const bonus = S.duelIndex === 3 ? 12 : 10; S.player.maxHp += bonus; S.player.hp += bonus; }
      Sfx.coin();
      startDuel(S.duelIndex + 1);
    });
    box.appendChild(btn);
  });
  showScreen("trade");
  renderHud();
}

function showEnd(won, title, text, earned) {
  const card = document.getElementById("end-card");
  card.classList.toggle("defeat", !won);
  document.getElementById("end-glyph").textContent = won ? "✦" : "☾";
  document.getElementById("end-title").textContent = title;
  document.getElementById("end-text").textContent = text;
  const duel = DUELS[S.duelIndex];
  document.getElementById("end-stats").innerHTML =
    '<div class="end-stat"><b>' + S.score + "</b>score</div>" +
    '<div class="end-stat"><b>' + S.duelsWon + " / 5</b>duels won</div>" +
    '<div class="end-stat"><b>◆ ' + S.embers + "</b>embers held</div>" +
    '<div class="end-stat"><b>' + S.player.hp + " / " + S.player.maxHp + "</b>your life</div>" +
    '<div class="end-stat"><b>' + S.round + "</b>rounds, last duel</div>";
  document.getElementById("end-goals").innerHTML =
    "<b>" + duel.title + " goals</b><br>" +
    S.lastGoals.map((x) =>
      '<span class="' + (x.met ? "met" : "missed") + '">' + (x.met ? "✓ " : "✗ ") +
      x.goal.text + " — ◆ " + x.goal.embers + "</span>").join("<br>") +
    (earned ? "<br>Embers earned this duel: ◆ " + earned : "");
  const again = document.getElementById("btn-again");
  again.textContent = won ? "Climb again ▸" : "Relight — retry this duel ▸";
  again.onclick = () => {
    if (won) { rng = mulberry32((Date.now() % 100000) + 7); startCampaign(); }
    else { S.player.hp = S.player.maxHp; startDuel(S.duelIndex); }
  };
  showScreen("end");
  renderHud();
}

// ---------- rendering ----------
function showScreen(name) {
  S.screen = name;
  ["title", "table", "trade", "end"].forEach((n) => {
    document.getElementById("screen-" + n).classList.toggle("hidden", n !== name);
  });
}

function cardEl(card, opts) {
  const el = document.createElement(opts.button ? "button" : "div");
  el.className = "card" + (opts.extraClass ? " " + opts.extraClass : "");
  if (opts.button) el.type = "button";
  const suit = SUITS[card.suit];
  el.innerHTML =
    '<div class="cost" title="Lantern cost">' + card.cost + "</div>" +
    '<div class="suit" style="color:' + suit.color + '" title="' + suit.name + '">' + suit.glyph + "</div>" +
    '<div class="cname">' + card.name + "</div>" +
    '<div class="cvalue">' + card.value + "</div>" +
    '<div class="ckind">' + card.kind + " · " + suit.name + "</div>" +
    '<div class="ctext">' + card.text + "</div>" +
    (opts.keyHint ? '<div class="keyhint">[' + opts.keyHint + "]</div>" : "");
  return el;
}

function badges(c, lanterns) {
  let html = "";
  if (c.guard > 0) html += '<span class="badge guard">⛨ Guard ' + c.guard + "</span>";
  if (c.venom > 0) html += '<span class="badge venom">☠ Venom ' + c.venom + "</span>";
  if (lanterns !== null && lanterns !== undefined)
    html += '<span class="badge lanterns">✦ ' + lanterns + " lanterns / turn</span>";
  return html || '<span class="badge" style="color:#8a97a8;border-color:#445">no effects</span>';
}

function renderHud() {
  document.getElementById("hud-duel").textContent = "Duel " + (S.duelIndex + 1) + " / 5";
  document.getElementById("hud-round").textContent = "Round " + S.round;
  document.getElementById("hud-score").textContent = "Score " + S.score;
  document.getElementById("hud-embers").textContent = "◆ " + S.embers + " embers";
  document.getElementById("hud-tide").textContent = "Tide +" + S.tide + " foe damage";
}

function render() {
  renderHud();
  if (S.screen !== "table") return;
  const duel = DUELS[S.duelIndex];
  document.getElementById("foe-name").textContent = S.foe.name;
  document.getElementById("foe-sub").textContent = duel.title;
  document.getElementById("foe-portrait").textContent = ["≈", "≈", "✦", "☾", "✦"][S.duelIndex];
  document.getElementById("foe-hpfill").style.width = (100 * S.foe.hp / S.foe.maxHp) + "%";
  document.getElementById("foe-hptext").textContent = S.foe.hp + " / " + S.foe.maxHp + " life";
  document.getElementById("foe-badges").innerHTML = badges(S.foe, duel.lanterns);
  document.getElementById("player-hpfill").style.width = (100 * S.player.hp / S.player.maxHp) + "%";
  document.getElementById("player-hptext").textContent = S.player.hp + " / " + S.player.maxHp + " life";
  document.getElementById("player-badges").innerHTML = badges(S.player, null);
  document.getElementById("player-sub").textContent =
    S.lanternsMax + " lanterns a turn · " + S.cardsPlayed + " cards played this duel";

  const intentIdx = foeIntentIndex();
  const intentCard = intentIdx >= 0 ? FOE_CARDS[S.foeHand[intentIdx]] : null;
  document.getElementById("foe-intent").innerHTML = intentCard
    ? "Intent: <b>" + intentCard.name + "</b><br>" + intentCard.text +
      (intentCard.kind === "strike" && S.tide ? " (+" + S.tide + " tide)" : "")
    : "Intent: —";

  const foeHandEl = document.getElementById("foe-hand");
  foeHandEl.innerHTML = "";
  S.foeHand.forEach((id, i) => {
    foeHandEl.appendChild(cardEl(FOE_CARDS[id], { extraClass: i === intentIdx ? "intent-card" : "" }));
  });

  const handEl = document.getElementById("player-hand");
  handEl.innerHTML = "";
  S.hand.forEach((id, i) => {
    const card = CARD_LIBRARY[id];
    const el = cardEl(card, {
      button: true, keyHint: i + 1,
      extraClass: (i === S.selected ? "selected " : "") + (card.cost > S.lanterns ? "unaffordable" : ""),
    });
    el.addEventListener("click", () => { S.selected = i; playPlayerCard(i); });
    el.addEventListener("mouseenter", () => { S.selected = i; renderSelection(); });
    handEl.appendChild(el);
  });

  document.getElementById("deck-count").textContent = S.deck.length;
  document.getElementById("discard-count").textContent = S.discard.length;
  document.getElementById("turn-banner").textContent = S.busy
    ? S.foe.name + " is playing…"
    : "Your turn — " + S.lanterns + " lanterns left. Guard the intent, then strike.";
  document.getElementById("lanterns").innerHTML =
    "✦".repeat(Math.max(0, S.lanterns)) +
    '<span class="spent">' + "✦".repeat(Math.max(0, S.lanternsMax - S.lanterns)) + "</span>";
  document.getElementById("btn-end").disabled = S.busy;

  document.getElementById("goals-title").textContent = duel.title + " goals";
  document.getElementById("goals-list").innerHTML = duel.goals.map((g) => {
    const live = g.id === "healthy" ? " (life " + S.player.hp + ")" :
      g.id === "swift" ? " (round " + S.round + ")" :
      g.id === "venom" ? " (venom dealt " + S.venomDealt + ")" : "";
    return '<li class="' + (goalMet(g) ? "met" : "") + '">' + (goalMet(g) ? "✓ " : "○ ") +
      g.text + live + ' <span class="pay">◆ ' + g.embers + "</span></li>";
  }).join("");

  document.getElementById("log-list").innerHTML =
    S.log.slice(-9).map((l) => "<li>" + l + "</li>").join("");
}

function renderSelection() {
  const cards = document.querySelectorAll("#player-hand .card");
  cards.forEach((el, i) => el.classList.toggle("selected", i === S.selected));
}

function logLine(text) { S.log.push(text); }
function keeper(text) { document.getElementById("keeper-line").textContent = text; }

function floater(anchorId, text, color) {
  const anchor = document.getElementById(anchorId);
  if (!anchor) return;
  const r = anchor.getBoundingClientRect();
  const el = document.createElement("div");
  el.className = "floater";
  el.textContent = text;
  el.style.color = color;
  el.style.left = (r.left + r.width / 2 - 30 + Math.random() * 40) + "px";
  el.style.top = (r.top + 6) + "px";
  document.getElementById("floaters").appendChild(el);
  setTimeout(() => el.remove(), 1200);
}
function shake(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove("shake");
  void el.offsetWidth;
  el.classList.add("shake");
}

// ---------- title / overlays / input ----------
function renderCampaignMap() {
  document.getElementById("campaign-map").innerHTML = DUELS.map((d, i) =>
    '<div class="map-stop' + (i < S.duelsWon ? " done" : i === S.duelIndex ? " now" : "") + '">' +
    "<b>" + d.title.split("·")[0].trim() + "</b>" + d.foe + "<br>" + d.hp + " life · " +
    d.lanterns + " lanterns</div>").join("");
}

function openOverlay(title, bodyHtml) {
  S.paused = true;
  document.getElementById("overlay-title").textContent = title;
  document.getElementById("overlay-body").innerHTML = bodyHtml;
  document.getElementById("overlay").classList.remove("hidden");
}
function closeOverlay() {
  S.paused = false;
  document.getElementById("overlay").classList.add("hidden");
}
const HELP_HTML =
  "<p><b>Goal:</b> win five card duels up the lighthouse stairs and light the ninth lamp. " +
  "Your life carries between duels; embers buy one of two trades on each landing.</p>" +
  "<p><b>Your turn:</b> you have lanterns (✦) to spend. Click a card, or select with " +
  "<kbd>1</kbd>–<kbd>7</kbd> / arrow keys and play with <kbd>Enter</kbd>. Press <kbd>E</kbd> to end the turn.</p>" +
  "<p><b>Reading the table:</b> the opponent's hand is face-up and their next card glows red — " +
  "that is their intent. Guard blocks damage and fades at the start of your next turn. " +
  "Venom ticks at the start of the victim's turn. Every 4th round the tide rises and foe strikes gain +1.</p>" +
  "<p><b>Scoring:</b> damage and venom score, goals pay embers, and leftover life is worth points. " +
  "<kbd>P</kbd> pauses, <kbd>M</kbd> toggles sound, <kbd>H</kbd> shows this help.</p>";

document.getElementById("btn-start").addEventListener("click", () => { ensureAudio(); Sfx.coin(); startCampaign(); });
document.getElementById("btn-end").addEventListener("click", endTurn);
document.getElementById("btn-sail").addEventListener("click", () => startDuel(S.duelIndex + 1));
document.getElementById("btn-help").addEventListener("click", () => openOverlay("How to play", HELP_HTML));
document.getElementById("btn-pause").addEventListener("click", () =>
  openOverlay("Paused", "<p>The tide waits. It is good at that; it has had eight keepers to practise on.</p>"));
document.getElementById("btn-sound").addEventListener("click", (e) => {
  e.target.textContent = toggleSound() ? "♪ Sound (M)" : "♪ Muted (M)";
});
document.getElementById("btn-overlay-close").addEventListener("click", closeOverlay);

document.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (k === "h") { S.paused ? closeOverlay() : openOverlay("How to play", HELP_HTML); return; }
  if (k === "p" || k === "escape") { S.paused ? closeOverlay() : openOverlay("Paused", "<p>The tide waits.</p>"); return; }
  if (k === "m") { document.getElementById("btn-sound").click(); return; }
  if (S.screen === "title" && (k === "enter" || k === " ")) { ensureAudio(); startCampaign(); return; }
  if (S.screen !== "table" || S.paused || S.busy) return;
  if (k >= "1" && k <= "7") {
    const i = parseInt(k, 10) - 1;
    if (i < S.hand.length) { S.selected = i; renderSelection(); }
  } else if (k === "arrowleft") { S.selected = Math.max(0, S.selected - 1); renderSelection(); }
  else if (k === "arrowright") { S.selected = Math.min(S.hand.length - 1, S.selected + 1); renderSelection(); }
  else if (k === "enter" || k === " ") { e.preventDefault(); playPlayerCard(S.selected); }
  else if (k === "e") endTurn();
});

// ---------- screenshot states (real renders of the real game) ----------
function stageShot(name) {
  if (name === "title") {
    S.player = newCombatant("You — the Ninth Keeper", 44);
    renderCampaignMap(); showScreen("title"); renderHud();
  } else if (name === "table") {
    // Mid-duel against the Ash Cartographer: both hands full, intent glowing,
    // guard and venom on the table, goals and log alive.
    S.duelsWon = 2; S.embers = 64; S.score = 1830; S.lanternsMax = 4;
    S.player = newCombatant("You — the Ninth Keeper", 44);
    S.player.hp = 31; S.player.guard = 8;
    startDuel(2);
    S.foe.hp = 37; S.foe.guard = 7; S.foe.venom = 3;
    S.round = 5; S.tide = 1; S.venomDealt = 6; S.cardsPlayed = 11;
    S.hand = ["ninth_flare", "tide_wall", "thorn_seed", "kelp_poultice", "star_chart"];
    S.foeHand = ["ash_hammer", "ember_ward", "dusk_drain", "ink_venom"];
    S.lanterns = 4; S.selected = 0;
    logLine("You played Undertow — The Ash Cartographer takes 3 Venom (now 3).");
    logLine("The Ash Cartographer played Ember Ward — +7 Guard (now 7).");
    logLine("— Round 5: your turn, 4 lanterns —");
    keeper("Keeper: His hammer is glowing, keeper. Guard first, flare second — or end it now.");
    render();
  } else if (name === "win") {
    S.duelsWon = 5; S.embers = 148; S.score = 6420; S.duelIndex = 4; S.round = 9;
    S.player = newCombatant("You — the Ninth Keeper", 54); S.player.hp = 27;
    S.foe = newCombatant(DUELS[4].foe, DUELS[4].hp); S.foe.hp = 0;
    S.lastGoals = DUELS[4].goals.map((g) => ({ goal: g, met: true }));
    showEnd(true, "The Ninth Lamp Is Lit",
      "The tide goes out the way it came in — quietly, and owed nothing. " +
      "Five duels, one keeper still standing, and a lamp room bright enough " +
      "that the gulls file their complaints somewhere else now.", 110);
  } else if (name === "loss") {
    S.duelsWon = 3; S.embers = 72; S.score = 3110; S.duelIndex = 3; S.round = 11;
    S.player = newCombatant("You — the Ninth Keeper", 54); S.player.hp = 0;
    S.foe = newCombatant(DUELS[3].foe, DUELS[3].hp); S.foe.hp = 19;
    S.lastGoals = DUELS[3].goals.map((g) => ({ goal: g, met: false }));
    showEnd(false, "The Lamp Gutters…",
      DUELS[3].foe + " takes the landing, and the sea takes notes. But a keeper " +
      "relights: your embers and lanterns stay yours, and this duel can be " +
      "fought again at full life.", 0);
  }
}

S.player = newCombatant("You — the Ninth Keeper", 44);
S.foe = newCombatant(DUELS[0].foe, DUELS[0].hp);
renderCampaignMap();
const shot = params.get("shot");
if (shot) stageShot(shot); else { showScreen("title"); renderHud(); }
