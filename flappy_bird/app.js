(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const board = byId('board');
  const result = byId('result');
  const resultButton = byId('result-button');
  const soundButton = byId('sound-button');
  const pauseButton = byId('pause-button');
  const fullButton = byId('fullscreen-button');
  const audio = window.FlightAudio;
  const historyKey = 'pixelArcade.flappyBird.history.v1';
  const muteKey = 'pixelArcade.flappyBird.muted';
  const memory = new Map();
  let storageWritable = true;
  let fullScreenPending = false;

  // Private browsing and storage quotas can disable persistence mid-session.
  function read(key) {
    if (storageWritable) {
      try {
        const value = localStorage.getItem(key);
        memory.set(key, value);
        return value;
      } catch {
        storageWritable = false;
      }
    }
    return memory.get(key) ?? null;
  }

  function write(key, value) {
    memory.set(key, value);
    if (storageWritable) {
      try {
        localStorage.setItem(key, value);
      } catch {
        storageWritable = false;
      }
    }
  }

  const validScore = n => Number.isSafeInteger(n) && n >= 0;
  const digits = n => String(n).padStart(3, '0');

  function readHistory() {
    try {
      const data = JSON.parse(read(historyKey));
      if (data && Array.isArray(data.scores)) {
        return {
          scores: data.scores.filter(validScore).sort((a, b) => b - a).slice(0, 5),
          last: validScore(data.last) ? data.last : null
        };
      }
    } catch {
      // A malformed saved result can be replaced after the next completed round.
    }
    return { scores: [], last: null };
  }

  function finishRound() {
    const history = readHistory();
    const previous = history.last;
    history.scores = [...history.scores, game.score].sort((a, b) => b - a).slice(0, 5);
    history.last = game.score;
    write(historyKey, JSON.stringify(history));
    byId('result-score').textContent = digits(game.score);
    byId('result-best').textContent = digits(history.scores[0]);
    byId('result-last').textContent = previous === null ? '—' : digits(previous);
  }

  function focusBoard() {
    board.focus({ preventScroll: true });
  }

  function showPhase(phase) {
    const paused = phase === 'paused';
    const finished = phase === 'over' || phase === 'congrats';
    board.dataset.phase = phase;
    byId('welcome').hidden = phase !== 'home';
    board.querySelector('.preview-pipes').hidden = phase !== 'home';
    pauseButton.hidden = !paused && phase !== 'playing';
    pauseButton.title = paused ? 'Wznów grę (P)' : 'Pauza (P)';
    pauseButton.setAttribute('aria-label', paused ? 'Wznów grę' : 'Wstrzymaj grę');
    pauseButton.querySelector('use').setAttribute('href', paused ? '#play' : '#pause');
    result.hidden = !paused && !finished;
    if (phase === 'playing') audio.playMusic();
    else audio.stopMusic();

    if (paused || finished) {
      if (finished) finishRound();
      byId('result-title').textContent = paused ? 'Pauza' : phase === 'congrats' ? 'Gratulacje!' : 'Game Over';
      byId('result-scores').hidden = paused;
      result.querySelector('.result-cup').toggleAttribute('hidden', phase !== 'congrats');
      resultButton.querySelector('span').textContent = paused ? 'Wznów grę' : 'Zagraj ponownie';
      if (!document.hidden) resultButton.focus({ preventScroll: true });
    }
  }

  const game = new window.FlightGame(byId('flight'), {
    getBest: () => readHistory().scores[0] ?? 0,
    onScore(score) { byId('live-score').textContent = digits(score); },
    onPhase: showPhase,
    onSound(name) { audio.sound(name); },
    onBoost(label) {
      const boost = byId('boost');
      boost.hidden = !label;
      boost.textContent = label;
    }
  });

  let muted = read(muteKey) === 'true';
  function syncMute() {
    audio.setMuted(muted);
    soundButton.setAttribute('aria-pressed', String(!muted));
    soundButton.title = muted ? 'Włącz dźwięk' : 'Wycisz dźwięk';
    soundButton.querySelector('use').setAttribute('href', muted ? '#mute' : '#sound');
  }
  syncMute();

  function start() {
    game.start();
    focusBoard();
  }

  function togglePause() {
    game.togglePause();
    if (game.phase === 'playing') focusBoard();
  }

  byId('start-button').addEventListener('click', start);
  resultButton.addEventListener('click', () => {
    if (game.phase === 'paused') togglePause();
    else if (game.phase === 'over' || game.phase === 'congrats') start();
  });
  byId('home-button').addEventListener('click', () => {
    game.home();
    showPhase('home');
    byId('start-button').focus({ preventScroll: true });
  });
  pauseButton.addEventListener('click', togglePause);
  soundButton.addEventListener('click', () => {
    muted = !muted;
    write(muteKey, String(muted));
    syncMute();
    if (game.phase === 'playing') focusBoard();
  });

  board.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest('button, a')) return;
    if (!['home', 'playing'].includes(game.phase)) return;
    event.preventDefault();
    if (game.phase === 'home') start();
    else {
      focusBoard();
      game.flap();
    }
  });

  fullButton.hidden = !document.fullscreenEnabled || !board.requestFullscreen;
  function syncFullScreen() {
    const expanded = document.fullscreenElement === board;
    const label = expanded ? 'Zamknij pełny ekran' : 'Pełny ekran';
    fullButton.setAttribute('aria-label', label);
    fullButton.setAttribute('aria-pressed', String(expanded));
    fullButton.title = label;
  }
  fullButton.addEventListener('click', async () => {
    if (fullScreenPending) return;
    fullScreenPending = true;
    try {
      if (document.fullscreenElement === board) await document.exitFullscreen();
      else await board.requestFullscreen();
    } catch {
      // The embedding browser can disallow fullscreen.
    } finally {
      fullScreenPending = false;
      if (game.phase === 'playing') focusBoard();
    }
  });
  document.addEventListener('fullscreenchange', syncFullScreen);
  syncFullScreen();

  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target.closest?.('input, select, textarea, [contenteditable="true"]')) return;
    if (event.code === 'KeyP' && (game.phase === 'playing' || game.phase === 'paused')) {
      event.preventDefault();
      if (!event.repeat) togglePause();
      return;
    }
    if (event.code !== 'Space') return;
    if (event.repeat) {
      event.preventDefault();
      return;
    }
    if (event.target.closest?.('button, a[href]')) return;
    event.preventDefault();
    if (game.phase === 'playing') game.flap();
    else if (game.phase === 'paused') togglePause();
    else if (['home', 'over', 'congrats'].includes(game.phase)) start();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.phase === 'playing') game.togglePause();
  });
  window.addEventListener('storage', event => {
    if (event.key === muteKey || event.key === null) {
      muted = read(muteKey) === 'true';
      syncMute();
    }
  });
})();
