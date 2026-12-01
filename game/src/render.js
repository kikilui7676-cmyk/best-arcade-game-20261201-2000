// All canvas drawing for STARFORGE SALVAGE.
// One clear job: turn a world state into pixels — background, entities,
// particles, HUD and screens. It never changes the simulation.

import { COLORS, PLAY_BOTTOM, PLAY_TOP, POWERUPS, VIEW_H, VIEW_W } from './config.js';
import { enemiesRemaining } from './world.js';

let nebulaCanvas = null;

function buildNebula() {
  const c = document.createElement('canvas');
  c.width = VIEW_W;
  c.height = VIEW_H;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, COLORS.bg1);
  grad.addColorStop(1, COLORS.bg0);
  g.fillStyle = grad;
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  const blobs = [
    [220, 180, 260, COLORS.nebulaA],
    [1050, 140, 220, COLORS.nebulaB],
    [700, 560, 300, COLORS.nebulaC],
    [120, 600, 180, COLORS.nebulaB],
    [980, 520, 200, COLORS.nebulaA],
  ];
  for (const [x, y, r, color] of blobs) {
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, color + '55');
    rg.addColorStop(1, color + '00');
    g.fillStyle = rg;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  // faint arena frame
  g.strokeStyle = 'rgba(120,200,255,0.10)';
  g.lineWidth = 1;
  g.strokeRect(10.5, PLAY_TOP + 0.5, VIEW_W - 21, PLAY_BOTTOM - PLAY_TOP - 1);
  return c;
}

