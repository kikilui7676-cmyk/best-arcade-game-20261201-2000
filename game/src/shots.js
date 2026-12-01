// Staged scenes for STARFORGE SALVAGE screenshots.
// One clear job: build a fixed, lively frame of the game for each screenshot
// the maker hands in — title, mid-wave action, boss fight, game over — from a
// seed, so the same URL always stages the same scene. The scenes are the
// game's own simulation, driven by its autopilot; nothing is drawn by hand.
//
//   ?shot=start&seed=1   title screen over a live attract-mode field
//   ?shot=play&seed=1    wave 3, mid-fight, combo running
//   ?shot=boss&seed=1    wave 5, the Dreadnought with its turrets firing
//   ?shot=end&seed=1     game over with a final score and run stats

import { VIEW_H, VIEW_W } from './config.js';
import { createBoss, createEnemy, createPowerup, createShard } from './entities.js';
import { createWorld, updateWorld } from './world.js';

const STEP = 1 / 60;

// A dummy input snapshot: the staged worlds run on autopilot, which ignores
// real keys and flies the ship itself.
const DUMMY_INPUT = {
  moveVector: () => ({ x: 0, y: 0 }),
  mouseX: 640,
  mouseY: 360,
  mouseDown: false,
  down: () => false,
  wasPressed: () => false,
  wasClicked: () => false,
  endFrame: () => {},
};

// Run the world's real update for `seconds` of simulated time, so the staged
// frame is the simulation's own doing — particles mid-flight, bullets in the
// air, the autopilot already flying.
function settle(world, seconds) {
  const ticks = Math.round(seconds / STEP);
  for (let i = 0; i < ticks; i++) updateWorld(world, DUMMY_INPUT, null, STEP);
}

function scatterShards(world, count, cx, cy, spread) {
  for (let i = 0; i < count; i++) {
    const s = createShard(
      cx + world.rng.range(-spread, spread),
      cy + world.rng.range(-spread, spread),
      world.rng.range(-40, 40),
      world.rng.range(-40, 40),
      world.rng,
    );
    world.shards.push(s);
  }
}

// Stage a wave-3 firefight: a mixed roster already on the field, shards in
// the air, the player mid-combo with a spread shot running.
export function stagePlay(seed) {
  const world = createWorld(seed);
  world.state = 'playing';
  world.autopilot = true;
  world.attract = false; // staged action: never fall back to the title demo
  world.score = 12450;
  world.combo = 19;
  world.mult = 3;
  world.comboTimer = 2.8;
  world.wave = 3;
  world.waveState = 'active';
  world.spawnQueue = ['mite', 'weaver', 'mite', 'splitter'];
  world.spawnTimer = 0.6;
  world.player.lives = 3;
  world.player.shield = 1;
  world.player.nova = 2;
  world.player.forge = 27;
  world.powerTimers = { spread: 12.4 };
  const spots = [
    ['mite', 300, 220], ['mite', 980, 200], ['weaver', 640, 170],
    ['splitter', 420, 300], ['weaver', 880, 330], ['mite', 1120, 420],
  ];
  for (const [type, x, y] of spots) world.enemies.push(createEnemy(type, x, y, 3, world.rng));
  for (let i = 0; i < 4; i++) {
    const a = world.asteroids[i];
    if (a) { a.x = [250, 700, 1050, 520][i]; a.y = [420, 500, 300, 180][i]; }
  }
  scatterShards(world, 9, 640, 420, 260);
  world.powerups.push(createPowerup('rapid', 980, 480, world.rng));
  world.player.x = 640;
  world.player.y = 480;
  world.player.angle = -0.5;
  // A few bullets already in flight so the frame reads as mid-action.
  for (let i = 0; i < 3; i++) {
    world.bullets.push({
      kind: 'bullet', x: 640 + i * 46, y: 452 - i * 26,
      vx: 480, vy: -300, radius: 4, damage: 1, friendly: true, life: 1.2,
    });
  }
  world.orbs.push({
    kind: 'orb', x: 700, y: 260, vx: -60, vy: 170, radius: 7,
    damage: 1, friendly: false, life: 4,
  });
  settle(world, 0.5);
  return world;
}

// Stage the wave-5 boss fight: the Dreadnought centre-top, turrets mid-burst,
// mites closing in, the player dodging low with one life left.
export function stageBoss(seed) {
  const world = createWorld(seed);
  world.state = 'playing';
  world.autopilot = true;
  world.attract = false; // staged action: never fall back to the title demo
  world.score = 48200;
  world.combo = 11;
  world.mult = 2;
  world.comboTimer = 2.1;
  world.wave = 5;
  world.waveState = 'active';
  world.spawnQueue = [];
  world.boss = createBoss(5, world.rng);
  world.boss.hp = Math.floor(world.boss.maxHp * 0.55);
  world.boss.turretAngle = 0.8;
  world.boss.fireTimer = 0.4;
  world.enemies.push(createEnemy('mite', 480, 320, 5, world.rng));
  world.enemies.push(createEnemy('mite', 820, 300, 5, world.rng));
  world.enemies.push(createEnemy('stinger', 1080, 200, 5, world.rng));
  world.player.lives = 3;
  world.player.shield = 1;
  world.player.nova = 1;
  world.player.forge = 33;
  world.player.x = 600;
  world.player.y = 540;
  world.player.angle = -1.2;
  scatterShards(world, 12, 640, 320, 320);
  world.powerups.push(createPowerup('shield', 380, 460, world.rng));
  settle(world, 0.5);
  return world;
}

// Stage the game-over screen with a finished run's numbers.
export function stageEnd(seed) {
  const world = createWorld(seed);
  world.state = 'gameover';
  world.autopilot = false;
  world.score = 48320;
  world.wave = 7;
  world.gameOver = {
    score: 48320,
    wave: 7,
    kills: 214,
    shards: 486,
    accuracy: 63,
    best: 48320,
    newBest: true,
  };
  world.hiScore = 48320;
  world.player.lives = 0;
  world.player.alive = false;
  return world;
}

// Stage the title screen: the attract-mode field behind the menu.
export function stageStart(seed) {
  const world = createWorld(seed);
  world.state = 'title';
  world.autopilot = true;
  world.hiScore = 48320;
  return world;
}

export function stageShot(shot, seed) {
  if (shot === 'play') return stagePlay(seed);
  if (shot === 'boss') return stageBoss(seed);
  if (shot === 'end') return stageEnd(seed);
  return stageStart(seed);
}
