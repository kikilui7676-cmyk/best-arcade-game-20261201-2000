// The simulation for STARFORGE SALVAGE.
// One clear job: everything the game *does* — waves, spawning, movement,
// collisions, scoring, combos, nova blasts, death and game over. It reads an
// input snapshot and a sound bank, and never touches the DOM or the canvas.

import {
  ASTEROIDS,
  BOSS,
  COLORS,
  COMBO,
  DROPS,
  ENEMIES,
  PLAY_BOTTOM,
  PLAY_TOP,
  PLAYER,
  POWERUPS,
  VIEW_H,
  VIEW_W,
  isBossWave,
  waveAsteroids,
  waveBudget,
  waveClearBonus,
  waveScaling,
} from './config.js';
import {
  burst,
  createAsteroid,
  createBoss,
  createBullet,
  createEnemy,
  createFloatText,
  createPlayer,
  createPowerup,
  createShard,
} from './entities.js';
import { makeRng } from './random.js';

const TAU = Math.PI * 2;
const ENEMY_TYPES = Object.keys(ENEMIES);

export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    rng,
    state: 'title',
    time: 0,
    score: 0,
    hiScore: loadHiScore(),
    wave: 0,
    waveState: 'idle', // idle | announce | active | clear
    waveTimer: 0,
    spawnQueue: [],
    spawnTimer: 0,
    player: createPlayer(VIEW_W / 2, VIEW_H / 2 + 80),
    bullets: [],
    orbs: [],
    asteroids: [],
    enemies: [],
    boss: null,
    shards: [],
    powerups: [],
    particles: [],
    floatTexts: [],
    combo: 0,
    comboTimer: 0,
    mult: 1,
    kills: 0,
    shardsCollected: 0,
    shotsFired: 0,
    shotsHit: 0,
    shake: 0,
    hurtFlash: 0,
    banner: null,
    autopilot: false,
    attract: true, // title-screen demo: a game over quietly restarts the demo
    novaFlash: 0,
    gameOver: null, // {score, wave, kills, shards, accuracy}
    powerTimers: {}, // kind -> seconds left
  };
  seedStarfield(world);
  startAttractMode(world);
  return world;
}

function loadHiScore() {
  try {
    return Number(window.localStorage.getItem('starforge-salvage-hiscore') || 0) || 0;
  } catch {
    return 0;
  }
}

function saveHiScore(score) {
  try {
    window.localStorage.setItem('starforge-salvage-hiscore', String(score));
  } catch {
    // storage unavailable (private mode, hosted CSP): the run still counts
  }
}

// The title screen plays itself: a live field drifts behind the menu.
function seedStarfield(world) {
  world.stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [90, 60, 35][layer];
    for (let i = 0; i < count; i++) {
      world.stars.push({
        x: world.rng.range(0, VIEW_W),
        y: world.rng.range(0, VIEW_H),
        layer,
        size: world.rng.range(0.6, 1.8 - layer * 0.3),
        tw: world.rng.range(0, TAU),
      });
    }
  }
}

export function startAttractMode(world) {
  world.state = 'title';
  world.autopilot = true;
  world.attract = true;
  world.score = 0;
  world.wave = 1;
  world.combo = 0;
  world.mult = 1;
  world.bullets.length = 0;
  world.orbs.length = 0;
  world.enemies.length = 0;
  world.boss = null;
  world.shards.length = 0;
  world.powerups.length = 0;
  world.floatTexts.length = 0;
  world.asteroids.length = 0;
  world.player = createPlayer(VIEW_W / 2, VIEW_H / 2 + 80);
  world.player.lives = PLAYER.startLives;
  for (let i = 0; i < 5; i++) spawnAsteroidAwayFromPlayer(world, 'large');
  for (let i = 0; i < 3; i++) spawnAsteroidAwayFromPlayer(world, 'medium');
  world.waveState = 'active';
  world.spawnQueue = buildSpawnQueue(world, 1);
  world.spawnTimer = 1;
}

export function startGame(world, sfx) {
  world.state = 'playing';
  world.autopilot = false;
  world.attract = false;
  world.score = 0;
  world.wave = 0;
  world.combo = 0;
  world.comboTimer = 0;
  world.mult = 1;
  world.kills = 0;
  world.shardsCollected = 0;
  world.shotsFired = 0;
  world.shotsHit = 0;
  world.bullets.length = 0;
  world.orbs.length = 0;
  world.enemies.length = 0;
  world.boss = null;
  world.shards.length = 0;
  world.powerups.length = 0;
  world.floatTexts.length = 0;
  world.asteroids.length = 0;
  world.powerTimers = {};
  world.gameOver = null;
  world.player = createPlayer(VIEW_W / 2, VIEW_H / 2 + 80);
  world.player.nova = 1;
  startWave(world, 1, sfx);
}

