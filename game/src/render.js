// Rendering: one lantern-lit table, DOM cards with readable value, suit
// glyph, cost and effect. The Keeper's hand shows as backs plus a suit tell;
// your hand is face-up, selectable by mouse or keys 1-5.
import { SUITS } from './cards.js';
import { keeperTell } from './ai.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function cardHtml(card, opts = {}) {
  const suit = SUITS[card.suit];
  const cls = ['card', opts.cls || '', opts.selected ? 'selected' : '',
               opts.disabled ? 'unaffordable' : ''].join(' ');
  return `<button type="button" class="${cls}" data-index="${opts.index ?? ''}"
      style="--suit:${suit.color};--soft:${suit.soft}"
      aria-label="${esc(card.name)}, ${suit.name} ${card.value}, cost ${card.cost}. ${esc(suit.reward)}">
    <span class="cost" title="Oil cost">${card.cost}</span>
    <span class="value">${card.value}</span>
    <span class="glyph" aria-hidden="true">${suit.glyph}</span>
    <span class="card-name">${esc(card.name)}</span>
    <span class="suit-name">${suit.name}</span>
    <span class="effect">${esc(suit.reward)}</span>
    <span class="key">${opts.index != null ? opts.index + 1 : ''}</span>
  </button>`;
}

function cardBackHtml(i) {
  return `<div class="card back" style="--tilt:${(i - 2) * 3}deg" aria-hidden="true">
    <span class="back-lantern">✦</span></div>`;
}

function lifeBar(d, label) {
  const pct = Math.max(0, Math.round((d.hp / d.maxHp) * 100));
  return `<div class="life"><span class="life-label">${label}</span>
    <span class="life-track"><span class="life-fill" style="width:${pct}%"></span></span>
    <strong>${Math.max(0, d.hp)} / ${d.maxHp} life</strong>
    ${d.shield ? `<span class="shield">ward ${d.shield}</span>` : ''}</div>`;
}

function lanterns(n) {
  return `<span class="lanterns" title="Lanterns won">${'✦'.repeat(Math.min(n, 12)) || '·'}</span>`;
}

function keeperPortrait() {
  return `<svg class="portrait" viewBox="0 0 100 100" role="img" aria-label="The Lantern Keeper">
    <circle cx="50" cy="50" r="48" fill="#123a3a"/>
    <path d="M50 12 C30 22 24 44 28 88 L72 88 C76 44 70 22 50 12Z" fill="#1d5c57"/>
    <ellipse cx="50" cy="44" rx="17" ry="20" fill="#0b2422"/>
    <circle cx="43" cy="42" r="3.2" fill="#ffd166"/><circle cx="57" cy="42" r="3.2" fill="#ffd166"/>
    <path d="M38 62 Q50 70 62 62" stroke="#ffd166" stroke-width="3" fill="none" stroke-linecap="round"/>
    <rect x="44" y="74" width="12" height="15" rx="3" fill="#ffb703"/>
    <path d="M44 74 Q50 66 56 74" stroke="#ffb703" stroke-width="3" fill="none"/></svg>`;
}

function clashHtml(state) {
  const c = state.clash;
  if (!c) return `<div class="clash empty"><p>Read the tell. Pick a card.<br>
    <small>▲ beats ✦ · ✦ beats ■ · ■ beats ● · ● beats ▲ &nbsp;(+3 power)</small></p></div>`;
  const left = c.playerCard ? cardHtml(c.playerCard, { cls: 'clash-card' })
    : `<div class="card rest-card"><span class="glyph">☾</span><span class="card-name">Rest</span></div>`;
  return `<div class="clash">
    <div class="clash-side">${left}<span class="power">${c.pPower || '—'}</span></div>
    <div class="versus">VS</div>
    <div class="clash-side">${cardHtml(c.keeperCard, { cls: 'clash-card' })}<span class="power">${c.kPower}</span></div>
    <p class="clash-text">${esc(c.text)}</p></div>`;
}

