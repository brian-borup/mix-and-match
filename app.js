'use strict';

const STORAGE_KEY = 'mix-and-match:v1';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

const els = {
  setupScreen: $('#setupScreen'),
  playScreen: $('#playScreen'),
  winScreen: $('#winScreen'),
  resumeBtn: $('#resumeBtn'),
  playerList: $('#playerList'),
  addPlayerForm: $('#addPlayerForm'),
  newPlayer: $('#newPlayer'),
  decadeGroup: $('#decadeGroup'),
  pairsGroup: $('#pairsGroup'),
  boardsLabel: $('#boardsLabel'),
  boardsGroup: $('#boardsGroup'),
  cardCount: $('#cardCount'),
  startBtn: $('#startBtn'),
  howBtn: $('#howBtn'),
  howDialog: $('#howDialog'),
  quitBtn: $('#quitBtn'),
  soundBtn: $('#soundBtn'),
  confirmDialog: $('#confirmDialog'),
  roundLabel: $('#roundLabel'),
  scoreboard: $('#scoreboard'),
  turnLabel: $('#turnLabel'),
  boardScore: $('#boardScore'),
  titleHead: $('#titleHead'),
  board: $('#board'),
  resultLabel: $('#resultLabel'),
  nextBtn: $('#nextBtn'),
  previewNote: $('#previewNote'),
  audio: $('#audio'),
  winnerName: $('#winnerName'),
  winnerNote: $('#winnerNote'),
  standings: $('#standings'),
  againBtn: $('#againBtn'),
  newGameBtn: $('#newGameBtn'),
};

// ---- Cards ----
// SONGS (from songs.js) is a list of [year, title, artist, appleTrackId or
// null] and ALBUMS (from albums.js) a list of [year, title, artist]. Every
// card is one of them, numbered songs first, then albums.

const CARDS = [
  ...SONGS.map(([year, title, artist, id]) => ({ kind: 'song', year, title, artist, id })),
  ...ALBUMS.map(([year, title, artist]) => ({ kind: 'album', year, title, artist })),
];

const DECADES = [1970, 1980, 1990, 2000, 2010, 2020];
const decadeOf = (year) => Math.floor(year / 10) * 10;
const decadeName = (d) => `${String(d).slice(2)}s`;

const PAIRS = [4, 6, 8];
const BOARDS = [1, 3, 5];

const POINTS = { match: 10, wrong: 5, perfect: 20 };

// Everyone credited on a card, so "Elton John" and "Elton John & Kiki Dee"
// never share a board.
const membersOf = (artist) => artist.toLowerCase().split(/\s*(?:,|&)\s*/).filter(Boolean);
// Titles that would look the same on a board, like "Hello" and "Hello".
const titleKey = (title) => title.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]/g, '');

// ---- State ----
// settings: { players: [name], content: 'songs' | 'albums' | 'both',
//   decades: [1970, ...], pairs, boards, sound }
// game (while playing): {
//   content, decades, pairs, target, players: [{ name, score, misses, perfect }],
//   used: [cardIndex], turn, round,
//   board: { cards: [cardIndex], titles: [pair shown in each row], matched: [order or -1], misses },
//   phase: 'play' | 'done', over }
// Pair p's artist always sits in row p; its title moves into row p once matched.

function loadState() {
  const fresh = {
    settings: { players: [], content: 'songs', decades: [...DECADES], pairs: 6, boards: 3, sound: true },
    game: null,
  };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && saved.settings) {
      const settings = { ...fresh.settings, ...saved.settings };
      settings.decades = settings.decades.filter((d) => DECADES.includes(d));
      if (!settings.decades.length) settings.decades = [...DECADES];
      if (!PAIRS.includes(settings.pairs)) settings.pairs = fresh.settings.pairs;
      if (!BOARDS.includes(settings.boards)) settings.boards = fresh.settings.boards;
      return { ...fresh, ...saved, settings };
    }
  } catch { /* fall through to a fresh state */ }
  return fresh;
}

let state = loadState();

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch { /* storage full or unavailable; keep running in memory */ }
}