export function startWave(world, n, sfx) {
  world.wave = n;
  world.waveState = 'announce';
  world.waveTimer = 1.8;
  world.spawnQueue = buildSpawnQueue(world, n);
  world.spawnTimer = 0.5;
  const bossWave = isBossWave(n);
  world.banner = {
    text: bossWave ? 'WARNING' : `WAVE ${n}`,
    sub: bossWave ? 'DREADNOUGHT APPROACHES' : waveSubtitle(n),
    t: 0,
    dur: 1.8,
    color: bossWave ? COLORS.danger : COLORS.cyan,
  };
  if (bossWave && sfx) sfx.bossWarn();
  // Fresh rocks each wave keep the field dense as the roster grows.
  const target = waveAsteroids(n);
  let guard = 0;
  while (world.asteroids.length < target && guard++ < 20) {
    spawnAsteroidAwayFromPlayer(world, world.rng.pick(['large', 'medium', 'medium']));
  }
}

function waveSubtitle(n) {
  if (n === 1) return 'BLAST ROCKS · GRAB SHARDS · SURVIVE';
  if (n === 2) return 'WEAVERS INBOUND — THEY SHOOT BACK';
  if (n === 3) return 'SPLITTERS BREAK APART — WATCH THE PIECES';
  if (n === 4) return 'SPARKS HUNT YOU — KEEP MOVING';
  if (n === 5) return 'THE DREADNOUGHT IS HERE';
  return 'THE FORGE GROWS HUNGRIER';
}

function buildSpawnQueue(world, wave) {
  const budget = waveBudget(wave);
  const unlocked = ENEMY_TYPES.filter((t) => ENEMIES[t].unlockWave <= wave);
  const queue = [];
  let spent = 0;
  let guard = 0;
  while (spent < budget && guard++ < 60) {
    const type = world.rng.pick(unlocked);
    const cost = ENEMIES[type].cost;
    if (spent + cost > budget + 2) break;
    queue.push(type);
    spent += cost;
  }
  world.rng.shuffle(queue);
  return queue;
}

function spawnAsteroidAwayFromPlayer(world, size) {
  for (let tries = 0; tries < 12; tries++) {
    const x = world.rng.range(40, VIEW_W - 40);
    const y = world.rng.range(PLAY_TOP + 40, PLAY_BOTTOM - 40);
    const dx = x - world.player.x;
    const dy = y - world.player.y;
    if (dx * dx + dy * dy > 220 * 220) {
      world.asteroids.push(createAsteroid(size, x, y, world.rng));
      return;
    }
  }
  world.asteroids.push(createAsteroid(size, world.rng.range(40, VIEW_W - 40), PLAY_TOP + 60, world.rng));
}

function spawnFromQueue(world) {
  const type = world.spawnQueue.shift();
  if (!type) return;
  // Enter from a random edge, away from the player's face.
  const edge = world.rng.int(0, 3);
  let x;
  let y;
  if (edge === 0) { x = world.rng.range(40, VIEW_W - 40); y = PLAY_TOP + 20; }
  else if (edge === 1) { x = world.rng.range(40, VIEW_W - 40); y = PLAY_BOTTOM - 20; }
  else if (edge === 2) { x = 20; y = world.rng.range(PLAY_TOP + 40, PLAY_BOTTOM - 40); }
  else { x = VIEW_W - 20; y = world.rng.range(PLAY_TOP + 40, PLAY_BOTTOM - 40); }
  world.enemies.push(createEnemy(type, x, y, world.wave, world.rng));
}

// ---- scoring ---------------------------------------------------------------

function addScore(world, base, x, y, label) {
  const gained = base * world.mult;
  world.score += gained;
  if (label || gained !== base) {
    world.floatTexts.push(
      createFloatText(x, y, label ? `${label} +${gained}` : `+${gained}`, world.mult > 1 ? COLORS.gold : COLORS.text, world.mult > 1 ? 18 : 14),
    );
  }
}

function chain(world) {
  world.combo += 1;
  world.comboTimer = COMBO.window;
  world.mult = 1 + Math.min(COMBO.maxMult - 1, Math.floor(world.combo / COMBO.perTier));
}

// ---- the per-frame update --------------------------------------------------