export function drawWorld(ctx, world) {
  if (!nebulaCanvas) nebulaCanvas = buildNebula();
  ctx.save();
  if (world.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  ctx.drawImage(nebulaCanvas, 0, 0);
  drawStars(ctx, world);
  drawShards(ctx, world);
  drawPowerups(ctx, world);
  drawAsteroids(ctx, world);
  drawEnemies(ctx, world);
  drawBoss(ctx, world);
  drawBullets(ctx, world);
  drawPlayer(ctx, world);
  drawParticles(ctx, world);
  drawFloatTexts(ctx, world);
  ctx.restore();
  drawHud(ctx, world);
  if (world.banner) drawBanner(ctx, world);
  if (world.state === 'title') drawTitle(ctx, world);
  else if (world.state === 'paused') drawPaused(ctx, world);
  else if (world.state === 'gameover') drawGameOver(ctx, world);
  if (world.hurtFlash > 0) {
    ctx.fillStyle = `rgba(255,40,70,${(world.hurtFlash * 0.22).toFixed(3)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (world.novaFlash > 0) {
    ctx.fillStyle = `rgba(255,210,63,${(world.novaFlash * 0.16).toFixed(3)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function drawStars(ctx, world) {
  for (const s of world.stars) {
    const alpha = 0.35 + 0.4 * Math.abs(Math.sin(s.tw));
    ctx.globalAlpha = alpha * (0.5 + s.layer * 0.25);
    ctx.fillStyle = s.layer === 2 ? '#cfe9ff' : '#8fb4cc';
    ctx.fillRect(s.x, s.y, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

// ---- entities --------------------------------------------------------------

function drawPlayer(ctx, world) {
  const p = world.player;
  if (!p.alive) return;
  if (p.invuln > 0 && Math.floor(world.time * 12) % 2 === 0) return; // blink while invulnerable
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  // engine flame
  if (p.thrust > 0.1) {
    const len = 14 + p.thrust * 14 + Math.sin(world.time * 40) * 4;
    ctx.fillStyle = 'rgba(255,159,28,0.9)';
    ctx.beginPath();
    ctx.moveTo(-14, 6);
    ctx.lineTo(-14 - len, 0);
    ctx.lineTo(-14, -6);
    ctx.closePath();
    ctx.fill();
  }
  // hull: a swept salvage skiff
  ctx.fillStyle = COLORS.player;
  ctx.strokeStyle = '#0b3d4d';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(-10, 12);
  ctx.lineTo(-16, 6);
  ctx.lineTo(-8, 0);
  ctx.lineTo(-16, -6);
  ctx.lineTo(-10, -12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // cockpit
  ctx.fillStyle = COLORS.playerCore;
  ctx.beginPath();
  ctx.arc(6, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  // cargo prongs
  ctx.strokeStyle = COLORS.player;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-12, 10);
  ctx.lineTo(-20, 14);
  ctx.moveTo(-12, -10);
  ctx.lineTo(-20, -14);
  ctx.stroke();
  ctx.restore();
  // shield ring
  if (p.shield > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(74,222,128,0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -world.time * 30;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawAsteroids(ctx, world) {
  for (const a of world.asteroids) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    ctx.fillStyle = COLORS.asteroidDark;
    ctx.strokeStyle = COLORS.asteroid;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < a.verts.length; i++) {
      const ang = (i / a.verts.length) * Math.PI * 2;
      const r = a.radius * a.verts[i];
      if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
      else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // crater pits
    ctx.fillStyle = 'rgba(20,28,48,0.55)';
    ctx.beginPath();
    ctx.arc(-a.radius * 0.3, -a.radius * 0.15, a.radius * 0.22, 0, Math.PI * 2);
    ctx.arc(a.radius * 0.35, a.radius * 0.3, a.radius * 0.16, 0, Math.PI * 2);
    ctx.fill();
    // hp pips on big rocks
    if (a.maxHp > 1 && a.hp < a.maxHp) {
      ctx.rotate(-a.rot);
      ctx.fillStyle = COLORS.gold;
      const w = 26;
      ctx.fillRect(-w / 2, -a.radius - 10, w * (a.hp / a.maxHp), 3);
    }
    ctx.restore();
  }
}

function drawEnemies(ctx, world) {
  for (const e of world.enemies) {
    ctx.save();
    ctx.translate(e.x, e.y);
    const flash = e.flash > 0;
    ctx.fillStyle = flash ? '#ffffff' : e.color;
    ctx.strokeStyle = flash ? '#ffffff' : e.color;
    ctx.lineWidth = 2;
    if (e.type === 'mite') {
      // spiked chaser
      ctx.rotate(e.angle);
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const r = i % 2 === 0 ? e.radius : e.radius * 0.55;
        if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
        else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1a0b12';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === 'weaver') {
      // twin-lobed shooter
      ctx.rotate(e.angle);
      ctx.beginPath();
      ctx.arc(-6, -6, 9, 0, Math.PI * 2);
      ctx.arc(6, 6, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1a0b12';
      ctx.beginPath();
      ctx.arc(8, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === 'splitter') {
      // hex hive that breaks into mites
      ctx.rotate(e.angle);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        if (i === 0) ctx.moveTo(Math.cos(ang) * e.radius, Math.sin(ang) * e.radius);
        else ctx.lineTo(Math.cos(ang) * e.radius, Math.sin(ang) * e.radius);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#2a1240';
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.18, 0, Math.PI * 2);
      ctx.fillStyle = '#2a1240';
      ctx.fill();
    } else if (e.type === 'spark') {
      // kamikaze: flashing diamond
      const blink = e.t < 0.7 ? (Math.floor(e.t * 14) % 2 === 0 ? 1 : 0.35) : 1;
      ctx.globalAlpha = blink;
      ctx.rotate(e.angle);
      ctx.beginPath();
      ctx.moveTo(e.radius + 6, 0);
      ctx.lineTo(0, e.radius * 0.7);
      ctx.lineTo(-e.radius - 6, 0);
      ctx.lineTo(0, -e.radius * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (e.type === 'stinger') {
      // gunner: dart with a barrel
      ctx.rotate(e.angle);
      ctx.beginPath();
      ctx.moveTo(e.radius + 8, 0);
      ctx.lineTo(-e.radius, e.radius * 0.8);
      ctx.lineTo(-e.radius * 0.5, 0);
      ctx.lineTo(-e.radius, -e.radius * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#1a2b06';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(e.radius, 0);
      ctx.lineTo(e.radius + 10, 0);
      ctx.stroke();
    }
    ctx.restore();
    // hp bar for tough enemies
    if (e.maxHp > 2 && e.hp < e.maxHp) {
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(e.x - 16, e.y - e.radius - 10, 32, 3);
      ctx.fillStyle = e.color;
      ctx.fillRect(e.x - 16, e.y - e.radius - 10, 32 * (e.hp / e.maxHp), 3);
    }
  }
}

function drawBoss(ctx, world) {
  const b = world.boss;
  if (!b) return;
  ctx.save();
  ctx.translate(b.x, b.y);
  const flash = b.flash > 0;
  ctx.fillStyle = flash ? '#ffffff' : COLORS.boss;
  ctx.strokeStyle = '#3d0a18';
  ctx.lineWidth = 2.5;
  // hull: a wide dreadnought wedge
  ctx.beginPath();
  ctx.moveTo(0, 58);
  ctx.lineTo(58, 10);
  ctx.lineTo(44, -34);
  ctx.lineTo(18, -52);
  ctx.lineTo(-18, -52);
  ctx.lineTo(-44, -34);
  ctx.lineTo(-58, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // armour plates
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-40, -10);
  ctx.lineTo(40, -10);
  ctx.moveTo(-30, 22);
  ctx.lineTo(30, 22);
  ctx.stroke();
  // core eye
  ctx.fillStyle = flash ? '#ffffff' : COLORS.gold;
  ctx.beginPath();
  ctx.arc(0, 6, 12 + Math.sin(world.time * 6) * 2, 0, Math.PI * 2);
  ctx.fill();
  // three sweeping turrets
  for (let k = 0; k < 3; k++) {
    const a = b.turretAngle + (k * Math.PI * 2) / 3;
    const tx = Math.cos(a) * 34;
    const ty = Math.sin(a) * 34 + 6;
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(a);
    ctx.fillStyle = '#1c050c';
    ctx.fillRect(0, -3, 20, 6);
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  // boss hp bar under the HUD
  const w = 360;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect((VIEW_W - w) / 2, PLAY_TOP + 10, w, 10);
  ctx.fillStyle = COLORS.boss;
  ctx.fillRect((VIEW_W - w) / 2, PLAY_TOP + 10, w * Math.max(0, b.hp / b.maxHp), 10);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect((VIEW_W - w) / 2 + 0.5, PLAY_TOP + 10.5, w, 10);
  ctx.fillStyle = '#ffd7de';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DREADNOUGHT', VIEW_W / 2, PLAY_TOP + 34);
}

function drawBullets(ctx, world) {
  for (const b of world.bullets) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(Math.atan2(b.vy, b.vx));
    ctx.fillStyle = COLORS.bullet;
    ctx.shadowColor = COLORS.cyan;
    ctx.shadowBlur = 8;
    ctx.fillRect(-7, -2, 14, 4);
    ctx.restore();
  }
  for (const o of world.orbs) {
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = COLORS.enemyOrb;
    ctx.shadowColor = COLORS.enemyOrb;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe3ec';
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.radius * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawShards(ctx, world) {
  for (const s of world.shards) {
    const blink = s.life < 3 ? (Math.floor(s.life * 6) % 2 === 0 ? 1 : 0.3) : 1;
    ctx.save();
    ctx.globalAlpha = blink;
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    ctx.fillStyle = COLORS.shard;
    ctx.shadowColor = COLORS.gold;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5, 0);
    ctx.lineTo(0, 8);
    ctx.lineTo(-5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawPowerups(ctx, world) {
  for (const u of world.powerups) {
    const spec = POWERUPS[u.power];
    const bob = Math.sin(u.t * 4) * 3;
    ctx.save();
    ctx.translate(u.x, u.y + bob);
    ctx.globalAlpha = 0.85 + 0.15 * Math.sin(u.t * 6);
    ctx.fillStyle = 'rgba(6,10,26,0.85)';
    ctx.strokeStyle = spec.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, u.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = spec.color;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(powerLetter(u.power), 0, 1);
    ctx.restore();
  }
}

function powerLetter(kind) {
  if (kind === 'spread') return 'S';
  if (kind === 'rapid') return 'R';
  if (kind === 'shield') return 'H';
  if (kind === 'magnet') return 'M';
  if (kind === 'nova') return 'N';
  return '★';
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawFloatTexts(ctx, world) {
  for (const f of world.floatTexts) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / f.life);
    ctx.fillStyle = f.color;
    ctx.font = `bold ${f.size}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

// ---- HUD and screens -------------------------------------------------------

function drawHud(ctx, world) {
  ctx.fillStyle = COLORS.hudPanel;
  ctx.fillRect(0, 0, VIEW_W, PLAY_TOP);
  ctx.fillStyle = COLORS.hudPanel;
  ctx.fillRect(0, PLAY_BOTTOM, VIEW_W, VIEW_H - PLAY_BOTTOM);
  ctx.strokeStyle = COLORS.hudLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, PLAY_TOP + 0.5);
  ctx.lineTo(VIEW_W, PLAY_TOP + 0.5);
  ctx.moveTo(0, PLAY_BOTTOM + 0.5);
  ctx.lineTo(VIEW_W, PLAY_BOTTOM + 0.5);
  ctx.stroke();

  const p = world.player;
  // lives, top-left corner: little ships + shield pips
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  for (let i = 0; i < Math.max(0, p.lives); i++) {
    drawMiniShip(ctx, 30 + i * 26, 36);
  }
  if (p.lives === 0 && world.state !== 'gameover') {
    ctx.fillStyle = COLORS.danger;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('NO SHIPS', 24, 42);
  }
  for (let i = 0; i < p.shield; i++) {
    ctx.fillStyle = COLORS.ok;
    ctx.beginPath();
    ctx.arc(30 + i * 20, 56, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('LIVES', 24, 18);

  // score, top centre
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('SCORE', VIEW_W / 2, 18);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(String(world.score).padStart(6, '0'), VIEW_W / 2, 50);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(`HI ${String(Math.max(world.hiScore, world.score)).padStart(6, '0')}`, VIEW_W / 2, 66);

  // wave, top-right corner
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('WAVE', VIEW_W - 24, 18);
  ctx.fillStyle = COLORS.cyan;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(String(world.wave).padStart(2, '0'), VIEW_W - 24, 48);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '11px system-ui, sans-serif';
  // Hostile count only matters mid-run; the title and game-over screens
  // keep the corner quiet.
  if (world.state === 'playing' || world.state === 'paused') {
    const remaining = enemiesRemaining(world);
    ctx.fillText(world.waveState === 'clear' ? 'CLEAR!' : `${remaining} HOSTILE${remaining === 1 ? '' : 'S'}`, VIEW_W - 24, 66);
  }

  // bottom-left: nova charges + forge meter
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('NOVA  [SPACE]', 24, PLAY_BOTTOM + 20);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < p.nova ? COLORS.gold : 'rgba(255,210,63,0.18)';
    ctx.beginPath();
    ctx.arc(30 + i * 22, PLAY_BOTTOM + 36, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(100, PLAY_BOTTOM + 30, 120, 8);
  ctx.fillStyle = COLORS.gold;
  ctx.fillRect(100, PLAY_BOTTOM + 30, 120 * (p.forge / 40), 8);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(`FORGE ${p.forge}/40`, 228, PLAY_BOTTOM + 38);

  // bottom-centre: combo (hidden on the title screen, where the demo's
  // own chain would be noise under the menu)
  if (world.state !== 'title' && (world.mult > 1 || world.combo > 0)) {
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`COMBO x${world.mult}  (${world.combo})`, VIEW_W / 2, PLAY_BOTTOM + 24);
    ctx.fillStyle = 'rgba(255,210,63,0.25)';
    ctx.fillRect(VIEW_W / 2 - 70, PLAY_BOTTOM + 30, 140, 5);
    ctx.fillStyle = COLORS.gold;
    ctx.fillRect(VIEW_W / 2 - 70, PLAY_BOTTOM + 30, 140 * Math.max(0, world.comboTimer / 3.5), 5);
  }

  // bottom-right: active power-ups
  ctx.textAlign = 'right';
  let py = PLAY_BOTTOM + 20;
  for (const [kind, t] of Object.entries(world.powerTimers)) {
    ctx.fillStyle = POWERUPS[kind].color;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(`${POWERUPS[kind].label} ${Math.ceil(t)}s`, VIEW_W - 24, py);
    py += 16;
  }
  if (Object.keys(world.powerTimers).length === 0) {
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('WASD MOVE · MOUSE AIM · HOLD CLICK TO FIRE', VIEW_W - 24, PLAY_BOTTOM + 20);
    ctx.fillText('P PAUSE · M MUTE · R RESTART', VIEW_W - 24, PLAY_BOTTOM + 38);
  }
}

function drawMiniShip(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = COLORS.player;
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-7, 7);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-7, -7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBanner(ctx, world) {
  const b = world.banner;
  const a = b.t < 0.2 ? b.t / 0.2 : b.t > b.dur - 0.3 ? Math.max(0, (b.dur - b.t) / 0.3) : 1;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.fillStyle = b.color;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.shadowColor = b.color;
  ctx.shadowBlur = 24;
  ctx.fillText(b.text, VIEW_W / 2, 330);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(b.sub, VIEW_W / 2, 366);
  ctx.restore();
}

function overlay(ctx, alpha) {
  ctx.fillStyle = `rgba(3,6,16,${alpha})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawTitle(ctx, world) {
  overlay(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('M A K E F U N   A R C A D E', VIEW_W / 2, 150);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.shadowColor = COLORS.cyan;
  ctx.shadowBlur = 30;
  ctx.fillText('STARFORGE', VIEW_W / 2, 240);
  ctx.fillText('SALVAGE', VIEW_W / 2, 322);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.cyan;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Blast the rocks. Grab the shards. Feed the forge. Survive the swarm.', VIEW_W / 2, 362);
  ctx.fillStyle = COLORS.text;
  ctx.font = '16px system-ui, sans-serif';
  const lines = [
    'WASD / ARROWS — fly   ·   MOUSE — aim   ·   HOLD CLICK — fire',
    'SPACE — nova blast (clears bullets, hurts everything nearby)',
    'Shards charge the forge: 40 shards = +1 nova. Chains build your combo multiplier.',
    'Mites chase · Weavers shoot · Splitters split · Sparks hunt · Stingers snipe',
    'Every 5th wave the DREADNOUGHT arrives. Bring it down for a fortune in shards.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 412 + i * 26));
  const pulse = 0.6 + 0.4 * Math.sin(world.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', VIEW_W / 2, 580);
  ctx.globalAlpha = 1;
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(`HIGH SCORE  ${String(world.hiScore).padStart(6, '0')}`, VIEW_W / 2, 616);
}

function drawPaused(ctx, world) {
  overlay(ctx, 0.6);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, 340);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Press P to resume · R to restart · M to mute', VIEW_W / 2, 384);
}

function drawGameOver(ctx, world) {
  overlay(ctx, 0.62);
  const g = world.gameOver;
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.danger;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.shadowColor = COLORS.danger;
  ctx.shadowBlur = 24;
  ctx.fillText('GAME OVER', VIEW_W / 2, 210);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', VIEW_W / 2, 258);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText(String(g.score).padStart(6, '0'), VIEW_W / 2, 336);
  if (g.newBest) {
    ctx.fillStyle = COLORS.ok;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('★ NEW HIGH SCORE ★', VIEW_W / 2, 372);
  }
  ctx.fillStyle = COLORS.text;
  ctx.font = '18px system-ui, sans-serif';
  const stats = [
    `WAVE REACHED  ${g.wave}`,
    `KILLS  ${g.kills}`,
    `SHARDS SALVAGED  ${g.shards}`,
    `ACCURACY  ${g.accuracy}%`,
    `BEST  ${String(g.best).padStart(6, '0')}`,
  ];
  stats.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 420 + i * 30));
  const pulse = 0.6 + 0.4 * Math.sin(world.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO FLY AGAIN', VIEW_W / 2, 612);
  ctx.globalAlpha = 1;
}