const shuffle = (list) => {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};

// The cards a game with these settings can use.
function cardPool({ content, decades }) {
  const pool = [];
  CARDS.forEach((c, i) => {
    if (content !== 'both' && c.kind !== content.slice(0, -1)) return;
    if (decades.includes(decadeOf(c.year))) pool.push(i);
  });
  return pool;
}

// Picks a board's worth of cards with no artist or title in common, so every
// artist has exactly one right answer. Cards already played this game come
// last, and only if there aren't enough fresh ones.
function dealBoard(game) {
  const used = new Set(game.used);
  const pool = cardPool(game);
  const candidates = [...shuffle(pool.filter((i) => !used.has(i))), ...shuffle(pool.filter((i) => used.has(i)))];
  const members = new Set();
  const titles = new Set();
  const cards = [];
  for (const i of candidates) {
    const c = CARDS[i];
    const who = membersOf(c.artist);
    const key = titleKey(c.title);
    if (who.some((m) => members.has(m)) || titles.has(key)) continue;
    who.forEach((m) => members.add(m));
    titles.add(key);
    cards.push(i);
    if (cards.length === game.pairs) break;
  }
  game.used.push(...cards);
  const titleRows = cards.map((_, p) => p);
  // Shuffle the titles until none sits beside its own artist.
  do shuffle(titleRows); while (cards.length > 1 && titleRows.some((p, row) => p === row));
  game.board = { cards, titles: titleRows, matched: cards.map(() => -1), misses: 0 };
  game.phase = 'play';
}

// ---- Setup screen ----

function show(screen) {
  for (const s of [els.setupScreen, els.playScreen, els.winScreen]) s.hidden = s !== screen;
  window.scrollTo(0, 0);
}

function segmented(group, values, current, label, pick) {
  group.replaceChildren(...values.map((n) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label(n);
    b.setAttribute('aria-pressed', String(current === n));
    b.addEventListener('click', () => pick(n));
    return b;
  }));
}

function renderSetup() {
  const { settings } = state;

  els.playerList.replaceChildren(...settings.players.map((name, i) => {
    const li = document.createElement('li');
    li.textContent = name;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '✕';
    remove.setAttribute('aria-label', `Remove ${name}`);
    remove.addEventListener('click', () => {
      settings.players.splice(i, 1);
      save();
      renderSetup();
    });
    li.append(remove);
    return li;
  }));

  for (const b of $$('[data-content]')) b.setAttribute('aria-pressed', String(b.dataset.content === settings.content));

  els.decadeGroup.replaceChildren(...DECADES.map((d) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.textContent = decadeName(d);
    b.setAttribute('aria-pressed', String(settings.decades.includes(d)));
    b.addEventListener('click', () => {
      settings.decades = settings.decades.includes(d)
        ? settings.decades.filter((x) => x !== d)
        : [...settings.decades, d].sort();
      save();
      renderSetup();
    });
    return b;
  }));

  const update = (key) => (n) => { settings[key] = n; save(); renderSetup(); };
  segmented(els.pairsGroup, PAIRS, settings.pairs, String, update('pairs'));
  segmented(els.boardsGroup, BOARDS, settings.boards, String, update('boards'));
  els.boardsLabel.textContent = settings.players.length > 1 ? 'Boards each' : 'Boards';

  const count = cardPool(settings).length;
  const what = { songs: 'songs', albums: 'albums', both: 'songs and albums' }[settings.content];
  if (!settings.decades.length) els.cardCount.textContent = 'Pick at least one decade.';
  else if (count < settings.pairs * 2) els.cardCount.textContent = `Only ${count} ${what} to pick from. Add a decade or pick fewer pairs.`;
  else els.cardCount.textContent = `${count.toLocaleString('en-US')} ${what} to match.`;
  els.startBtn.disabled = settings.players.length === 0 || count < settings.pairs * 2;

  els.resumeBtn.hidden = !(state.game && !state.game.over);
}

els.addPlayerForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = els.newPlayer.value.trim();
  if (!name) return;
  state.settings.players.push(name);
  els.newPlayer.value = '';
  save();
  renderSetup();
});