function tableHtml(state) {
  const { player, keeper } = state;
  const tell = keeperTell(state);
  const hand = player.hand.map((card, i) => cardHtml(card, {
    index: i, selected: i === state.selected, disabled: card.cost > player.oil,
  })).join('');
  const backs = keeper.hand.map((_, i) => cardBackHtml(i)).join('');
  const sel = player.hand[state.selected];
  return `<section class="table">
    <header class="topbar">
      <div class="brand">EMBER <span>&amp;</span> EBB</div>
      <div class="round">Round ${state.round}</div>
      <div class="score">Lanterns&nbsp; <b>You ${player.lanterns}</b> ${lanterns(player.lanterns)}
        &nbsp;·&nbsp; <b>Keeper ${keeper.lanterns}</b> ${lanterns(keeper.lanterns)}</div>
    </header>
    <div class="foe-row">
      <div class="foe-id">${keeperPortrait()}
        <div><h2>The Lantern Keeper</h2>${lifeBar(keeper, 'Keeper')}
        <p class="tell">Tell: committed a <b style="color:${SUITS[tell.suit].color}">${tell.glyph} ${tell.name}</b>
          card — ${esc(tell.mood)}.</p></div></div>
      <div class="foe-hand" aria-label="Keeper hand, ${keeper.hand.length} cards">${backs}</div>
      <div class="foe-meta">Deck ${keeper.deck.length}<br>Oil ${keeper.oil} ◆<br>Streak ${keeper.streak}</div>
    </div>
    ${clashHtml(state)}
    <div class="you-row">
      <div class="you-meta"><h2>You</h2>${lifeBar(player, 'You')}
        <p class="oil">Lantern oil <b>${player.oil} ◆</b> · Deck ${player.deck.length} · Streak ${player.streak}</p>
        <div class="actions">
          <button id="play" class="primary" ${!sel || sel.cost > player.oil ? 'disabled' : ''}>
            Play ${sel ? esc(sel.name) : ''} ⏎</button>
          <button id="rest">Rest ☾ (R)</button>
        </div>
        <p class="hint">Click a card or press 1–5, ←/→ to choose, Enter to play.</p></div>
      <div class="hand" aria-label="Your hand">${hand}</div>
    </div>
    <aside class="log" aria-label="Duel log">${state.log.slice(0, 3).map((l) => `<p>${esc(l)}</p>`).join('')}</aside>
  </section>`;
}

function titleHtml(state) {
  const fan = ['ember-9', 'tide-8', 'thorn-10', 'stone-7'].map((id) => {
    const [suit, v] = id.split('-');
    return cardHtml({ suit, value: +v, cost: Math.ceil((+v - 1) / 3),
      name: SUITS[suit].names[Math.min(4, Math.floor((+v - 2) / 2))] }, { cls: 'fan-card' });
  }).join('');
  return `<section class="overlay title-screen">
    <p class="kicker">A DUEL OF LANTERNS</p>
    <h1>Ember <span>&amp;</span> Ebb</h1>
    <p class="tagline">The Keeper commits first — and its suit leaks. Counter the tell,
      bank your oil, and snuff its light before it snuffs yours.</p>
    <div class="fan">${fan}</div>
    <div class="rules">
      <div><b>▲ Ember</b> beats ✦ Thorn · burn +2</div>
      <div><b>✦ Thorn</b> beats ■ Stone · draw</div>
      <div><b>■ Stone</b> beats ● Tide · ward 3</div>
      <div><b>● Tide</b> beats ▲ Ember · heal 2</div>
    </div>
    <p class="how">You: 18 life · Keeper: 24 (its tell is your edge) · 5 cards each. Winning a clash deals the power
      difference +1 and lights a lantern. The Keeper's weight adds +1 to its power.
      Rest to heal and bank oil. First to 0 life loses.</p>
    <button id="start" class="primary big">Light the lanterns — Play</button>
    <p class="hint">Keyboard: 1–5 select · Enter play · R rest · N new duel</p>
  </section>`;
}

function endHtml(state) {
  const won = state.winner === 'player';
  return `<section class="overlay end-screen ${won ? 'win' : 'loss'}">
    <p class="kicker">${won ? 'THE TABLE IS YOURS' : 'THE LIGHT GOES OUT'}</p>
    <h1>${won ? 'You Win ✦' : 'You Lose ☾'}</h1>
    <p class="tagline">${won
      ? 'The Keeper bows and hands you the last lantern.'
      : 'The Keeper hangs your lantern with the others. Light another.'}</p>
    <div class="final-score">
      <div><span>Your life</span><b>${Math.max(0, state.player.hp)}</b></div>
      <div><span>Lanterns</span><b>${state.player.lanterns} – ${state.keeper.lanterns}</b></div>
      <div><span>Rounds</span><b>${state.round}</b></div>
      <div><span>Keeper life</span><b>${Math.max(0, state.keeper.hp)}</b></div>
    </div>
    <button id="again" class="primary big">New duel (N)</button>
  </section>`;
}

export function render(state, root) {
  root.innerHTML = state.screen === 'title' ? titleHtml(state)
    : state.screen === 'end' ? tableHtml(state) + endHtml(state)
    : tableHtml(state);
}
