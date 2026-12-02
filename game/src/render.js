// All drawing: the parallax starfield and nebulas, the belt items, the pod, particles,
// the HUD and the three screens. The world module owns the rules; this file only reads
// state and paints it, in a fixed 1280x720 logical space the caller scales to the window.

import { FIELD, FONT, PALETTE, POD } from './config.js';
import { KIND_CRYSTAL, KIND_OBSIDIAN, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

// Star layers, fixed at module load: three depths drifting at different speeds.
const STAR_LAYERS = [0.25, 0.55, 1].map((speed, layer) => {
  const stars = [];
  let s = 1234 + layer * 777;
  const next = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 70; i++) stars.push({ x: next() * FIELD.width, y: next() * FIELD.height, r: 0.8 + next() * (layer + 1) });
  return { speed, stars };
});

function hash(n) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function drawBackground(ctx, world) {
  const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  gradient.addColorStop(0, PALETTE.spaceTop);
  gradient.addColorStop(1, PALETTE.spaceBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  // Nebula blobs drift slowly downward.
  const blobs = [
    { x: 240, y: 140, r: 260, color: PALETTE.nebulaA, speed: 9 },
    { x: 1020, y: 420, r: 320, color: PALETTE.nebulaB, speed: 13 },
    { x: 700, y: 640, r: 220, color: PALETTE.nebulaA, speed: 7 },
  ];
  for (const blob of blobs) {
    const y = ((blob.y + world.time * blob.speed) % (FIELD.height + blob.r * 2)) - blob.r;
    const radial = ctx.createRadialGradient(blob.x, y, 0, blob.x, y, blob.r);
    radial.addColorStop(0, blob.color);
    radial.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = radial;
    ctx.fillRect(blob.x - blob.r, y - blob.r, blob.r * 2, blob.r * 2);
  }

  ctx.fillStyle = PALETTE.star;
  for (const layer of STAR_LAYERS) {
    const offset = (world.time * 160 * layer.speed) % FIELD.height;
    for (const star of layer.stars) {
      const y = (star.y + offset) % FIELD.height;
      ctx.globalAlpha = 0.35 + layer.speed * 0.5;
      ctx.beginPath();
      ctx.arc(star.x, y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function rockPath(ctx, radius, seed) {
  const points = 9;
  ctx.beginPath();
  for (let i = 0; i <= points; i++) {
    const angle = (i / points) * Math.PI * 2;
    const r = radius * (0.78 + hash(seed + i * 3.7) * 0.34);
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawOre(ctx, item) {
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.rotate(item.spin);
  rockPath(ctx, item.radius, item.seed);
  ctx.fillStyle = PALETTE.oreRock;
  ctx.fill();
  ctx.strokeStyle = PALETTE.oreRockDark;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Glowing ore specks embedded in the rock.
  for (let i = 0; i < 4; i++) {
    const angle = hash(item.seed + i * 11.3) * Math.PI * 2;
    const dist = item.radius * (0.25 + hash(item.seed + i * 5.1) * 0.45);
    const x = Math.cos(angle) * dist;
    const y = Math.sin(angle) * dist;
    ctx.beginPath();
    ctx.arc(x, y, 2.4 + hash(item.seed + i) * 2.6, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.oreGlow;
    ctx.shadowColor = PALETTE.oreGlow;
    ctx.shadowBlur = 9;
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

function drawObsidian(ctx, item) {
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.rotate(item.spin);
  const points = 7;
  ctx.beginPath();
  for (let i = 0; i <= points; i++) {
    const angle = (i / points) * Math.PI * 2;
    const r = item.radius * (i % 2 === 0 ? 1 : 0.55 + hash(item.seed + i) * 0.2);
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = PALETTE.obsidian;
  ctx.shadowColor = PALETTE.obsidianEdge;
  ctx.shadowBlur = 14;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = PALETTE.obsidianEdge;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

function drawCrystal(ctx, item, time) {
  const pulse = 1 + Math.sin(time * 5 + item.seed) * 0.12;
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.scale(pulse, pulse);
  ctx.rotate(Math.PI / 4);
  const r = item.radius * 0.82;
  ctx.fillStyle = PALETTE.crystal;
  ctx.shadowColor = PALETTE.crystal;
  ctx.shadowBlur = 16;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.crystalCore;
  ctx.fillRect(-r * 0.45, -r * 0.45, r * 0.9, r * 0.9);
  ctx.restore();
}

function drawPod(ctx, world) {
  const pod = world.pod;
  if (pod.dead) return;
  ctx.save();
  ctx.translate(pod.x, pod.y + (world.screen === SCREEN_TITLE ? Math.sin(world.time * 2) * 6 : 0));
  ctx.rotate(pod.tilt);
  if (pod.invulnerable > 0 && Math.floor(world.time * 14) % 2 === 0) ctx.globalAlpha = 0.35;

  // Exhaust flame, flickering with time.
  const flame = 16 + Math.sin(world.time * 31) * 5 + Math.max(0, -pod.tilt) * 6;
  ctx.beginPath();
  ctx.moveTo(-9, -POD.radius - 2);
  ctx.lineTo(0, -POD.radius - 4 - flame);
  ctx.lineTo(9, -POD.radius - 2);
  ctx.closePath();
  ctx.fillStyle = PALETTE.podFlame;
  ctx.shadowColor = PALETTE.podFlame;
  ctx.shadowBlur = 12;
  ctx.fill();
  ctx.shadowBlur = 0;

  // Side fins.
  ctx.fillStyle = '#7fb51f';
  ctx.beginPath();
  ctx.moveTo(-POD.radius - 8, 6);
  ctx.lineTo(-POD.radius + 4, -4);
  ctx.lineTo(-POD.radius + 4, 14);
  ctx.closePath();
  ctx.moveTo(POD.radius + 8, 6);
  ctx.lineTo(POD.radius - 4, -4);
  ctx.lineTo(POD.radius - 4, 14);
  ctx.closePath();
  ctx.fill();

  // Body.
  ctx.beginPath();
  ctx.arc(0, 0, POD.radius, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.podBody;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#5d8a12';
  ctx.stroke();

  // Cockpit.
  ctx.beginPath();
  ctx.arc(0, -5, 9, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.podCabin;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-3, -8, 3, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(190, 242, 255, 0.85)';
  ctx.fill();

  // The drill: a spinning cone under the pod.
  const spin = Math.floor(world.time * 18) % 2 === 0 ? 1 : -1;
  ctx.beginPath();
  ctx.moveTo(-11, POD.radius - 4);
  ctx.lineTo(11, POD.radius - 4);
  ctx.lineTo(0, POD.radius + 20);
  ctx.closePath();
  ctx.fillStyle = '#cfd8dc';
  ctx.fill();
  ctx.strokeStyle = '#78909c';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-6 * spin, POD.radius + 3);
  ctx.lineTo(6 * spin, POD.radius + 3);
  ctx.stroke();
  ctx.restore();
}

function heart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 20, size / 20);
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.bezierCurveTo(-11, -3, -7, -11, 0, -5);
  ctx.bezierCurveTo(7, -11, 11, -3, 0, 6);
  ctx.closePath();
  ctx.fillStyle = filled ? PALETTE.danger : 'rgba(255, 84, 112, 0.22)';
  ctx.fill();
  ctx.restore();
}

function drawHud(ctx, world) {
  ctx.textBaseline = 'top';
  // Score, top centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 40px ${FONT}`;
  ctx.fillText(String(world.score), FIELD.width / 2, 14);
  ctx.font = `600 13px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('SCORE', FIELD.width / 2, 58);
  if (world.combo >= 2) {
    ctx.font = `700 20px ${FONT}`;
    ctx.fillStyle = PALETTE.oreGlow;
    ctx.fillText(`COMBO x${Math.min(world.combo, 8)}`, FIELD.width / 2, 78);
  }
  // Hull hearts, top-left corner.
  for (let i = 0; i < POD.startHull; i++) heart(ctx, 34 + i * 34, 34, 26, i < world.pod.hull);
  ctx.textAlign = 'left';
  ctx.font = `600 13px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('HULL', 22, 58);
  // Wave, top-right corner.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 28px ${FONT}`;
  ctx.fillText(`WAVE ${world.wave}`, FIELD.width - 22, 16);
  ctx.font = `600 13px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`crystals ${world.crystals} · drilled ${world.drilled}`, FIELD.width - 22, 50);
  ctx.textAlign = 'left';
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(154, 167, 199, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTitle(ctx, world, best) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `900 92px ${FONT}`;
  ctx.fillStyle = PALETTE.oreGlow;
  ctx.shadowColor = PALETTE.oreGlow;
  ctx.shadowBlur = 26;
  ctx.fillText('METEOR', FIELD.width / 2, 96);
  ctx.fillStyle = PALETTE.podBody;
  ctx.shadowColor = PALETTE.podBody;
  ctx.fillText('MINER', FIELD.width / 2, 192);
  ctx.shadowBlur = 0;
  ctx.font = `600 21px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('Dive the belt. Drill the amber ore. Dodge the obsidian. Bring home the crystals.', FIELD.width / 2, 306);
  ctx.font = `500 18px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Fly with the arrow keys, WASD, or your mouse — drilling ore builds a combo multiplier.', FIELD.width / 2, 630);
  ctx.fillText('Every 12 crystals repairs one hull. Three hits and the pod is scrap.', FIELD.width / 2, 658);
  if (Math.floor(world.time * 1.6) % 2 === 0) {
    ctx.font = `700 24px ${FONT}`;
    ctx.fillStyle = PALETTE.crystal;
    ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', FIELD.width / 2, 496);
  }
  if (best > 0) {
    ctx.font = `600 17px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Best score: ${best}`, FIELD.width / 2, 688);
  }
  ctx.textAlign = 'left';
}

function drawOver(ctx, world, best) {
  ctx.fillStyle = 'rgba(5, 6, 18, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  panel(ctx, FIELD.width / 2 - 300, 150, 600, 420);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `900 56px ${FONT}`;
  ctx.fillStyle = PALETTE.danger;
  ctx.fillText('POD LOST', FIELD.width / 2, 182);
  ctx.font = `700 64px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(String(world.score), FIELD.width / 2, 258);
  ctx.font = `600 15px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('FINAL SCORE', FIELD.width / 2, 330);
  ctx.font = `500 20px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`Reached wave ${world.wave} · drilled ${world.drilled} ore · ${world.crystals} crystals`, FIELD.width / 2, 372);
  ctx.fillText(`Best combo x${Math.min(world.bestCombo, 8)} · all-time best ${Math.max(best, world.score)}`, FIELD.width / 2, 404);
  if (Math.floor(world.time * 1.6) % 2 === 0) {
    ctx.font = `700 22px ${FONT}`;
    ctx.fillStyle = PALETTE.crystal;
    ctx.fillText('PRESS ENTER OR CLICK TO FLY AGAIN', FIELD.width / 2, 486);
  }
  ctx.textAlign = 'left';
}

function drawWaveBanner(ctx, world) {
  if (world.waveBanner <= 0 || world.screen !== SCREEN_PLAY) return;
  const t = world.waveBanner / 1.6;
  ctx.save();
  ctx.globalAlpha = Math.min(1, t * 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 64px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.shadowColor = PALETTE.obsidianEdge;
  ctx.shadowBlur = 22;
  ctx.fillText(`WAVE ${world.wave}`, FIELD.width / 2, 240);
  ctx.restore();
  ctx.textAlign = 'left';
}

/** Paint one frame. `best` is the stored best score, shown on the title and game-over screens. */
export function render(ctx, world, best) {
  ctx.save();
  if (world.shake > 0) {
    const m = world.shake * 14;
    ctx.translate((hash(world.time * 91) - 0.5) * m, (hash(world.time * 57 + 4) - 0.5) * m);
  }
  drawBackground(ctx, world);
  for (const item of world.items) {
    if (!item.active) continue;
    if (item.kind === KIND_CRYSTAL) drawCrystal(ctx, item, world.time);
    else if (item.kind === KIND_OBSIDIAN) drawObsidian(ctx, item);
    else drawOre(ctx, item);
  }
  drawPod(ctx, world);
  for (const p of world.particles) {
    if (!p.active) continue;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of world.floaters) {
    if (!f.active) continue;
    ctx.globalAlpha = Math.min(1, f.life / 0.45);
    ctx.font = `700 19px ${FONT}`;
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';

  if (world.screen === SCREEN_PLAY) drawHud(ctx, world);
  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world, best);
  if (world.screen === SCREEN_OVER) drawOver(ctx, world, best);
  drawWaveBanner(ctx, world);
  ctx.restore();
}

export { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE };
