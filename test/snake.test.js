'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../src/snake.js');

function fixedRng(value) {
  return function () {
    return value;
  };
}

test('createGame sets up a valid initial state', function () {
  const game = core.createGame({ cols: 10, rows: 10, rng: fixedRng(0) });

  assert.equal(game.snake.length, 3);
  assert.equal(game.alive, true);
  assert.equal(game.won, false);
  assert.equal(game.score, 0);
  assert.deepEqual(game.dir, { x: 1, y: 0 });
  assert.ok(game.food);
  assert.ok(game.food.x >= 0 && game.food.x < 10);
  assert.ok(game.food.y >= 0 && game.food.y < 10);
  for (const seg of game.snake) {
    assert.ok(!(seg.x === game.food.x && seg.y === game.food.y), 'food must not spawn on the snake');
  }
});

test('createGame validates board dimensions', function () {
  assert.throws(function () { core.createGame({ cols: 2, rows: 5 }); }, RangeError);
  assert.throws(function () { core.createGame({ cols: 5, rows: 0 }); }, RangeError);
  assert.throws(function () { core.createGame({ cols: 5.5, rows: 5 }); }, RangeError);
});

test('step moves the snake forward by one cell', function () {
  const game = core.createGame({ cols: 10, rows: 10, rng: fixedRng(0) });
  const head = game.snake[0];
  const tail = game.snake[game.snake.length - 1];

  core.step(game);

  assert.equal(game.alive, true);
  assert.deepEqual(game.snake[0], { x: head.x + 1, y: head.y });
  assert.equal(game.snake.length, 3);
  assert.notDeepEqual(game.snake[game.snake.length - 1], tail);
});

test('queueDirection rejects reversals and no-ops', function () {
  const game = core.createGame({ cols: 10, rows: 10, rng: fixedRng(0) });
  // Moving right -> left is a reversal.
  assert.equal(core.queueDirection(game, 'left'), false);
  assert.equal(core.queueDirection(game, core.DIRECTIONS.left), false);
  // Same direction is a no-op.
  assert.equal(core.queueDirection(game, 'right'), false);
  // Diagonal / zero / invalid vectors are rejected.
  assert.equal(core.queueDirection(game, { x: 1, y: 1 }), false);
  assert.equal(core.queueDirection(game, { x: 0, y: 0 }), false);
  assert.equal(core.queueDirection(game, 'nope'), false);
  // Perpendicular turn is accepted and applied on the next step.
  assert.equal(core.queueDirection(game, 'up'), true);
  assert.deepEqual(game.dir, { x: 1, y: 0 }, 'direction must not change before step');
  core.step(game);
  assert.deepEqual(game.dir, { x: 0, y: -1 });
});

test('pending direction cannot be reversed before the tick', function () {
  const game = core.createGame({ cols: 10, rows: 10, rng: fixedRng(0) });
  assert.equal(core.queueDirection(game, 'up'), true);
  assert.equal(core.queueDirection(game, 'down'), false);
  assert.equal(core.queueDirection(game, 'left'), false, 'cannot reverse into the body');
});

test('eating grows the snake, awards points and respawns food off the snake', function () {
  const game = core.createGame({ cols: 10, rows: 10, rng: fixedRng(0) });
  const head = game.snake[0];
  game.food = { x: head.x + 1, y: head.y };

  core.step(game);

  assert.equal(game.score, core.FOOD_SCORE);
  assert.equal(game.snake.length, 4);
  assert.ok(game.food);
  const occupied = new Set(game.snake.map(function (c) { return c.x + ',' + c.y; }));
  assert.ok(!occupied.has(game.food.x + ',' + game.food.y));
});

test('hitting a wall ends the game', function () {
  const game = core.createGame({ cols: 5, rows: 5, rng: fixedRng(0) });
  game.snake = [
    { x: 4, y: 2 },
    { x: 3, y: 2 },
    { x: 2, y: 2 },
  ];
  game.dir = { x: 1, y: 0 };
  game.food = { x: 0, y: 0 };

  core.step(game);

  assert.equal(game.alive, false);
  assert.equal(game.won, false);
});

