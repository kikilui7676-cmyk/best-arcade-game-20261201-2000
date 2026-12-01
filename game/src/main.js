// STARFORGE SALVAGE — boot and frame loop.
// One clear job: own the canvas, the clock and the state transitions, and
// hand everything else to the modules that do it: input reads the devices,
// world.js simulates, render.js draws, audio.js makes the noise.
//
//   ?shot=start|play|boss|end&seed=N   stages a fixed scene for screenshots
//   (no shot parameter: the normal game, title screen first)

import { VIEW_H, VIEW_W } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { drawWorld } from './render.js';
import { stageShot } from './shots.js';
import { createWorld, fireNova, startGame, updateWorld } from './world.js';

const STEP = 1 / 60;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 1) >>> 0 || 1;

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const sfx = new SoundBank();
const input = new Input(canvas);

// A staged scene (screenshots) or a fresh attract-mode world (normal play).
const world = shot ? stageShot(shot, seed) : createWorld((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0);
if (shot === 'play' || shot === 'boss') {
  // Staged action keeps playing itself so the frame stays alive.
  world.autopilot = true;
}
window.__starforge = { world, sfx, input };

let accumulator = 0;
let last = performance.now();

function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  accumulator += elapsed;
  while (accumulator >= STEP) {
    accumulator -= STEP;
    tick();
  }
  drawWorld(ctx, world);
  requestAnimationFrame(frame);
}

function tick() {
  // Global keys, whatever the state. wasPlaying is captured first: pressing
  // Space on the title screen starts the game and must not also fire a nova.
  const wasPlaying = world.state === 'playing';
  if (input.wasPressed('KeyM')) {
    const muted = sfx.toggleMute();
    document.getElementById('mute-note').textContent = muted ? 'MUTED — press M to unmute' : '';
  }
  if (input.wasPressed('KeyP') && world.state === 'playing') {
    world.state = 'paused';
  } else if (input.wasPressed('KeyP') && world.state === 'paused') {
    world.state = 'playing';
  }
  if (input.wasPressed('KeyR') && (world.state === 'playing' || world.state === 'paused' || world.state === 'gameover')) {
    sfx.ensure();
    startGame(world, sfx);
  }
  if (input.wasPressed('Space') && wasPlaying) {
    sfx.ensure();
    fireNova(world, sfx);
  }
  if (world.state === 'title' && (input.wasPressed('Enter', 'Space') || input.wasClicked())) {
    sfx.ensure();
    startGame(world, sfx);
  } else if (world.state === 'gameover' && (input.wasPressed('Enter', 'Space') || input.wasClicked())) {
    sfx.ensure();
    startGame(world, sfx);
  }
  // A click anywhere also wakes the audio context, so the first laser is heard.
  if (input.wasClicked()) sfx.ensure();

  updateWorld(world, input, sfx, STEP);
  input.endFrame();
}

requestAnimationFrame(frame);
