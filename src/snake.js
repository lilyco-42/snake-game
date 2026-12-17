/*
 * Pure game logic for Snake. No DOM dependencies.
 * Works as a CommonJS module (Node tests) and as window.SnakeCore (browser).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SnakeCore = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DEFAULT_COLS = 20;
  const DEFAULT_ROWS = 20;
  const FOOD_SCORE = 10;
  const MIN_INTERVAL = 70;
  const BASE_INTERVAL = 160;

  const DIRECTIONS = Object.freeze({
    up: Object.freeze({ x: 0, y: -1 }),
    down: Object.freeze({ x: 0, y: 1 }),
    left: Object.freeze({ x: -1, y: 0 }),
    right: Object.freeze({ x: 1, y: 0 }),
  });

  function isOpposite(a, b) {
    return a.x === -b.x && a.y === -b.y;
  }

  function sameCell(a, b) {
    return a.x === b.x && a.y === b.y;
  }

  function createGame(options) {
    const opts = options || {};
    const cols = opts.cols == null ? DEFAULT_COLS : opts.cols;
    const rows = opts.rows == null ? DEFAULT_ROWS : opts.rows;
    if (!Number.isInteger(cols) || cols < 3) {
      throw new RangeError('cols must be an integer >= 3');
    }
    if (!Number.isInteger(rows) || rows < 1) {
      throw new RangeError('rows must be an integer >= 1');
    }
    const rng = typeof opts.rng === 'function' ? opts.rng : Math.random;
    const state = {
      cols: cols,
      rows: rows,
      rng: rng,
      snake: [],
      dir: DIRECTIONS.right,
      pendingDir: null,
      food: null,
      score: 0,
      tick: 0,
      alive: true,
      won: false,
    };
    reset(state);
    return state;
  }

  function reset(state) {
    const cx = Math.floor(state.cols / 2);
    const cy = Math.floor(state.rows / 2);
    state.snake = [
      { x: cx, y: cy },
      { x: cx - 1, y: cy },
      { x: cx - 2, y: cy },
    ];
    state.dir = { x: 1, y: 0 };
    state.pendingDir = null;
    state.score = 0;
    state.tick = 0;
    state.alive = true;
    state.won = false;
    state.food = spawnFood(state);
    return state;
  }

  function spawnFood(state) {
    const occupied = new Set(state.snake.map(function (c) { return c.x + ',' + c.y; }));
    const free = [];
    for (let y = 0; y < state.rows; y += 1) {
      for (let x = 0; x < state.cols; x += 1) {
        if (!occupied.has(x + ',' + y)) free.push({ x: x, y: y });
      }
    }
    if (free.length === 0) return null;
    const raw = Math.floor(state.rng() * free.length);
    const idx = Math.min(free.length - 1, Math.max(0, raw));
    return free[idx];
  }

  function queueDirection(state, input) {
    const dir = typeof input === 'string' ? DIRECTIONS[input] : input;
    if (!dir || !Number.isInteger(dir.x) || !Number.isInteger(dir.y)) return false;
    if (Math.abs(dir.x) + Math.abs(dir.y) !== 1) return false;
    const base = state.pendingDir || state.dir;
    if (dir.x === base.x && dir.y === base.y) return false;
    if (isOpposite(dir, state.dir) || isOpposite(dir, base)) return false;
    state.pendingDir = { x: dir.x, y: dir.y };
    return true;
  }

  function step(state) {
    if (!state.alive || state.won) return state;
    if (state.pendingDir) {
      state.dir = state.pendingDir;
      state.pendingDir = null;
    }
    const head = state.snake[0];
    const next = { x: head.x + state.dir.x, y: head.y + state.dir.y };

    if (next.x < 0 || next.y < 0 || next.x >= state.cols || next.y >= state.rows) {
      state.alive = false;
      return state;
    }

    const willEat = state.food != null && sameCell(next, state.food);
    // The tail cell is vacated on this step unless the snake is growing.
    const bodyLimit = willEat ? state.snake.length : state.snake.length - 1;
    for (let i = 0; i < bodyLimit; i += 1) {
      if (sameCell(next, state.snake[i])) {
        state.alive = false;
        return state;
      }
    }

    state.snake.unshift(next);
    state.tick += 1;

    if (willEat) {
      state.score += FOOD_SCORE;
      state.food = spawnFood(state);
      if (state.food == null) {
        state.won = true;
        state.alive = false;
      }
    } else {
      state.snake.pop();
    }
    return state;
  }

  function levelOf(state) {
    return Math.floor(state.score / 50) + 1;
  }

  function tickInterval(state) {
    return Math.max(MIN_INTERVAL, BASE_INTERVAL - (levelOf(state) - 1) * 12);
  }

  return {
    DEFAULT_COLS: DEFAULT_COLS,
    DEFAULT_ROWS: DEFAULT_ROWS,
    FOOD_SCORE: FOOD_SCORE,
    MIN_INTERVAL: MIN_INTERVAL,
    BASE_INTERVAL: BASE_INTERVAL,
    DIRECTIONS: DIRECTIONS,
    isOpposite: isOpposite,
    sameCell: sameCell,
    createGame: createGame,
    reset: reset,
    spawnFood: spawnFood,
    queueDirection: queueDirection,
    step: step,
    levelOf: levelOf,
    tickInterval: tickInterval,
  };
});