export function updateWorld(world, input, sfx, dt) {
  world.time += dt;
  updateStars(world, dt);
  updateParticles(world, dt);
  updateFloatTexts(world, dt);
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 26);
  if (world.hurtFlash > 0) world.hurtFlash = Math.max(0, world.hurtFlash - dt * 2.2);
  if (world.novaFlash > 0) world.novaFlash = Math.max(0, world.novaFlash - dt * 1.6);
  if (world.banner) {
    world.banner.t += dt;
    if (world.banner.t >= world.banner.dur) world.banner = null;
  }
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) {
      world.combo = 0;
      world.mult = 1;
    }
  }
  for (const kind of Object.keys(world.powerTimers)) {
    world.powerTimers[kind] -= dt;
    if (world.powerTimers[kind] <= 0) delete world.powerTimers[kind];
  }

  if (world.state === 'title' || world.autopilot) {
    updateAutopilotWorld(world, sfx, dt);
    return;
  }
  if (world.state !== 'playing') return;

  if (world.player.respawnTimer > 0) {
    world.player.respawnTimer -= dt;
    if (world.player.respawnTimer <= 0 && world.player.lives > 0) {
      world.player = createPlayer(VIEW_W / 2, VIEW_H / 2 + 80);
      world.player.lives = world._livesLeft;
      world.player.nova = world._novaLeft;
      world.player.forge = world._forgeLeft;
      world.player.invuln = PLAYER.respawnInvuln;
      world.player.alive = true;
    }
  }

  updateWaveDirector(world, sfx, dt);
  updatePlayer(world, input, sfx, dt);
  updateBullets(world, dt);
  updateAsteroids(world, dt);
  updateEnemies(world, sfx, dt);
  updateBoss(world, sfx, dt);
  updateShards(world, sfx, dt);
  updatePowerups(world, sfx, dt);
  updateCollisions(world, sfx);
}

function updateStars(world, dt) {
  for (const s of world.stars) {
    s.y += (6 + s.layer * 10) * dt;
    s.tw += dt * 2;
    if (s.y > VIEW_H + 2) {
      s.y = -2;
      s.x = world.rng.range(0, VIEW_W);
    }
  }
}

function updateParticles(world, dt) {
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.985;
    p.vy *= 0.985;
    p.life -= dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
}

function updateFloatTexts(world, dt) {
  for (let i = world.floatTexts.length - 1; i >= 0; i--) {
    const f = world.floatTexts[i];
    f.y -= 34 * dt;
    f.t += dt;
    if (f.t >= f.life) world.floatTexts.splice(i, 1);
  }
}

function updateWaveDirector(world, sfx, dt) {
  if (world.waveState === 'announce') {
    world.waveTimer -= dt;
    if (world.waveTimer <= 0) {
      world.waveState = 'active';
      if (isBossWave(world.wave)) {
        world.boss = createBoss(world.wave, world.rng);
      }
    }
    return;
  }
  if (world.waveState === 'clear') {
    world.waveTimer -= dt;
    if (world.waveTimer <= 0) startWave(world, world.wave + 1, sfx);
    return;
  }
  // active: trickle the queue in, then watch for the clear.
  if (world.spawnQueue.length > 0) {
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0) {
      spawnFromQueue(world);
      if (world.rng.chance(0.25) && world.spawnQueue.length > 0) spawnFromQueue(world);
      world.spawnTimer = Math.max(0.35, 0.85 - world.wave * 0.03);
    }
  } else if (world.enemies.length === 0 && !world.boss) {
    const bonus = waveClearBonus(world.wave);
    world.score += bonus;
    world.banner = { text: 'WAVE CLEAR', sub: `BONUS +${bonus}`, t: 0, dur: 2.2, color: COLORS.ok };
    if (sfx) sfx.waveClear();
    world.waveState = 'clear';
    world.waveTimer = 2.4;
  }
}

function updatePlayer(world, input, sfx, dt) {
  const p = world.player;
  if (!p.alive) return;
  const mv = input.moveVector();
  p.vx += mv.x * PLAYER.accel * dt;
  p.vy += mv.y * PLAYER.accel * dt;
  p.vx *= Math.pow(PLAYER.drag, dt * 60);
  p.vy *= Math.pow(PLAYER.drag, dt * 60);
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > PLAYER.maxSpeed) {
    p.vx = (p.vx / speed) * PLAYER.maxSpeed;
    p.vy = (p.vy / speed) * PLAYER.maxSpeed;
  }
  p.x = Math.min(VIEW_W - 20, Math.max(20, p.x + p.vx * dt));
  p.y = Math.min(PLAY_BOTTOM - 20, Math.max(PLAY_TOP + 20, p.y + p.vy * dt));
  p.thrust = Math.min(1, Math.hypot(mv.x, mv.y));
  p.angle = Math.atan2(input.mouseY - p.y, input.mouseX - p.x);
  if (p.invuln > 0) p.invuln -= dt;

  p.fireTimer -= dt;
  const rapid = world.powerTimers.rapid ? 0.6 : 1;
  if (input.mouseDown && p.fireTimer <= 0) {
    p.fireTimer = PLAYER.fireInterval * rapid;
    firePlayerShot(world, sfx);
  }
}

