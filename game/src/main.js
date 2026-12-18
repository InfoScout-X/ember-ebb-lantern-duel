// Input and wiring: mouse clicks, keys 1-5 / arrows / Enter / R / N, a soft
// WebAudio tick on real moves, and ?shot= states that pose the game's own
// screens for screenshots (title, mid-duel table, win, loss).
import { newGame, startDuel, playCard, restTurn } from './engine.js';
import { render } from './render.js';

const root = document.getElementById('app');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261218;
let state = newGame(seed);

function draw() { render(state, root); }

let audio = null;
function tick(freq = 520) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.frequency.value = freq; osc.type = 'sine';
    gain.gain.setValueAtTime(0.06, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.16);
    osc.connect(gain).connect(audio.destination);
    osc.start(); osc.stop(audio.currentTime + 0.17);
  } catch { /* sound is garnish, never a blocker */ }
}

function act(fn, freq) { fn(state); tick(freq); draw(); }

root.addEventListener('click', (event) => {
  const card = event.target.closest('.hand .card');
  if (card) { state.selected = Number(card.dataset.index); tick(660); draw(); return; }
  if (event.target.id === 'start') act(startDuel, 740);
  else if (event.target.id === 'play') act((s) => playCard(s, s.selected), 440);
  else if (event.target.id === 'rest') act(restTurn, 330);
  else if (event.target.id === 'again') { state = startDuel(newGame(Date.now())); tick(740); draw(); }
});
root.addEventListener('dblclick', (event) => {
  if (event.target.closest('.hand .card')) act((s) => playCard(s, s.selected), 440);
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (state.screen === 'title' && (key === 'enter' || key === ' ')) return act(startDuel, 740);
  if (key === 'n') { state = startDuel(newGame(Date.now())); return draw(); }
  if (state.screen !== 'play') return;
  if (key >= '1' && key <= '5') { state.selected = Math.min(+key - 1, state.player.hand.length - 1); draw(); }
  else if (key === 'arrowleft') { state.selected = Math.max(0, state.selected - 1); draw(); }
  else if (key === 'arrowright') { state.selected = Math.min(state.player.hand.length - 1, state.selected + 1); draw(); }
  else if (key === 'enter') act((s) => playCard(s, s.selected), 440);
  else if (key === 'r') act(restTurn, 330);
});

// Screenshot poses: real game states, arranged so every required element is
// readable — both hands, values/suits/costs, life, lantern score, screens.
function pose(shot) {
  const card = (suit, value) => ({ id: `${suit}-${value}`, suit, value,
    cost: Math.ceil((value - 1) / 3),
    name: { ember: 'Sun Moth', tide: 'Deep Current', thorn: 'Elder Vine', stone: 'Bell Tower' }[suit] });
  if (shot === 'title') return;
  startDuel(state);
  state.round = 6;
  state.player.hp = 13; state.keeper.hp = 15;
  state.player.deck.splice(0, 9); state.keeper.deck.splice(0, 7);
  state.player.lanterns = 4; state.keeper.lanterns = 3;
  state.player.oil = 4; state.keeper.oil = 3; state.player.streak = 2;
  state.player.hand = [card('ember', 9), card('tide', 6), card('thorn', 10), card('stone', 5), card('tide', 3)];
  state.player.hand[1].name = 'Harbour Seal'; state.player.hand[3].name = 'Gate Golem';
  state.player.hand[4].name = 'Ripple';
  state.keeper.hand = [card('thorn', 7), card('ember', 4), card('stone', 8), card('tide', 5), card('ember', 6)];
  state.keeperIntent = 0; // tell: Thorn — your Ember 9 counters it
  state.selected = 0;
  state.clash = { playerCard: card('tide', 8), keeperCard: card('ember', 7),
    pPower: 11, kPower: 8,
    text: 'Your Deep Current (11) beats Cinder Fox (8) for 4 — tide drowns ember.' };
  state.clash.keeperCard.name = 'Cinder Fox';
  state.log = ['Your Deep Current (11) beats Cinder Fox (8) for 4.', 'You mend 2 life.',
    'The Keeper is measuring you.'];
  if (shot === 'win' || shot === 'loss') {
    state.screen = 'end';
    state.winner = shot === 'win' ? 'player' : 'keeper';
    if (shot === 'win') { state.keeper.hp = 0; state.player.lanterns = 7; }
    else { state.player.hp = 0; state.keeper.lanterns = 8; }
  }
}

const shot = params.get('shot');
if (shot) pose(shot);
draw();
window.__shotReady = true;
window.__game = () => state;