test('hitting the body ends the game', function () {
  const game = core.createGame({ cols: 10, rows: 10, rng: fixedRng(0) });
  // Head at (2,2) moving down into body cell (2,3).
  game.snake = [
    { x: 2, y: 2 },
    { x: 3, y: 2 },
    { x: 3, y: 3 },
    { x: 2, y: 3 },
    { x: 1, y: 3 },
  ];
  game.dir = { x: 0, y: 1 };
  game.food = { x: 8, y: 8 };

  core.step(game);

  assert.equal(game.alive, false);
});

test('moving into the cell vacated by the tail is allowed', function () {
  const game = core.createGame({ cols: 10, rows: 10, rng: fixedRng(0) });
  // A 2x2 loop: head at (1,1) moving down into the current tail cell (1,2).
  game.snake = [
    { x: 1, y: 1 },
    { x: 2, y: 1 },
    { x: 2, y: 2 },
    { x: 1, y: 2 },
  ];
  game.dir = { x: 0, y: 1 };
  game.food = { x: 8, y: 8 };

  core.step(game);

  assert.equal(game.alive, true);
  assert.equal(game.snake.length, 4);
  assert.deepEqual(game.snake[0], { x: 1, y: 2 });
});

test('filling the board wins the game', function () {
  const game = core.createGame({ cols: 4, rows: 3, rng: fixedRng(0) });
  // Snake covers every cell except (0,0), which holds the food.
  game.snake = [
    { x: 0, y: 1 },
    { x: 0, y: 2 },
    { x: 1, y: 2 },
    { x: 1, y: 1 },
    { x: 1, y: 0 },
    { x: 2, y: 0 },
    { x: 2, y: 1 },
    { x: 2, y: 2 },
    { x: 3, y: 2 },
    { x: 3, y: 1 },
    { x: 3, y: 0 },
  ];
  game.dir = { x: 0, y: -1 };
  game.food = { x: 0, y: 0 };

  core.step(game);

  assert.equal(game.won, true);
  assert.equal(game.alive, false);
  assert.equal(game.food, null);
  assert.equal(game.snake.length, 12);
});

test('step is a no-op after the game is over', function () {
  const game = core.createGame({ cols: 5, rows: 5, rng: fixedRng(0) });
  game.snake = [
    { x: 4, y: 2 },
    { x: 3, y: 2 },
    { x: 2, y: 2 },
  ];
  game.dir = { x: 1, y: 0 };
  game.food = { x: 0, y: 0 };
  core.step(game);
  const snapshot = JSON.stringify(game.snake);

  core.step(game);

  assert.equal(game.alive, false);
  assert.equal(JSON.stringify(game.snake), snapshot);
});

test('level and tick interval speed up and clamp at the minimum', function () {
  const game = core.createGame({ cols: 20, rows: 20, rng: fixedRng(0) });
  assert.equal(core.levelOf(game), 1);
  assert.equal(core.tickInterval(game), core.BASE_INTERVAL);

  game.score = 50;
  assert.equal(core.levelOf(game), 2);
  assert.ok(core.tickInterval(game) < core.BASE_INTERVAL);

  game.score = 100000;
  assert.equal(core.tickInterval(game), core.MIN_INTERVAL);
});

test('reset restores a fresh game after game over', function () {
  const game = core.createGame({ cols: 6, rows: 6, rng: fixedRng(0) });
  game.score = 120;
  game.alive = false;
  game.won = true;

  core.reset(game);

  assert.equal(game.score, 0);
  assert.equal(game.alive, true);
  assert.equal(game.won, false);
  assert.equal(game.snake.length, 3);
  assert.deepEqual(game.dir, { x: 1, y: 0 });
  assert.ok(game.food);
});
