// The Keeper's brain. It commits before you move and its suit shows as a
// tell, so it plays like a readable opponent: it saves oil for heavy cards
// when healthy, reaches for Tide to mend when wounded, and presses a streak.
import { SUITS } from './cards.js';

export function chooseKeeperCard(state) {
  const { keeper, player } = state;
  let best = 0, bestScore = -Infinity;
  keeper.hand.forEach((card, i) => {
    if (card.cost > keeper.oil) return;
    let score = card.value * 2 - card.cost * 1.6;
    if (card.suit === 'tide' && keeper.hp <= 8) score += 7;
    if (card.suit === 'ember' && player.hp <= 7) score += 6;
    if (card.suit === 'stone' && keeper.shield === 0) score += 2.5;
    if (keeper.streak >= 1) score += card.value * 0.4;
    if (keeper.oil <= 2 && card.value >= 8) score -= 5; // save the cannon
    score += state.rng() * 2.2; // a little theatre, never a blunder
    if (score > bestScore) { bestScore = score; best = i; }
  });
  return best;
}

// What the table shows you about the committed card: its suit, and a mood.
export function keeperTell(state) {
  const card = state.keeper.hand[state.keeperIntent];
  if (!card) return { suit: null, mood: 'The Keeper waits.' };
  const mood = state.keeper.hp <= 8 ? 'wounded — it may reach for the tide'
    : state.keeper.streak >= 2 ? 'on a streak — its next card hits harder'
    : card.value >= 8 ? 'committing something heavy'
    : card.value <= 4 ? 'playing light, banking oil'
    : 'measuring you';
  return { suit: card.suit, mood, glyph: SUITS[card.suit].glyph, name: SUITS[card.suit].name };
}
