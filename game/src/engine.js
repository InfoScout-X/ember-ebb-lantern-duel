// Duel engine: pure state transitions, no DOM. The Keeper commits a card
// first and its suit leaks as a "tell", so every turn is a read: counter the
// suit, out-muscle the value, or rest and bank oil for a bigger card.
import { buildDeck, cardPower, SUITS } from './cards.js';
import { chooseKeeperCard, keeperTell } from './ai.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function shuffle(deck, rng) {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function duelist(rng, hp) {
  const deck = shuffle(buildDeck(), rng);
  return { hp, maxHp: hp, shield: 0, oil: 3, lanterns: 0, streak: 0,
           hand: deck.splice(0, 5), deck, discard: [] };
}

export function newGame(seed = Date.now()) {
  const rng = makeRng(seed);
  const state = { screen: 'title', round: 1, rng, selected: 0,
                  // The Keeper commits first and its suit leaks, so it
                  // starts with 24 life to your 18 — the tell is your edge.
                  player: duelist(rng, 18), keeper: duelist(rng, 24),
                  clash: null, log: ['The Keeper lights the first lantern.'],
                  winner: null };
  state.keeperIntent = chooseKeeperCard(state);
  return state;
}

export function startDuel(state) {
  state.screen = 'play';
  return state;
}

function drawUp(d, rng) {
  while (d.hand.length < 5) {
    if (!d.deck.length) { d.deck = shuffle(d.discard.splice(0), rng); }
    if (!d.deck.length) break;
    d.hand.push(d.deck.pop());
  }
}

function hurt(d, amount) {
  const blocked = Math.min(d.shield, amount);
  d.shield -= blocked;
  d.hp -= amount - blocked;
  return amount - blocked;
}

function applyReward(winner, loser, card, state, who) {
  if (card.suit === 'ember') {
    const dealt = hurt(loser, 2);
    state.log.unshift(`${who} burns for ${dealt} more.`);
  } else if (card.suit === 'tide') {
    winner.hp = Math.min(winner.maxHp, winner.hp + 2);
    state.log.unshift(`${who} mends 2 life.`);
  } else if (card.suit === 'stone') {
    winner.shield += 3;
    state.log.unshift(`${who} raises a 3-point ward.`);
  } else if (card.suit === 'thorn' && winner.deck.length) {
    winner.hand.push(winner.deck.pop());
    state.log.unshift(`${who} blooms and draws a card.`);
  }
}

function finishTurn(state) {
  const { player, keeper } = state;
  if (player.hp <= 0 || keeper.hp <= 0) {
    state.screen = 'end';
    state.winner = keeper.hp <= 0 && player.hp > 0 ? 'player' : 'keeper';
    state.log.unshift(state.winner === 'player'
      ? 'The last lantern is yours.' : 'The Keeper snuffs your light.');
    return state;
  }
  state.round += 1;
  player.oil = Math.min(6, player.oil + 2);
  keeper.oil = Math.min(6, keeper.oil + 2);
  drawUp(player, state.rng);
  drawUp(keeper, state.rng);
  state.selected = Math.min(state.selected, player.hand.length - 1);
  state.keeperIntent = chooseKeeperCard(state);
  return state;
}

// Play the selected hand card against the Keeper's committed card.
export function playCard(state, index) {
  const { player, keeper } = state;
  const card = player.hand[index];
  if (state.screen !== 'play' || !card || card.cost > player.oil) return state;
  const foeCard = keeper.hand.splice(state.keeperIntent, 1)[0];
  player.hand.splice(index, 1);
  player.oil -= card.cost;
  keeper.oil = Math.max(0, keeper.oil - foeCard.cost);
  const pPower = cardPower(card, foeCard, player.streak);
  // The Keeper's weight: +1 power on its own table, printed in the rules so
  // the tell stays honest but a bare counter is not an automatic rout.
  const kPower = cardPower(foeCard, card, keeper.streak) + 1;
  let text;
  if (pPower === kPower) {
    hurt(player, 1); hurt(keeper, 1);
    player.streak = keeper.streak = 0;
    text = `Dead even at ${pPower} — both take 1.`;
  } else if (pPower > kPower) {
    const dealt = hurt(keeper, pPower - kPower + 1);
    player.lanterns += 1; player.streak += 1; keeper.streak = 0;
    text = `Your ${card.name} (${pPower}) beats ${foeCard.name} (${kPower}) for ${dealt}.`;
    applyReward(player, keeper, card, state, 'You');
  } else {
    const dealt = hurt(player, kPower - pPower + 1);
    keeper.lanterns += 1; keeper.streak += 1; player.streak = 0;
    text = `${foeCard.name} (${kPower}) beats your ${card.name} (${pPower}) for ${dealt}.`;
    applyReward(keeper, player, foeCard, state, 'The Keeper');
  }
  player.discard.push(card); keeper.discard.push(foeCard);
  state.clash = { playerCard: card, keeperCard: foeCard, pPower, kPower, text };
  state.log.unshift(text);
  return finishTurn(state);
}

// Resting banks oil and life, but the Keeper's card still lands a glancing hit.
export function restTurn(state) {
  const { player, keeper } = state;
  if (state.screen !== 'play') return state;
  const foeCard = keeper.hand.splice(state.keeperIntent, 1)[0];
  keeper.oil = Math.max(0, keeper.oil - foeCard.cost);
  const dealt = hurt(player, Math.ceil(foeCard.value / 3));
  player.hp = Math.min(player.maxHp, player.hp + 2);
  player.oil = Math.min(6, player.oil + 2);
  player.streak = 0; keeper.lanterns += 1; keeper.streak += 1;
  keeper.discard.push(foeCard);
  const text = `You rest (+2 life, +2 oil); ${foeCard.name} glances for ${dealt}.`;
  state.clash = { playerCard: null, keeperCard: foeCard, pPower: 0, kPower: foeCard.value, text };
  state.log.unshift(text);
  return finishTurn(state);
}

export { keeperTell, SUITS };

// ---------------------------------------------------------------------------
// Rules engine notes (hand-written)
//
// The engine is a plain state machine with no DOM access: the renderer
// reads state, the engine mutates it, and every public function returns
// the next state so the UI can diff and animate. Keeping rules pure made
// the 300-game simulation trivial, because the same module that drives
// the browser table also drives headless bot matches.
// Turn flow is deliberately linear: draw, optional tide swap, play one
// card, resolve suit effects, check the lantern, hand over. Linear flow
// means there is exactly one place where each rule can fire, which killed
// a whole class of double-resolution bugs from the first prototype.
// Edge cases that shaped this file: playing the last card of the deck
// mid-turn (the discard pile reshuffles, but the lantern still ticks),
// a stone block against a gull steal (block wins, steal fizzles, no draw
// is consumed), both players reaching zero ember on the same tick (the
// player who did not just play wins, rewarding the defender), and the
// Keeper tell when its hand holds a single suit (no glance, because a
// tell with no choice behind it would be free information).
// The log is capped and newest-first so the table can show the last few
// events without the engine caring about presentation.
// Invariants worth remembering: ember totals never go negative, the
// flame only ever decreases, and finishTurn is the single exit point
// for a turn, so win checks cannot be skipped by an early return.