function firePlayerShot(world, sfx) {
  const p = world.player;
  const spread = !!world.powerTimers.spread;
  const angles = spread ? [-0.16, 0, 0.16] : [0];
  for (const off of angles) {
    const a = p.angle + off;
    world.bullets.push(
      createBullet(p.x + Math.cos(a) * 22, p.y + Math.sin(a) * 22, a, PLAYER.bulletSpeed, PLAYER.bulletDamage, true),
    );
  }
  world.shotsFired += angles.length;
  burst(world.particles, p.x + Math.cos(p.angle) * 20, p.y + Math.sin(p.angle) * 20, 2, COLORS.cyan, 60, world.rng, 0.25);
  if (sfx) sfx.shoot();
}

export function fireNova(world, sfx) {
  const p = world.player;
  if (!p.alive || p.nova <= 0 || world.state !== 'playing') return false;
  p.nova -= 1;
  world.novaFlash = 1;
  world.shake = 14;
  const cx = p.x;
  const cy = p.y;
  burst(world.particles, cx, cy, 60, COLORS.gold, 520, world.rng, 0.9);
  burst(world.particles, cx, cy, 30, COLORS.cyan, 380, world.rng, 0.7);
  for (const e of [...world.enemies]) damageEnemy(world, e, PLAYER.novaDamage, sfx, true);
  if (world.boss) damageBoss(world, PLAYER.novaDamage, sfx);
  for (const a of world.asteroids) {
    const dx = a.x - cx;
    const dy = a.y - cy;
    const d = Math.hypot(dx, dy) || 1;
    if (d < PLAYER.novaRadius) {
      a.vx += (dx / d) * 260;
      a.vy += (dy / d) * 260;
      damageAsteroid(world, a, 1, sfx);
    }
  }
  world.orbs.length = 0;
  world.floatTexts.push(createFloatText(cx, cy - 40, 'NOVA BLAST!', COLORS.gold, 26));
  if (sfx) sfx.nova();
  return true;
}

function updateBullets(world, dt) {
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const b = world.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.x < -20 || b.x > VIEW_W + 20 || b.y < -20 || b.y > VIEW_H + 20 || b.life <= 0) world.bullets.splice(i, 1);
  }
  for (let i = world.orbs.length - 1; i >= 0; i--) {
    const o = world.orbs[i];
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    o.life -= dt;
    const p = world.player;
    if (p.alive && !o.nearMissed) {
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      if (d < COMBO.nearMissRadius + p.radius) {
        o.nearMissed = true;
        chain(world);
        addScore(world, COMBO.nearMissScore, p.x, p.y - 30, 'CLOSE!');
      } else if (d < 90) {
        o.nearMissed = true; // it passed close but never close enough: no second chance
      }
    }
    if (o.x < -20 || o.x > VIEW_W + 20 || o.y < -20 || o.y > VIEW_H + 20 || o.life <= 0) world.orbs.splice(i, 1);
  }
}

function updateAsteroids(world, dt) {
  for (const a of world.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.rotSpeed * dt;
    if (a.x < -a.radius) a.x = VIEW_W + a.radius;
    if (a.x > VIEW_W + a.radius) a.x = -a.radius;
    if (a.y < PLAY_TOP - a.radius) a.y = PLAY_BOTTOM + a.radius;
    if (a.y > PLAY_BOTTOM + a.radius) a.y = PLAY_TOP - a.radius;
  }
}

function updateEnemies(world, sfx, dt) {
  const p = world.player;
  for (const e of world.enemies) {
    e.t += dt;
    if (e.flash > 0) e.flash -= dt;
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (e.type === 'mite') {
      e.vx += (dx / dist) * e.speed * 2.4 * dt;
      e.vy += (dy / dist) * e.speed * 2.4 * dt;
      const sp = Math.hypot(e.vx, e.vy);
      if (sp > e.speed) { e.vx = (e.vx / sp) * e.speed; e.vy = (e.vy / sp) * e.speed; }
      e.angle = Math.atan2(e.vy, e.vx);
    } else if (e.type === 'weaver') {
      e.vx = (dx / dist) * e.speed * 0.55;
      const perp = Math.sin(e.t * 3.2) * e.speed;
      e.vy = (dy / dist) * e.speed * 0.55 + perp;
      e.angle = Math.atan2(dy, dx);
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && dist < 520 && p.alive) {
        e.fireTimer = 2.4;
        world.orbs.push(createBullet(e.x, e.y, Math.atan2(dy, dx), 185, 1, false));
        if (sfx) sfx.enemyShoot();
      }
    } else if (e.type === 'splitter') {
      e.vx = (dx / dist) * e.speed;
      e.vy = (dy / dist) * e.speed;
      e.angle += dt * 0.8;
    } else if (e.type === 'spark') {
      if (e.t < 0.7) {
        // telegraph: shudder in place, flashing
        e.vx *= 0.9;
        e.vy *= 0.9;
      } else if (!e.locked) {
        e.locked = true;
        e.lockX = dx / dist;
        e.lockY = dy / dist;
        e.vx = e.lockX * e.speed * 3.4;
        e.vy = e.lockY * e.speed * 3.4;
      }
      e.angle = Math.atan2(e.vy, e.vx);
      if (e.t > 3.2) detonateSpark(world, e, sfx);
    } else if (e.type === 'stinger') {
      const want = 280;
      const radial = dist < want - 30 ? -1 : dist > want + 30 ? 1 : 0;
      e.vx = (dx / dist) * e.speed * radial + (-dy / dist) * e.speed * 0.5 * Math.sin(e.t * 1.4);
      e.vy = (dy / dist) * e.speed * radial + (dx / dist) * e.speed * 0.5 * Math.sin(e.t * 1.4);
      e.angle = Math.atan2(dy, dx);
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && dist < 560 && p.alive) {
        e.fireTimer = 2.8;
        const base = Math.atan2(dy, dx);
        for (const off of [-0.12, 0, 0.12]) {
          world.orbs.push(createBullet(e.x, e.y, base + off, 235, 1, false));
        }
        if (sfx) sfx.enemyShoot();
      }
    }
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.x = Math.min(VIEW_W - 16, Math.max(16, e.x));
    e.y = Math.min(PLAY_BOTTOM - 16, Math.max(PLAY_TOP + 16, e.y));
  }
}