for (const b of $$('[data-content]')) {
  b.addEventListener('click', () => {
    state.settings.content = b.dataset.content;
    save();
    renderSetup();
  });
}

els.howBtn.addEventListener('click', () => els.howDialog.showModal());
els.startBtn.addEventListener('click', startGame);
els.resumeBtn.addEventListener('click', () => {
  if (state.game.phase === 'done') fetchBoardClips(state.game.board);
  show(els.playScreen);
  renderPlay();
});

// ---- Game ----

// The card picked first, waiting for its partner: { side: 'artist' | 'title', pair }.
let selected = null;
// The pair matched by the last tap, which pops into place once.
let justMatched = null;

function startGame() {
  const { settings } = state;
  state.game = {
    content: settings.content,
    decades: [...settings.decades],
    pairs: settings.pairs,
    target: settings.boards,
    players: settings.players.map((name) => ({ name, score: 0, misses: 0, perfect: 0 })),
    used: [],
    turn: 0,
    round: 1,
    board: null,
    phase: 'play',
    over: false,
  };
  dealBoard(state.game);
  selected = null;
  save();
  show(els.playScreen);
  renderPlay();
}

const matchedCount = (board) => board.matched.filter((m) => m >= 0).length;
const boardPoints = (board) => {
  const pts = Math.max(0, matchedCount(board) * POINTS.match - board.misses * POINTS.wrong);
  const done = matchedCount(board) === board.cards.length;
  return pts + (done && board.misses === 0 ? POINTS.perfect : 0);
};

function renderPlay() {
  const game = state.game;
  const board = game.board;
  const multi = game.players.length > 1;
  const done = game.phase === 'done';

  els.roundLabel.textContent = `Board ${game.round} of ${game.target}`;

  els.scoreboard.hidden = !multi;
  els.scoreboard.replaceChildren(...game.players.map((p, i) => {
    const li = document.createElement('li');
    if (i === game.turn) li.className = 'current';
    const name = document.createElement('span');
    name.textContent = p.name;
    const pts = document.createElement('span');
    pts.className = 'pts';
    // The player at the board sees their score go up as they match.
    pts.textContent = i === game.turn && !done ? p.score + boardPoints(board) : p.score;
    li.append(name, pts);
    return li;
  }));

  els.turnLabel.textContent = multi ? `${game.players[game.turn].name}'s turn` : 'Match each artist to their hit';
  const left = board.cards.length - matchedCount(board);
  const canListen = board.cards.some((i) => CARDS[i].id);
  els.boardScore.textContent = done
    ? `${boardPoints(board)} points this board${canListen ? ' · tap a song to hear it' : ''}`
    : `${boardPoints(board)} points · ${left} to go${board.misses ? ` · ${board.misses} wrong` : ''}`;
  els.titleHead.textContent = { songs: 'Song', albums: 'Album', both: 'Song or album' }[game.content];

  renderBoard();

  els.resultLabel.hidden = !done;
  if (done) {
    const perfect = board.misses === 0;
    els.resultLabel.textContent = perfect
      ? `Perfect board! +${POINTS.perfect} bonus`
      : `Board cleared with ${board.misses} wrong ${board.misses === 1 ? 'guess' : 'guesses'}`;
    els.resultLabel.className = `result ${perfect ? 'good' : ''}`;
  }

  els.nextBtn.hidden = !done;
  els.nextBtn.textContent = isGameOver()
    ? (multi ? 'See the winner' : 'See your score')
    : (multi ? `Next: ${game.players[(game.turn + 1) % game.players.length].name}'s board` : 'Next board');
}

function renderBoard() {
  const game = state.game;
  const board = game.board;
  const both = game.content === 'both';
  const cells = [];

  board.cards.forEach((artistCard, row) => {
    // Artist of pair `row`
    cells.push(cardButton('artist', row, board.matched[row], () => {
      const name = document.createElement('span');
      name.className = 'artist-name';
      name.textContent = CARDS[artistCard].artist;
      return [name];
    }));

    // Whichever title currently sits in this row
    const pair = board.titles[row];
    const titleCard = board.cards[pair];
    const c = CARDS[titleCard];
    const tile = cardButton('title', pair, board.matched[pair], (matched) => {
      const parts = [];
      const title = document.createElement('span');
      title.className = `title-name ${c.kind}`;
      title.textContent = c.kind === 'song' ? `“${c.title}”` : c.title;
      parts.push(title);
      if (both || matched) {
        const tag = document.createElement('span');
        tag.className = 'tag';
        tag.textContent = [both ? (c.kind === 'song' ? 'Song' : 'Album') : '', matched ? c.year : ''].filter(Boolean).join(' · ');
        parts.push(tag);
      }
      return parts;
    });
    // Once the board is cleared, songs with a clip on Apple Music can be played.
    if (game.phase === 'done' && c.id) makePlayable(tile, titleCard);
    cells.push(tile);
  });

  els.board.style.setProperty('--rows', board.cards.length);
  els.board.replaceChildren(...cells);
  justMatched = null;
}

// One card on the board. Matched cards share a colour with their partner.
function cardButton(side, pair, matchOrder, content) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `tile ${side}`;
  b.dataset.side = side;
  b.dataset.pair = pair;
  b.style.viewTransitionName = `${side}-${pair}`;
  const matched = matchOrder >= 0;
  if (matched) {
    b.classList.add('matched', `c${matchOrder % 8}`);
    if (pair === justMatched) b.classList.add('just');
    b.disabled = true;
  } else {
    const isSelected = selected && selected.side === side && selected.pair === pair;
    b.setAttribute('aria-pressed', String(Boolean(isSelected)));
    b.addEventListener('click', () => tapCard(side, pair));
  }
  b.append(...content(matched));
  return b;
}

function tapCard(side, pair) {
  const game = state.game;
  if (game.phase !== 'play') return;

  // First card, a change of mind on the same side, or tapping it again to let go.
  if (!selected || selected.side === side) {
    selected = selected && selected.pair === pair && selected.side === side ? null : { side, pair };
    renderBoard();
    return;
  }

  const board = game.board;
  const other = selected;
  selected = null;

  if (other.pair === pair) {
    board.matched[pair] = matchedCount(board);
    justMatched = pair;
    // Slide the title into the row beside its artist.
    const row = board.titles.indexOf(pair);
    [board.titles[row], board.titles[pair]] = [board.titles[pair], board.titles[row]];
    if (matchedCount(board) === board.cards.length) {
      finishBoard();
      playSound('cleared', board.misses === 0);
    } else {
      playSound('match');
    }
    save();
    withTransition(renderPlay);
    buzz(15);
    return;
  }

  board.misses++;
  playSound('wrong');
  save();
  renderPlay();
  const artistPair = side === 'artist' ? pair : other.pair;
  const titlePair = side === 'title' ? pair : other.pair;
  for (const el of [
    els.board.querySelector(`[data-side="artist"][data-pair="${artistPair}"]`),
    els.board.querySelector(`[data-side="title"][data-pair="${titlePair}"]`),
  ]) {
    el.classList.add('wrong');
    el.addEventListener('animationend', () => el.classList.remove('wrong'), { once: true });
  }
  buzz([30, 40, 30]);
}

function finishBoard() {
  const game = state.game;
  const board = game.board;
  const player = game.players[game.turn];
  player.score += boardPoints(board);
  player.misses += board.misses;
  if (board.misses === 0) player.perfect++;
  game.phase = 'done';
  fetchBoardClips(board);
}

// ---- Sounds ----
// Short tones made on the fly with Web Audio, so there are no files to load
// and they work offline. The audio starts inside a tap, which iOS requires.

let audioCtx = null;

function tone(freq, start, length, { type = 'triangle', volume = 0.18, slideTo } = {}) {
  const t = audioCtx.currentTime + start;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + length);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

