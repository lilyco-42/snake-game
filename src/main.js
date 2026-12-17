(function () {
  'use strict';

  const core = window.SnakeCore;
  const COLS = core.DEFAULT_COLS;
  const ROWS = core.DEFAULT_ROWS;
  const STORAGE_BEST = 'snake.best.v1';
  const STORAGE_SOUND = 'snake.sound.v1';

  const canvas = document.getElementById('board');
  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlayTitle');
  const overlayText = document.getElementById('overlayText');
  const overlayBtn = document.getElementById('overlayBtn');
  const scoreEl = document.getElementById('score');
  const bestEl = document.getElementById('best');
  const levelEl = document.getElementById('level');
  const soundBtn = document.getElementById('soundBtn');

  const game = core.createGame({ cols: COLS, rows: ROWS });

  let phase = 'ready'; // ready | running | paused | over | won
  let best = readBest();
  let soundOn = readSound();
  let cell = 24;
  let viewSize = 480;
  let acc = 0;
  let last = performance.now();

  // ---------------------------------------------------------------------------
  // Sound (tiny WebAudio synth, created lazily after a user gesture)
  // ---------------------------------------------------------------------------
  let audioCtx = null;

  function ensureAudio() {
    if (!soundOn) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) {
      try {
        audioCtx = new AC();
      } catch (err) {
        return null;
      }
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function beep(freq, duration, type, offset) {
    const ac = ensureAudio();
    if (!ac) return;
    const t0 = ac.currentTime + (offset || 0);
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.07, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function playEat() {
    beep(660, 0.07, 'triangle', 0);
    beep(880, 0.06, 'triangle', 0.05);
  }

  function playDie() {
    beep(220, 0.16, 'sawtooth', 0);
    beep(140, 0.26, 'sawtooth', 0.11);
  }

  function playWin() {
    [523, 659, 784, 1047].forEach(function (freq, i) {
      beep(freq, 0.12, 'triangle', i * 0.1);
    });
  }

  // ---------------------------------------------------------------------------
  // Persistence
  // ---------------------------------------------------------------------------
  function readBest() {
    try {
      const value = parseInt(window.localStorage.getItem(STORAGE_BEST) || '0', 10);
      return Number.isFinite(value) && value > 0 ? value : 0;
    } catch (err) {
      return 0;
    }
  }

  function writeBest(value) {
    try {
      window.localStorage.setItem(STORAGE_BEST, String(value));
    } catch (err) {
      /* storage unavailable: keep in-memory best */
    }
  }

  function readSound() {
    try {
      return window.localStorage.getItem(STORAGE_SOUND) !== 'off';
    } catch (err) {
      return true;
    }
  }

  // ---------------------------------------------------------------------------
  // Layout
  // ---------------------------------------------------------------------------
  function resize() {
    const rect = canvas.getBoundingClientRect();
    const size = Math.max(200, Math.min(rect.width || 480, 560));
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    viewSize = size;
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cell = size / COLS;
  }

  function roundedRectPath(x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------
  function drawFood(time) {
    const cx = (game.food.x + 0.5) * cell;
    const cy = (game.food.y + 0.5) * cell;
    const pulse = 1 + 0.08 * Math.sin(time / 220);
    const r = cell * 0.31 * pulse;

    ctx.save();
    ctx.shadowColor = 'rgba(244, 63, 94, 0.85)';
    ctx.shadowBlur = cell * 0.7;
    const grad = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.15, cx, cy, r);
    grad.addColorStop(0, '#fda4af');
    grad.addColorStop(0.45, '#fb7185');
    grad.addColorStop(1, '#e11d48');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.ellipse(cx + r * 0.35, cy - r * 0.85, r * 0.35, r * 0.18, -0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawEyes(head) {
    const cx = (head.x + 0.5) * cell;
    const cy = (head.y + 0.5) * cell;
    const dx = game.dir.x;
    const dy = game.dir.y;
    const px = -dy;
    const py = dx;
    const forward = cell * 0.16;
    const side = cell * 0.17;
    const eyeR = Math.max(1.2, cell * 0.09);
    const pupilR = Math.max(0.7, cell * 0.045);

    for (let s = -1; s <= 1; s += 2) {
      const ex = cx + dx * forward + px * side * s;
      const ey = cy + dy * forward + py * side * s;
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(ex, ey, eyeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(ex + dx * eyeR * 0.35, ey + dy * eyeR * 0.35, pupilR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawSnake() {
    const len = game.snake.length;
    for (let i = len - 1; i >= 0; i -= 1) {
      const seg = game.snake[i];
      const t = len === 1 ? 0 : i / (len - 1);
      const pad = cell * (i === 0 ? 0.07 : 0.13);
      const x = seg.x * cell + pad;
      const y = seg.y * cell + pad;
      const size = cell - pad * 2;
      const hue = 162 + t * 26;
      const light = 62 - t * 14 + (i === 0 ? 4 : 0);

      ctx.save();
      if (i === 0) {
        ctx.shadowColor = 'rgba(52, 211, 153, 0.8)';
        ctx.shadowBlur = cell * 0.8;
      } else if (i < 4) {
        ctx.shadowColor = 'rgba(52, 211, 153, 0.35)';
        ctx.shadowBlur = cell * 0.4;
      }
      ctx.fillStyle = 'hsl(' + hue + ' 85% ' + light + '%)';
      roundedRectPath(x, y, size, size, size * (i === 0 ? 0.34 : 0.3));
      ctx.fill();
      ctx.restore();

      if (i === 0) drawEyes(seg);
    }
  }

  function render(time) {
    const s = viewSize;
    ctx.clearRect(0, 0, s, s);

    const bg = ctx.createLinearGradient(0, 0, s, s);
    bg.addColorStop(0, '#0b1324');
    bg.addColorStop(1, '#0a1a1c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, s, s);

    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        if ((x + y) % 2 === 0) {
          ctx.fillStyle = 'rgba(148, 163, 184, 0.045)';
          ctx.fillRect(x * cell, y * cell, cell + 0.5, cell + 0.5);
        }
      }
    }

    ctx.strokeStyle = 'rgba(52, 211, 153, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, s - 1, s - 1);

    if (game.food) drawFood(time);
    drawSnake();
  }

  // ---------------------------------------------------------------------------
  // Game flow / UI state
  // ---------------------------------------------------------------------------
  function syncHud() {
    if (game.score > best) {
      best = game.score;
      writeBest(best);
    }
    scoreEl.textContent = String(game.score);
    bestEl.textContent = String(best);
    levelEl.textContent = String(core.levelOf(game));
  }

  function syncOverlay() {
    if (phase === 'running') {
      overlay.classList.add('hidden');
      return;
    }
    overlay.classList.remove('hidden');
    overlay.dataset.phase = phase;

    if (phase === 'ready') {
      overlayTitle.textContent = '贪吃蛇';
      overlayText.textContent = '吃掉果实，别撞墙，也别咬到自己。';
      overlayBtn.textContent = '开始游戏';
    } else if (phase === 'paused') {
      overlayTitle.textContent = '已暂停';
      overlayText.textContent = '按空格或点击继续。';
      overlayBtn.textContent = '继续';
    } else if (phase === 'over') {
      overlayTitle.textContent = '游戏结束';
      overlayText.textContent = '本局得分 ' + game.score + ' · 历史最高 ' + best;
      overlayBtn.textContent = '再来一局';
    } else if (phase === 'won') {
      overlayTitle.textContent = '你赢了！';
      overlayText.textContent = '填满整个棋盘！最终得分 ' + game.score;
      overlayBtn.textContent = '再来一局';
    }
  }

  function syncSoundBtn() {
    soundBtn.textContent = soundOn ? '🔊' : '🔇';
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    soundBtn.title = soundOn ? '关闭声音' : '开启声音';
  }

  function startGame() {
    core.reset(game);
    phase = 'running';
    acc = 0;
    ensureAudio();
    syncHud();
    syncOverlay();
  }

  function pauseGame() {
    if (phase !== 'running') return;
    phase = 'paused';
    syncOverlay();
  }

  function resumeGame() {
    if (phase !== 'paused') return;
    phase = 'running';
    acc = 0;
    syncOverlay();
  }

  function primaryAction() {
    if (phase === 'ready' || phase === 'over' || phase === 'won') {
      startGame();
    } else if (phase === 'paused') {
      resumeGame();
    } else if (phase === 'running') {
      pauseGame();
    }
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------
  const KEY_DIRS = {
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right',
    w: 'up',
    s: 'down',
    a: 'left',
    d: 'right',
    W: 'up',
    S: 'down',
    A: 'left',
    D: 'right',
  };

  function handleDirection(dir) {
    if (phase === 'ready') startGame();
    if (phase === 'running') core.queueDirection(game, dir);
  }

  window.addEventListener('keydown', function (e) {
    const dir = KEY_DIRS[e.key];
    if (dir) {
      e.preventDefault();
      handleDirection(dir);
      return;
    }
    if (e.key === ' ' || e.key === 'Enter') {
      if (e.target && e.target.tagName === 'BUTTON') return; // native click handles it
      e.preventDefault();
      primaryAction();
      return;
    }
    if (e.key === 'p' || e.key === 'P') {
      e.preventDefault();
      if (phase === 'running') pauseGame();
      else if (phase === 'paused') resumeGame();
      return;
    }
    if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      startGame();
    }
  });

  overlayBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    primaryAction();
  });

  overlay.addEventListener('click', function (e) {
    if (e.target === overlay) primaryAction();
  });

  document.querySelectorAll('[data-dir]').forEach(function (btn) {
    btn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      handleDirection(btn.dataset.dir);
    });
  });

  let touchStart = null;
  canvas.addEventListener(
    'touchstart',
    function (e) {
      const t = e.changedTouches[0];
      touchStart = { x: t.clientX, y: t.clientY };
    },
    { passive: true }
  );

  canvas.addEventListener(
    'touchend',
    function (e) {
      if (!touchStart) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - touchStart.x;
      const dy = t.clientY - touchStart.y;
      touchStart = null;
      if (Math.hypot(dx, dy) < 24) return;
      const dir =
        Math.abs(dx) > Math.abs(dy)
          ? dx > 0
            ? 'right'
            : 'left'
          : dy > 0
            ? 'down'
            : 'up';
      handleDirection(dir);
    },
    { passive: true }
  );

  soundBtn.addEventListener('click', function () {
    soundOn = !soundOn;
    try {
      window.localStorage.setItem(STORAGE_SOUND, soundOn ? 'on' : 'off');
    } catch (err) {
      /* ignore */
    }
    syncSoundBtn();
    if (soundOn) {
      ensureAudio();
      beep(660, 0.06, 'triangle', 0);
    }
  });

  // ---------------------------------------------------------------------------
  // Main loop
  // ---------------------------------------------------------------------------
  function frame(now) {
    const dt = Math.min(120, Math.max(0, now - last));
    last = now;

    if (phase === 'running') {
      acc += dt;
      let guard = 0;
      while (phase === 'running' && acc >= core.tickInterval(game) && guard < 8) {
        acc -= core.tickInterval(game);
        guard += 1;
        const prevScore = game.score;
        core.step(game);
        if (game.score > prevScore) {
          playEat();
          syncHud();
        }
        if (!game.alive) {
          phase = game.won ? 'won' : 'over';
          if (game.won) playWin();
          else playDie();
          syncHud();
          syncOverlay();
        }
      }
      if (phase !== 'running') acc = 0;
    } else {
      acc = 0;
    }

    render(now);
    window.requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------------------
  // Boot
  // ---------------------------------------------------------------------------
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(resize).observe(canvas);
  }
  window.addEventListener('resize', resize);

  resize();
  syncHud();
  syncOverlay();
  syncSoundBtn();
  window.requestAnimationFrame(frame);
})();