function detonateSpark(world, e, sfx) {
  burst(world.particles, e.x, e.y, 26, COLORS.spark, 320, world.rng, 0.8);
  burst(world.particles, e.x, e.y, 12, COLORS.gold, 200, world.rng, 0.6);
  world.shake = Math.max(world.shake, 6);
  if (sfx) sfx.explode(false);
  const p = world.player;
  if (p.alive && p.invuln <= 0) {
    const d = Math.hypot(p.x - e.x, p.y - e.y);
    if (d < 78) damagePlayer(world, sfx);
  }
  removeEnemy(world, e);
}

function updateBoss(world, sfx, dt) {
  const b = world.boss;
  if (!b) return;
  b.t += dt;
  if (b.flash > 0) b.flash -= dt;
  b.x += b.vx * dt;
  if (b.x < 120 || b.x > VIEW_W - 120) b.vx *= -1;
  b.y = 150 + Math.sin(b.t * 0.6) * 26;
  b.turretAngle += dt * 0.9;
  b.fireTimer -= dt;
  if (b.fireTimer <= 0) {
    b.fireTimer = 2.1;
    for (let k = 0; k < BOSS.turrets; k++) {
      const base = b.turretAngle + (k * TAU) / BOSS.turrets;
      for (let j = -1; j <= 1; j++) {
        world.orbs.push(createBullet(b.x, b.y + 30, base + j * 0.22, 200, 1, false));
      }
    }
    if (sfx) sfx.enemyShoot();
  }
  b.spawnTimer -= dt;
  const mites = world.enemies.filter((e) => e.type === 'mite').length;
  if (b.spawnTimer <= 0 && mites < 4) {
    b.spawnTimer = BOSS.spawnInterval;
    world.enemies.push(createEnemy('mite', b.x + world.rng.range(-50, 50), b.y + 70, world.wave, world.rng));
  }
}