const SOUNDS = {
  // A bright two-note "ding-ding" going up
  match: () => {
    tone(659, 0, 0.14);
    tone(988, 0.08, 0.3);
  },
  // A low "bwomp" sliding down
  wrong: () => {
    tone(196, 0, 0.32, { type: 'square', volume: 0.07, slideTo: 98 });
    tone(147, 0.02, 0.3, { type: 'sawtooth', volume: 0.05, slideTo: 73 });
  },
  // A rising arpeggio when the last pair is matched, with a sparkle on top for a perfect board
  cleared: (perfect) => {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.35));
    if (perfect) [1319, 1568, 2093].forEach((f, i) => tone(f, 0.4 + i * 0.07, 0.3, { type: 'sine', volume: 0.1 }));
  },
};

function playSound(name, ...args) {
  if (!state.settings.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    SOUNDS[name](...args);
  } catch { /* no Web Audio; play silently */ }
}

function renderSoundBtn() {
  const on = state.settings.sound;
  els.soundBtn.textContent = on ? '🔊' : '🔇';
  els.soundBtn.setAttribute('aria-label', on ? 'Turn sounds off' : 'Turn sounds on');
}

els.soundBtn.addEventListener('click', () => {
  state.settings.sound = !state.settings.sound;
  save();
  renderSoundBtn();
  playSound('match');
});

// ---- Previews ----
// Once a board is cleared, each song on it can play a 30-second clip from
// Apple. The clip's address comes from the iTunes lookup API, fetched for the
// whole board as soon as it's cleared so a tap can start the music straight
// away (iOS only allows audio to start directly from a tap).

const clips = new Map();     // track id → Promise of the clip's address ('' if none)
const clipReady = new Map(); // track id → the address, once it has arrived
let pendingClip = null;      // card waiting for its clip to arrive

