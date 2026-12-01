// STARFORGE SALVAGE — tuning, palette and content tables.
// One clear job: every number the game balances on lives here, so a wave or a
// weapon can be retuned without touching the simulation or the renderer.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const PLAY_TOP = 72; // HUD strip height; the arena starts below it
export const PLAY_BOTTOM = 668; // arena ends above the bottom status strip

export const COLORS = {
  bg0: '#04060f',
  bg1: '#0a1030',
  nebulaA: '#2a1a5e',
  nebulaB: '#0b3d4d',
  nebulaC: '#5e1a3a',
  hudPanel: 'rgba(6,10,26,0.72)',
  hudLine: 'rgba(120,200,255,0.25)',
  text: '#e8f6ff',
  textDim: '#8fb4cc',
  gold: '#ffd23f',
  cyan: '#35f0ff',
  player: '#35f0ff',
  playerCore: '#eaffff',
  mite: '#ff4d6d',
  weaver: '#ff9f1c',
  splitter: '#b388ff',
  spark: '#ff2e63',
  stinger: '#a3e635',
  boss: '#ff3355',
  bullet: '#aef7ff',
  enemyOrb: '#ff5d8f',
  shard: '#ffd23f',
  asteroid: '#9aa7bd',
  asteroidDark: '#5d6b85',
  danger: '#ff3355',
  ok: '#4ade80',
};

export const PLAYER = {
  radius: 16,
  accel: 1500,
  maxSpeed: 340,
  drag: 0.86, // per-tick velocity retention at 60 Hz
  fireInterval: 0.16, // seconds between shots
  bulletSpeed: 640,
  bulletDamage: 1,
  startLives: 3,
  maxLives: 5,
  respawnInvuln: 2.0,
  hitInvuln: 2.0,
  novaMax: 3,
  novaDamage: 30,
  novaRadius: 420,
  shardsPerNova: 40, // shards banked to earn one nova charge
};

export const COMBO = {
  window: 3.5, // seconds a chain stays alive
  perTier: 8, // chain hits per multiplier tier
  maxMult: 5,
  nearMissRadius: 30,
  nearMissScore: 25,
};

// Enemy roster. cost is the wave-budget price, unlockWave the first wave it
// can appear in. hp and speed scale with the wave (see waveScaling below).
export const ENEMIES = {
  mite:     { cost: 1, unlockWave: 1, hp: 1, speed: 95,  score: 50,  radius: 13, color: COLORS.mite },
  weaver:   { cost: 2, unlockWave: 2, hp: 2, speed: 80,  score: 100, radius: 15, color: COLORS.weaver },
  splitter: { cost: 3, unlockWave: 3, hp: 5, speed: 45,  score: 150, radius: 26, color: COLORS.splitter },
  spark:    { cost: 2, unlockWave: 4, hp: 1, speed: 70,  score: 150, radius: 12, color: COLORS.spark },
  stinger:  { cost: 3, unlockWave: 5, hp: 3, speed: 110, score: 200, radius: 15, color: COLORS.stinger },
};

export const BOSS = {
  unlockWave: 5, // a Dreadnought closes every 5th wave
  every: 5,
  baseHp: 110,
  hpPerWave: 12,
  radius: 64,
  score: 2000,
  turrets: 3,
  spawnInterval: 6.0, // seconds between mite spawns
};

export const ASTEROIDS = {
  // size: radius, hp, score, shards dropped
  large:  { radius: 42, hp: 3, score: 50,  shards: 3, speed: 34 },
  medium: { radius: 26, hp: 2, score: 25,  shards: 2, speed: 52 },
  small:  { radius: 15, hp: 1, score: 10,  shards: 1, speed: 74 },
};

export const POWERUPS = {
  // kind: label, colour, duration seconds (0 = instant), drop weight
  spread: { label: 'SPREAD SHOT', color: '#ff9f1c', duration: 20, weight: 3 },
  rapid:  { label: 'RAPID FIRE',  color: '#35f0ff', duration: 20, weight: 3 },
  shield: { label: 'SHIELD',      color: '#4ade80', duration: 0,  weight: 3 },
  magnet: { label: 'MAGNET',      color: '#f472b6', duration: 15, weight: 2 },
  nova:   { label: 'NOVA CELL',   color: '#ffd23f', duration: 0,  weight: 2 },
  life:   { label: 'EXTRA SHIP',  color: '#ffffff', duration: 0,  weight: 1 },
};

export const DROPS = {
  enemyChance: 0.12, // chance an enemy drops a power-up
  asteroidChance: 0.07,
  bossGuaranteed: ['nova', 'life', 'spread'],
};

// Wave budget: points to spend on enemies, plus a trickle of asteroids.
export function waveBudget(wave) {
  return 5 + wave * 3;
}
export function waveAsteroids(wave) {
  return Math.min(3 + Math.floor(wave / 2), 9);
}
// Enemy hp/speed growth per wave, kept gentle so wave 1 stays learnable.
export function waveScaling(wave) {
  return {
    hpBonus: Math.floor((wave - 1) / 3),
    speedMult: 1 + Math.min(0.5, (wave - 1) * 0.03),
  };
}
export function waveClearBonus(wave) {
  return 100 * wave;
}
export function isBossWave(wave) {
  return wave >= BOSS.unlockWave && wave % BOSS.every === 0;
}