function updateShards(world, sfx, dt) {
  const p = world.player;
  const magnet = world.powerTimers.magnet ? 240 : 90;
  for (let i = world.shards.length - 1; i >= 0; i--) {
    const s = world.shards[i];
    s.t += dt;
    s.life -= dt;
    s.rot += s.spin * dt;
    const dx = p.x - s.x;
    const dy = p.y - s.y;
    const d = Math.hypot(dx, dy) || 1;
    if (p.alive && d < magnet) {
      const pull = 620 * (1 - d / magnet) + 120;
      s.vx += (dx / d) * pull * dt * 4;
      s.vy += (dy / d) * pull * dt * 4;
    } else {
      s.vx *= 0.99;
      s.vy *= 0.99;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (p.alive && d < p.radius + s.radius + 4) {
      world.shards.splice(i, 1);
      world.shardsCollected += 1;
      chain(world);
      addScore(world, s.value, s.x, s.y - 12);
      p.forge += 1;
      if (p.forge >= PLAYER.shardsPerNova) {
        p.forge = 0;
        if (p.nova < PLAYER.novaMax) {
          p.nova += 1;
          world.floatTexts.push(createFloatText(p.x, p.y - 34, 'NOVA CHARGED', COLORS.gold, 20));
        } else {
          addScore(world, 500, p.x, p.y - 34, 'FORGE OVERFLOW');
        }
      }
      burst(world.particles, s.x, s.y, 4, COLORS.gold, 120, world.rng, 0.35);
      if (sfx) sfx.pickup(world.mult);
      continue;
    }
    if (s.life <= 0) world.shards.splice(i, 1);
  }
}

function updatePowerups(world, sfx, dt) {
  const p = world.player;
  for (let i = world.powerups.length - 1; i >= 0; i--) {
    const u = world.powerups[i];
    u.t += dt;
    u.life -= dt;
    u.y += u.vy * dt;
    u.x += u.vx * dt;
    if (u.y > PLAY_BOTTOM - 10) u.vy = -Math.abs(u.vy) * 0.7;
    if (p.alive && Math.hypot(p.x - u.x, p.y - u.y) < p.radius + u.radius + 4) {
      world.powerups.splice(i, 1);
      applyPowerup(world, u.power, sfx);
      continue;
    }
    if (u.life <= 0) world.powerups.splice(i, 1);
  }
}

function applyPowerup(world, kind, sfx) {
  const p = world.player;
  const spec = POWERUPS[kind];
  if (kind === 'shield') {
    p.shield = Math.min(2, p.shield + 1);
  } else if (kind === 'nova') {
    if (p.nova < PLAYER.novaMax) p.nova += 1;
    else addScore(world, 500, p.x, p.y - 34, 'NOVA FULL +500');
  } else if (kind === 'life') {
    if (p.lives < PLAYER.maxLives) p.lives += 1;
    else addScore(world, 1000, p.x, p.y - 34, 'MAX LIVES +1000');
  } else {
    world.powerTimers[kind] = spec.duration;
  }
  world.floatTexts.push(createFloatText(p.x, p.y - 30, spec.label, spec.color, 20));
  if (sfx) sfx.powerup();
}

function dropLoot(world, x, y, chance) {
  if (!world.rng.chance(chance)) return;
  const table = Object.entries(POWERUPS).filter(([k]) => k !== 'life' || world.wave >= 5);
  const total = table.reduce((sum, [, spec]) => sum + spec.weight, 0);
  let roll = world.rng.next() * total;
  for (const [kind, spec] of table) {
    roll -= spec.weight;
    if (roll <= 0) {
      world.powerups.push(createPowerup(kind, x, y, world.rng));
      return;
    }
  }
}

// ---- damage, death and removal ---------------------------------------------

function damageEnemy(world, e, dmg, sfx, silent) {
  e.hp -= dmg;
  e.flash = 0.09;
  if (e.hp <= 0) killEnemy(world, e, sfx);
  else if (!silent && sfx) sfx.shoot();
}

function killEnemy(world, e, sfx) {
  removeEnemy(world, e);
  world.kills += 1;
  chain(world);
  addScore(world, e.score, e.x, e.y - 16);
  burst(world.particles, e.x, e.y, e.type === 'splitter' ? 30 : 16, e.color, 260, world.rng, 0.8);
  burst(world.particles, e.x, e.y, 8, COLORS.gold, 160, world.rng, 0.5);
  world.shake = Math.max(world.shake, 3);
  if (sfx) sfx.explode(false);
  if (e.type === 'splitter') {
    for (let i = 0; i < 3; i++) {
      const m = createEnemy('mite', e.x + world.rng.range(-24, 24), e.y + world.rng.range(-24, 24), world.wave, world.rng);
      m.vx = world.rng.range(-90, 90);
      m.vy = world.rng.range(-90, 90);
      world.enemies.push(m);
    }
  }
  if (e.type === 'spark') {
    // a spark shot down before it arms still pops — smaller blast, no damage
    burst(world.particles, e.x, e.y, 10, COLORS.spark, 200, world.rng, 0.5);
  }
  for (let i = 0; i < 2; i++) {
    world.shards.push(createShard(e.x, e.y, world.rng.range(-60, 60), world.rng.range(-60, 60), world.rng));
  }
  dropLoot(world, e.x, e.y, DROPS.enemyChance);
}

function removeEnemy(world, e) {
  const i = world.enemies.indexOf(e);
  if (i !== -1) world.enemies.splice(i, 1);
}

function damageBoss(world, dmg, sfx) {
  const b = world.boss;
  if (!b) return;
  b.hp -= dmg;
  b.flash = 0.09;
  if (b.hp <= 0) killBoss(world, sfx);
}

function killBoss(world, sfx) {
  const b = world.boss;
  world.boss = null;
  world.kills += 1;
  chain(world);
  addScore(world, b.score, b.x, b.y - 40, 'DREADNOUGHT DOWN');
  burst(world.particles, b.x, b.y, 80, COLORS.boss, 420, world.rng, 1.2);
  burst(world.particles, b.x, b.y, 40, COLORS.gold, 300, world.rng, 1.0);
  burst(world.particles, b.x, b.y, 30, COLORS.cyan, 240, world.rng, 0.9);
  world.shake = 18;
  if (sfx) sfx.explode(true);
  for (let i = 0; i < 10; i++) {
    world.shards.push(createShard(b.x + world.rng.range(-60, 60), b.y + world.rng.range(-40, 40), world.rng.range(-80, 80), world.rng.range(-80, 80), world.rng));
  }
  for (const kind of DROPS.bossGuaranteed) {
    world.powerups.push(createPowerup(kind, b.x + world.rng.range(-90, 90), b.y + world.rng.range(-30, 30), world.rng));
  }
}

function damageAsteroid(world, a, dmg, sfx) {
  a.hp -= dmg;
  if (a.hp > 0) return;
  const i = world.asteroids.indexOf(a);
  if (i !== -1) world.asteroids.splice(i, 1);
  chain(world);
  addScore(world, ASTEROIDS[a.size].score, a.x, a.y - 14);
  burst(world.particles, a.x, a.y, a.size === 'large' ? 22 : 12, COLORS.asteroid, 220, world.rng, 0.7);
  if (sfx) sfx.explode(a.size === 'large');
  for (let k = 0; k < ASTEROIDS[a.size].shards; k++) {
    world.shards.push(createShard(a.x, a.y, world.rng.range(-70, 70), world.rng.range(-70, 70), world.rng));
  }
  const next = a.size === 'large' ? 'medium' : a.size === 'medium' ? 'small' : null;
  if (next) {
    for (let k = 0; k < 2; k++) {
      const child = createAsteroid(next, a.x + world.rng.range(-10, 10), a.y + world.rng.range(-10, 10), world.rng);
      child.vx = a.vx * 1.4 + world.rng.range(-60, 60);
      child.vy = a.vy * 1.4 + world.rng.range(-60, 60);
      world.asteroids.push(child);
    }
  }
  dropLoot(world, a.x, a.y, DROPS.asteroidChance);
}

function damagePlayer(world, sfx) {
  const p = world.player;
  if (!p.alive || p.invuln > 0) return;
  if (p.shield > 0) {
    p.shield -= 1;
    p.invuln = 1.2;
    burst(world.particles, p.x, p.y, 24, COLORS.ok, 300, world.rng, 0.6);
    world.floatTexts.push(createFloatText(p.x, p.y - 30, 'SHIELD DOWN', COLORS.ok, 18));
    if (sfx) sfx.hit();
    return;
  }
  p.alive = false;
  p.lives -= 1;
  world._livesLeft = p.lives;
  world._novaLeft = p.nova;
  world._forgeLeft = p.forge;
  burst(world.particles, p.x, p.y, 46, COLORS.player, 380, world.rng, 1.0);
  burst(world.particles, p.x, p.y, 24, COLORS.gold, 260, world.rng, 0.8);
  world.shake = 16;
  world.hurtFlash = 1;
  world.combo = 0;
  world.mult = 1;
  if (sfx) sfx.explode(true);
  if (p.lives > 0) {
    p.respawnTimer = 1.4;
    world.banner = { text: `SHIP LOST — ${p.lives} ${p.lives === 1 ? 'LIFE' : 'LIVES'} LEFT`, sub: 'GET READY', t: 0, dur: 1.4, color: COLORS.danger };
  } else {
    endGame(world, sfx);
  }
}

function endGame(world, sfx) {
  world.state = 'gameover';
  const accuracy = world.shotsFired > 0 ? Math.round((world.shotsHit / world.shotsFired) * 100) : 0;
  world.gameOver = {
    score: world.score,
    wave: world.wave,
    kills: world.kills,
    shards: world.shardsCollected,
    accuracy,
    best: Math.max(world.hiScore, world.score),
    newBest: world.score > world.hiScore && world.score > 0,
  };
  if (world.score > world.hiScore) {
    world.hiScore = world.score;
    saveHiScore(world.score);
  }
  if (sfx) sfx.gameOver();
}

function updateCollisions(world, sfx) {
  const p = world.player;
  // Player bullets vs rocks, enemies and the boss.
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const b = world.bullets[i];
    let spent = false;
    for (const a of [...world.asteroids]) {
      if (Math.hypot(b.x - a.x, b.y - a.y) < a.radius + b.radius) {
        world.shotsHit += 1;
        damageAsteroid(world, a, b.damage, sfx);
        spent = true;
        break;
      }
    }
    if (spent) { world.bullets.splice(i, 1); continue; }
    for (const e of [...world.enemies]) {
      if (Math.hypot(b.x - e.x, b.y - e.y) < e.radius + b.radius) {
        world.shotsHit += 1;
        damageEnemy(world, e, b.damage, sfx);
        spent = true;
        break;
      }
    }
    if (spent) { world.bullets.splice(i, 1); continue; }
    if (world.boss && Math.hypot(b.x - world.boss.x, b.y - world.boss.y) < world.boss.radius + b.radius) {
      world.shotsHit += 1;
      damageBoss(world, b.damage, sfx);
      world.bullets.splice(i, 1);
    }
  }
  if (!p.alive || p.invuln > 0) return;
  // Enemy orbs vs the player.
  for (let i = world.orbs.length - 1; i >= 0; i--) {
    const o = world.orbs[i];
    if (Math.hypot(o.x - p.x, o.y - p.y) < o.radius + p.radius - 2) {
      world.orbs.splice(i, 1);
      damagePlayer(world, sfx);
      return;
    }
  }
  // Rocks vs the player.
  for (const a of [...world.asteroids]) {
    if (Math.hypot(a.x - p.x, a.y - p.y) < a.radius + p.radius - 4) {
      damageAsteroid(world, a, 1, sfx);
      damagePlayer(world, sfx);
      return;
    }
  }
  // Enemies vs the player (sparks detonate, the rest bounce off with damage).
  for (const e of [...world.enemies]) {
    if (Math.hypot(e.x - p.x, e.y - p.y) < e.radius + p.radius - 2) {
      if (e.type === 'spark') detonateSpark(world, e, sfx);
      else {
        killEnemy(world, e, sfx);
        damagePlayer(world, sfx);
      }
      return;
    }
  }
  // The boss hull vs the player.
  if (world.boss && Math.hypot(world.boss.x - p.x, world.boss.y - p.y) < world.boss.radius + p.radius - 6) {
    damagePlayer(world, sfx);
  }
}

