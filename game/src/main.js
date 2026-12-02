// Boot and the frame loop. The canvas is scaled to the window with letterboxing; the
// simulation advances in fixed steps from world.js and render.js paints each frame.
// With ?shot=<scene>&seed=<n> in the address, it instead builds that screenshot scene
// and paints its single deterministic frame.

import { BEST_KEY, FIELD, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { render } from './render.js';
import { createShotWorld } from './shots.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, createWorld, startRun, stepAttract, stepWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

let view = { scale: 1, offsetX: 0, offsetY: 0 };
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
  view = {
    scale,
    offsetX: (canvas.width - FIELD.width * scale) / 2,
    offsetY: (canvas.height - FIELD.height * scale) / 2,
  };
}
window.addEventListener('resize', resize);
resize();

function toLogical(clientX, clientY) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  return {
    x: (clientX * dpr - view.offsetX) / view.scale,
    y: (clientY * dpr - view.offsetY) / view.scale,
  };
}

function loadBest() {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { localStorage.setItem(BEST_KEY, String(value)); } catch { /* private mode: play on */ }
}

let best = loadBest();
const audio = createAudio();
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

function paint(world) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#05060f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.offsetX, view.offsetY);
  render(ctx, world, best);
}

if (shotName) {
  const seed = Number(params.get('seed')) || 1;
  const world = createShotWorld(shotName, seed);
  paint(world);
  document.title = `Meteor Miner — ${shotName}`;
} else {
  const input = createInput(canvas, toLogical);
  const world = createWorld((Date.now() % 2147483647) | 0);
  let paused = false;
  let announced = '';

  const announce = (text) => {
    if (text !== announced) { announced = text; status.textContent = text; }
  };

  function moveFromInput() {
    const pod = world.pod;
    if (input.pointerActive) {
      const dx = input.pointerX - pod.x;
      const dy = input.pointerY - pod.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 8) return { x: 0, y: 0 };
      return { x: dx / dist, y: dy / dist };
    }
    return {
      x: (input.right ? 1 : 0) - (input.left ? 1 : 0),
      y: (input.down ? 1 : 0) - (input.up ? 1 : 0),
    };
  }

  function playEvents() {
    for (const event of world.events) {
      if (event === 'drill') audio.drill();
      else if (event === 'crystal') audio.crystal();
      else if (event === 'graze') audio.graze();
      else if (event === 'crash') audio.crash();
      else if (event === 'repair') audio.repair();
      else if (event === 'wave') audio.wave();
      else if (event === 'over') { audio.over(); if (world.score > best) { best = world.score; saveBest(best); } }
    }
    world.events.length = 0;
  }

  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min(0.25, (now - last) / 1000);
    last = now;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      if (input.pausePressed && world.screen === SCREEN_PLAY) paused = !paused;
      if (!paused) {
        if (world.screen === SCREEN_TITLE) {
          stepAttract(world);
          world.time += STEP;
          if (input.confirmPressed) { audio.unlock(); startRun(world); }
        } else if (world.screen === SCREEN_PLAY) {
          stepWorld(world, moveFromInput());
        } else if (world.screen === SCREEN_OVER) {
          stepWorld(world, { x: 0, y: 0 });
          world.time += STEP;
          if (input.confirmPressed) startRun(world);
        }
        playEvents();
      }
      input.endFrame();
    }
    paint(world);
    if (paused) {
      ctx.setTransform(view.scale, 0, 0, view.scale, view.offsetX, view.offsetY);
      ctx.fillStyle = 'rgba(5, 6, 18, 0.6)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.fillStyle = '#f4f7ff';
      ctx.font = '700 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 20);
      ctx.font = '500 18px system-ui, sans-serif';
      ctx.fillText('Press P to resume', FIELD.width / 2, FIELD.height / 2 + 24);
      ctx.textAlign = 'left';
    }
    announce(
      world.screen === SCREEN_TITLE ? 'Meteor Miner title screen. Press Enter to launch.'
      : world.screen === SCREEN_OVER ? `Game over. Final score ${world.score}. Press Enter to fly again.`
      : `Wave ${world.wave}. Score ${world.score}. Hull ${world.pod.hull} of 3.`,
    );
  }
  requestAnimationFrame(frame);
}