function getClip(id) {
  if (!clips.has(id)) {
    const request = fetch(`https://itunes.apple.com/lookup?country=US&entity=song&id=${id}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data) => {
        const hit = data.results.find((r) => r.kind === 'song') || {};
        clipReady.set(id, hit.previewUrl || '');
        return hit.previewUrl || '';
      });
    request.catch(() => clips.delete(id)); // let a later tap retry
    clips.set(id, request);
  }
  return clips.get(id);
}

function fetchBoardClips(board) {
  for (const i of board.cards) if (CARDS[i].id) getClip(CARDS[i].id).catch(() => {});
}

const playingCard = () => (els.audio.paused ? null : Number(els.audio.dataset.card));

function stopPreview() {
  pendingClip = null;
  els.audio.pause();
  els.audio.removeAttribute('src');
  delete els.audio.dataset.card;
  els.audio.load();
  els.previewNote.textContent = '';
}

function startClip(cardIndex, src) {
  pendingClip = null;
  els.audio.dataset.card = cardIndex;
  els.audio.src = src;
  els.audio.play().catch(() => {
    els.previewNote.textContent = 'Tap the song again to play it.';
    renderBoard();
  });
}

function togglePreview(cardIndex) {
  const c = CARDS[cardIndex];
  els.previewNote.textContent = '';
  if (playingCard() === cardIndex) { els.audio.pause(); return; }
  const known = clipReady.get(c.id);
  if (known) { startClip(cardIndex, known); return; }
  if (known === '') { els.previewNote.textContent = `Apple has no clip of “${c.title}”.`; return; }

  // Not fetched yet: show it loading and play when it arrives.
  els.audio.pause();
  pendingClip = cardIndex;
  renderBoard();
  getClip(c.id).then((src) => {
    if (pendingClip !== cardIndex) return;
    if (src) startClip(cardIndex, src);
    else { pendingClip = null; els.previewNote.textContent = `Apple has no clip of “${c.title}”.`; renderBoard(); }
  }).catch(() => {
    if (pendingClip !== cardIndex) return;
    pendingClip = null;
    els.previewNote.textContent = 'Couldn\'t load the song. Check your connection and try again.';
    renderBoard();
  });
}

// Turns a cleared song card into a play button, showing ▶, ❚❚ or … for its clip.
function makePlayable(tile, cardIndex) {
  const c = CARDS[cardIndex];
  const now = playingCard() === cardIndex ? 'playing' : pendingClip === cardIndex ? 'loading' : 'stopped';
  tile.disabled = false;
  tile.classList.add('playable', now);
  tile.setAttribute('aria-label', `${now === 'playing' ? 'Pause' : 'Play'} “${c.title}” by ${c.artist}`);
  const icon = document.createElement('span');
  icon.className = 'play-icon';
  icon.setAttribute('aria-hidden', 'true');
  tile.append(icon);
  tile.addEventListener('click', () => togglePreview(cardIndex));
}

els.audio.addEventListener('play', () => {
  const c = CARDS[Number(els.audio.dataset.card)];
  if (c && 'mediaSession' in navigator && window.MediaMetadata) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: c.title, artist: c.artist, album: 'Mix & Match' });
  }
});
for (const type of ['playing', 'pause', 'ended']) {
  els.audio.addEventListener(type, () => { if (state.game && state.game.phase === 'done') renderBoard(); });
}
els.audio.addEventListener('error', () => {
  if (!els.audio.getAttribute('src')) return;
  els.previewNote.textContent = 'Couldn\'t play that clip.';
  renderBoard();
});

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// Animate cards to their new places where the browser can.
function withTransition(update) {
  if (!document.startViewTransition || reducedMotion.matches) { update(); return; }
  // A quick second match skips the first slide; that's fine, the board still updates.
  document.startViewTransition(update).ready.catch(() => {});
}

function buzz(pattern) {
  if (navigator.vibrate) navigator.vibrate(pattern);
}

function isGameOver() {
  const game = state.game;
  return game.round >= game.target && game.turn === game.players.length - 1;
}

els.nextBtn.addEventListener('click', () => {
  const game = state.game;
  stopPreview();
  if (isGameOver()) {
    game.over = true;
    save();
    renderWin();
    return;
  }
  game.turn = (game.turn + 1) % game.players.length;
  if (game.turn === 0) game.round++;
  dealBoard(game);
  selected = null;
  save();
  renderPlay();
  window.scrollTo(0, 0);
});

els.quitBtn.addEventListener('click', () => els.confirmDialog.showModal());
els.confirmDialog.addEventListener('close', () => {
  if (els.confirmDialog.returnValue !== 'ok') return;
  stopPreview();
  state.game = null;
  save();
  renderSetup();
  show(els.setupScreen);
});

// ---- Winner ----

function renderWin() {
  const game = state.game;
  const ranked = [...game.players].sort((a, b) => b.score - a.score);
  const best = ranked[0].score;
  const winners = ranked.filter((p) => p.score === best).map((p) => p.name);
  const unit = (n) => (n === 1 ? 'point' : 'points');
  const multi = game.players.length > 1;
  const perfectNote = (p) => (p.perfect ? ` · ${p.perfect} perfect` : '');

  els.winnerName.textContent = !multi ? 'Game over!' : winners.length > 1 ? `It's a tie!` : `${winners[0]} wins!`;
  els.winnerNote.textContent = winners.length > 1 ? `${winners.join(' & ')} with ${best} ${unit(best)}` : `${best} ${unit(best)}`;
  els.standings.replaceChildren(...ranked.map((p) => {
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = p.name;
    const pts = document.createElement('span');
    pts.className = 'pts';
    pts.textContent = `${p.score} ${unit(p.score)}`;
    const missed = document.createElement('span');
    missed.className = 'missed';
    missed.textContent = `${p.misses} wrong${perfectNote(p)}`;
    const right = document.createElement('span');
    right.className = 'standing-scores';
    right.append(pts, missed);
    li.append(name, right);
    return li;
  }));
  show(els.winScreen);
}

els.againBtn.addEventListener('click', startGame);
els.newGameBtn.addEventListener('click', () => {
  state.game = null;
  save();
  renderSetup();
  show(els.setupScreen);
});

// ---- Start up ----

renderSetup();
renderSoundBtn();
if (state.game && state.game.over) renderWin();
else show(els.setupScreen);

// ---- Offline support ----

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => { /* offline caching unavailable */ });
  });
}