// ---- attract mode / autopilot ----------------------------------------------
// Flies the ship on its own: chases the nearest shard, otherwise strafes the
// nearest threat and fires at it. The title screen runs on this, and the
// staged screenshots stage on it too.

function updateAutopilotWorld(world, sfx, dt) {
  updateWaveDirector(world, sfx, dt);
  const p = world.player;
  if (p.alive) {
    const input = autopilotInput(world);
    const fake = {
      moveVector: () => input.move,
      mouseX: p.x + Math.cos(input.aim) * 200,
      mouseY: p.y + Math.sin(input.aim) * 200,
      mouseDown: input.firing,
      down: () => false,
      wasPressed: () => false,
      wasClicked: () => false,
      endFrame: () => {},
    };
    updatePlayer(world, fake, null, dt); // silent: no laser spam behind the menu
    if (p.invuln > 0) p.invuln -= dt;
  } else if (p.respawnTimer > 0) {
    p.respawnTimer -= dt;
    if (p.respawnTimer <= 0 && p.lives > 0) {
      world.player = createPlayer(VIEW_W / 2, VIEW_H / 2 + 80);
      world.player.lives = world._livesLeft;
      world.player.nova = world._novaLeft;
      world.player.forge = world._forgeLeft;
      world.player.invuln = PLAYER.respawnInvuln;
      world.player.alive = true;
    }
  }
  updateBullets(world, dt);
  updateAsteroids(world, dt);
  updateEnemies(world, null, dt);
  updateBoss(world, null, dt);
  updateShards(world, null, dt);
  updatePowerups(world, null, dt);
  updateCollisions(world, null);
  // The title demo never ends: on game over, quietly start the next attract
  // run. A staged action scene (attract false) stays where it is instead.
  if (world.state === 'gameover' && world.attract) startAttractMode(world);
  if (world.state === 'title' && world.waveState === 'clear') {
    startWave(world, world.wave + 1, null);
  }
}

