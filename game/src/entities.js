// Entity factories for STARFORGE SALVAGE.
// One clear job: build every thing that moves on the field — player, rocks,
// enemies, shots, shards, power-ups, particles, floating text — as plain
// data objects. No behaviour lives here; world.js moves them, render.js
// draws them.

import { ASTEROIDS, BOSS, COLORS, ENEMIES, PLAYER, waveScaling } from './config.js';

// The player's salvage skiff. aim is the gun angle in radians.
export function createPlayer(x, y) {
  return {
    kind: 'player',
    x,
    y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    radius: PLAYER.radius,
    lives: PLAYER.startLives,
    invuln: 0,
    shield: 0, // shield charges absorb one hit each
    fireTimer: 0,
    nova: 1, // nova charges held
    forge: 0, // shards banked toward the next nova charge
    alive: true,
    respawnTimer: 0,
    thrust: 0, // 0..1, how hard the engines are burning this frame
  };
}

export function createAsteroid(size, x, y, rng) {
  const spec = ASTEROIDS[size];
  const angle = rng.angle();
  const speed = spec.speed * rng.range(0.7, 1.3);
  return {
    kind: 'asteroid',
    size,
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: spec.radius,
    hp: spec.hp,
    maxHp: spec.hp,
    rot: rng.angle(),
    rotSpeed: rng.range(-1.2, 1.2),
    // jagged outline, fixed per rock so it never morphs while spinning
    verts: Array.from({ length: 9 }, () => rng.range(0.78, 1.12)),
  };
}

export function createEnemy(type, x, y, wave, rng) {
  const spec = ENEMIES[type];
  const { hpBonus, speedMult } = waveScaling(wave);
  return {
    kind: 'enemy',
    type,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: spec.radius,
    hp: spec.hp + hpBonus,
    maxHp: spec.hp + hpBonus,
    speed: spec.speed * speedMult,
    score: spec.score,
    color: spec.color,
    angle: rng.angle(),
    t: rng.range(0, 10), // behaviour clock
    fireTimer: rng.range(1.2, 2.6),
    flash: 0, // white flash timer after being hit
    seed: rng.next(),
  };
}

// The Dreadnought: a boss that closes every 5th wave. Three turrets sweep
// radial bursts while it drifts across the top of the arena and spawns mites.
export function createBoss(wave, rng) {
  const hp = BOSS.baseHp + BOSS.hpPerWave * wave;
  return {
    kind: 'boss',
    x: 640,
    y: 150,
    vx: 26,
    vy: 0,
    radius: BOSS.radius,
    hp,
    maxHp: hp,
    score: BOSS.score,
    color: COLORS.boss,
    angle: Math.PI / 2,
    t: 0,
    turretAngle: 0,
    fireTimer: 2.0,
    spawnTimer: BOSS.spawnInterval,
    flash: 0,
  };
}

export function createBullet(x, y, angle, speed, damage, friendly) {
  return {
    kind: friendly ? 'bullet' : 'orb',
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: friendly ? 4 : 7,
    damage,
    friendly,
    life: 1.6,
  };
}

export function createShard(x, y, vx, vy, rng) {
  return {
    kind: 'shard',
    x,
    y,
    vx: vx + rng.range(-30, 30),
    vy: vy + rng.range(-30, 30),
    radius: 7,
    value: 25,
    t: 0,
    life: 12, // seconds before it fades out
    spin: rng.range(-3, 3),
    rot: rng.angle(),
  };
}

export function createPowerup(kind, x, y, rng) {
  return {
    kind: 'powerup',
    power: kind,
    x,
    y,
    vx: rng.range(-14, 14),
    vy: 26,
    radius: 14,
    t: 0,
    life: 14,
  };
}

export function createParticle(x, y, vx, vy, life, size, color) {
  return { kind: 'particle', x, y, vx, vy, life, maxLife: life, size, color };
}

export function burst(particles, x, y, count, color, speed, rng, life = 0.7) {
  for (let i = 0; i < count; i++) {
    const a = rng.angle();
    const s = rng.range(speed * 0.25, speed);
    particles.push(
      createParticle(x, y, Math.cos(a) * s, Math.sin(a) * s, rng.range(life * 0.5, life), rng.range(2, 5), color),
    );
  }
}

export function createFloatText(x, y, text, color, size = 16) {
  return { kind: 'floatText', x, y, text, color, size, t: 0, life: 1.1 };
}
