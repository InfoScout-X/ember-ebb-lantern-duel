// The four suits of the Lantern Duel. Each beats one other suit (+3 power
// in a clash) and carries its own reward when it wins a clash, so a card is
// never just its number: shape, colour and effect all matter at a glance.
export const SUITS = {
  ember: { name: 'Ember', glyph: '▲', color: '#e4572e', soft: '#fde3d7', beats: 'thorn',
           reward: 'Burn: +2 damage', names: ['Spark', 'Cinder Fox', 'Coal Sprite', 'Sun Moth', 'Forge Heart'] },
  thorn: { name: 'Thorn', glyph: '✦', color: '#2e933c', soft: '#dcf2df', beats: 'stone',
           reward: 'Bloom: draw a card', names: ['Seedling', 'Bramble Imp', 'Rose Warden', 'Elder Vine', 'First Garden'] },
  stone: { name: 'Stone', glyph: '■', color: '#7b5ea7', soft: '#e9e1f6', beats: 'tide',
           reward: 'Ward: gain 3 shield', names: ['Pebble', 'Gate Golem', 'Bell Tower', 'Mountain Oath', 'World Pillar'] },
  tide:  { name: 'Tide', glyph: '●', color: '#2470a0', soft: '#d9edf8', beats: 'ember',
           reward: 'Mend: heal 2 life', names: ['Ripple', 'Moon Crab', 'Harbour Seal', 'Deep Current', 'Returning Sea'] },
};
export const SUIT_KEYS = Object.keys(SUITS);

// A 36-card deck: every suit at values 2..10. Cost rises with value, so the
// big cards must be saved for, not spammed.
export function buildDeck() {
  const deck = [];
  for (const suit of SUIT_KEYS) {
    for (let value = 2; value <= 10; value++) {
      const tier = Math.min(4, Math.floor((value - 2) / 2));
      deck.push({
        id: `${suit}-${value}`,
        suit, value,
        cost: Math.ceil((value - 1) / 3),
        name: SUITS[suit].names[tier],
      });
    }
  }
  return deck;
}

export function cardPower(card, foeCard, streak) {
  let power = card.value;
  if (SUITS[card.suit].beats === foeCard.suit) power += 3;
  if (streak >= 2) power += 1;
  return power;
}