function autopilotInput(world) {
  const p = world.player;
  let target = null;
  let best = Infinity;
  for (const s of world.shards) {
    const d = (s.x - p.x) ** 2 + (s.y - p.y) ** 2;
    if (d < best) { best = d; target = s; }
  }
  let threat = null;
  best = Infinity;
  const threats = [...world.enemies, ...world.asteroids];
  if (world.boss) threats.push(world.boss);
  for (const t of threats) {
    const d = (t.x - p.x) ** 2 + (t.y - p.y) ** 2;
    if (d < best) { best = d; threat = t; }
  }
  let mx = 0;
  let my = 0;
  if (target && best < 420 * 420) {
    mx = target.x - p.x;
    my = target.y - p.y;
  } else if (threat) {
    // keep some distance from the threat while circling it
    const dx = p.x - threat.x;
    const dy = p.y - threat.y;
    const d = Math.hypot(dx, dy) || 1;
    const want = 260;
    mx = (dx / d) * (d < want ? -1 : 0.4) + (-dy / d) * 0.6;
    my = (dy / d) * (d < want ? -1 : 0.4) + (dx / d) * 0.6;
  } else {
    mx = Math.cos(world.time * 0.4) * 0.6;
    my = Math.sin(world.time * 0.55) * 0.6;
  }
  const len = Math.hypot(mx, my) || 1;
  const aim = threat ? Math.atan2(threat.y - p.y, threat.x - p.x) : -Math.PI / 2;
  return { move: { x: mx / len, y: my / len }, aim, firing: !!threat };
}

export function enemiesRemaining(world) {
  return world.spawnQueue.length + world.enemies.length + (world.boss ? 1 : 0);
}
