// The simulation: the pod, the falling belt of ore rocks, obsidian shards and energy
// crystals, particles and floating score text. Everything moves in fixed steps and all
// randomness comes from the seeded generator handed in at creation, so a run is fully
// repeatable. Rendering lives in render.js; this file never touches the canvas.

import { CRYSTAL, FIELD, OBSIDIAN, ORE, PARTICLE_POOL, POD, POOL_SIZE, SCROLL, STEP, WAVE_SECONDS } from './config.js';
import { between, betweenInt, createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

export const KIND_ORE = 'ore';
export const KIND_OBSIDIAN = 'obsidian';
export const KIND_CRYSTAL = 'crystal';

export function createWorld(seed) {
  const random = createRandom(seed);
  const items = [];
  for (let i = 0; i < POOL_SIZE; i++) {
    items.push({ active: false, kind: KIND_ORE, x: 0, y: 0, radius: 20, spin: 0, spinRate: 0, drift: 0, seed: 0, grazed: false });
  }
  const particles = [];
  for (let i = 0; i < PARTICLE_POOL; i++) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, color: '#ffffff', gravity: 0 });
  }
  const floaters = [];
  for (let i = 0; i < 24; i++) floaters.push({ active: false, x: 0, y: 0, life: 0, text: '', color: '#ffffff' });

  const world = {
    screen: SCREEN_TITLE,
    time: 0,
    score: 0,
    combo: 0,
    bestCombo: 0,
    crystals: 0,
    drilled: 0,
    wave: 1,
    waveTime: 0,
    waveBanner: 0,
    shake: 0,
    pod: { x: FIELD.width / 2, y: FIELD.height - 150, hull: POD.startHull, invulnerable: 0, tilt: 0, dead: false },
    items,
    particles,
    floaters,
    spawn: { ore: 0.3, obsidian: 1.2, crystal: 2 },
    random,
    events: [],
  };
  return world;
}

export function startRun(world) {
  world.screen = SCREEN_PLAY;
  world.time = 0;
  world.score = 0;
  world.combo = 0;
  world.bestCombo = 0;
  world.crystals = 0;
  world.drilled = 0;
  world.wave = 1;
  world.waveTime = 0;
  world.waveBanner = 1.6;
  world.shake = 0;
  world.pod.x = FIELD.width / 2;
  world.pod.y = FIELD.height - 150;
  world.pod.hull = POD.startHull;
  world.pod.invulnerable = 0;
  world.pod.dead = false;
  for (const item of world.items) item.active = false;
  for (const p of world.particles) p.active = false;
  for (const f of world.floaters) f.active = false;
  world.spawn.ore = 0.25;
  world.spawn.obsidian = 1.4;
  world.spawn.crystal = 1.8;
  world.events.length = 0;
}

export function scrollSpeed(world) {
  return Math.min(SCROLL.max, SCROLL.base + (world.wave - 1) * SCROLL.perWave);
}

function freeItem(world) {
  for (const item of world.items) if (!item.active) return item;
  return null;
}

function spawnItem(world, kind) {
  const item = freeItem(world);
  if (!item) return;
  const random = world.random;
  item.active = true;
  item.kind = kind;
  item.grazed = false;
  item.seed = random() * 1000;
  item.spin = random() * Math.PI * 2;
  item.drift = between(random, -26, 26);
  if (kind === KIND_ORE) item.radius = between(random, ORE.minRadius, ORE.maxRadius);
  else if (kind === KIND_OBSIDIAN) item.radius = between(random, OBSIDIAN.minRadius, OBSIDIAN.maxRadius);
  else item.radius = CRYSTAL.radius + between(random, -2, 3);
  item.x = between(random, item.radius + 6, FIELD.width - item.radius - 6);
  item.y = -item.radius - between(random, 0, 60);
  item.spinRate = between(random, -0.9, 0.9);
}

export function burst(world, x, y, color, count, speed, size, life, gravity = 0) {
  const random = world.random;
  let made = 0;
  for (const p of world.particles) {
    if (made >= count) break;
    if (p.active) continue;
    const angle = random() * Math.PI * 2;
    const v = between(random, speed * 0.25, speed);
    p.active = true;
    p.x = x; p.y = y;
    p.vx = Math.cos(angle) * v;
    p.vy = Math.sin(angle) * v;
    p.maxLife = p.life = between(random, life * 0.5, life);
    p.size = between(random, size * 0.5, size);
    p.color = color;
    p.gravity = gravity;
    made++;
  }
}

function floater(world, x, y, text, color) {
  for (const f of world.floaters) {
    if (f.active) continue;
    f.active = true;
    f.x = x; f.y = y;
    f.life = 0.9;
    f.text = text;
    f.color = color;
    return;
  }
}

function damagePod(world) {
  const pod = world.pod;
  pod.hull -= 1;
  pod.invulnerable = POD.invulnerableSeconds;
  world.combo = 0;
  world.shake = 0.55;
  burst(world, pod.x, pod.y, '#ff5470', 26, 320, 5, 0.7, 300);
  burst(world, pod.x, pod.y, '#ffd166', 14, 220, 4, 0.5, 200);
  world.events.push('crash');
  if (pod.hull <= 0) {
    pod.dead = true;
    world.screen = SCREEN_OVER;
    burst(world, pod.x, pod.y, '#b8f53d', 46, 420, 6, 1.1, 260);
    world.events.push('over');
  }
}

/** Advance the world by one fixed step. `move` is {x, y} in -1..1 from input or a pilot. */
export function stepWorld(world, move) {
  const pod = world.pod;
  if (world.screen === SCREEN_PLAY) {
    world.time += STEP;
    world.waveTime += STEP;
    if (world.waveTime >= WAVE_SECONDS) {
      world.waveTime = 0;
      world.wave += 1;
      world.waveBanner = 1.6;
      world.events.push('wave');
    }
    // Pod movement: velocity toward the input direction, clamped to the field.
    pod.x += move.x * POD.speed * STEP;
    pod.y += move.y * POD.speed * STEP;
    pod.x = Math.max(POD.radius, Math.min(FIELD.width - POD.radius, pod.x));
    pod.y = Math.max(POD.radius + 40, Math.min(FIELD.height - POD.radius, pod.y));
    pod.tilt += ((move.x * 0.35) - pod.tilt) * 0.2;
    if (pod.invulnerable > 0) pod.invulnerable -= STEP;

    // Spawning, faster and denser each wave.
    const density = 1 + (world.wave - 1) * 0.13;
    world.spawn.ore -= STEP;
    world.spawn.obsidian -= STEP;
    world.spawn.crystal -= STEP;
    if (world.spawn.ore <= 0) { spawnItem(world, KIND_ORE); world.spawn.ore = ORE.spawnInterval / density * between(world.random, 0.6, 1.3); }
    if (world.spawn.obsidian <= 0) { spawnItem(world, KIND_OBSIDIAN); world.spawn.obsidian = OBSIDIAN.spawnInterval / density * between(world.random, 0.65, 1.3); }
    if (world.spawn.crystal <= 0) { spawnItem(world, KIND_CRYSTAL); world.spawn.crystal = CRYSTAL.spawnInterval * between(world.random, 0.7, 1.4); }
  }

  const fall = scrollSpeed(world) + (world.screen === SCREEN_TITLE ? -60 : 0);
  for (const item of world.items) {
    if (!item.active) continue;
    item.y += (fall + item.radius * 1.1) * STEP;
    item.x += item.drift * STEP;
    item.spin += item.spinRate * STEP;
    if (item.x < item.radius) { item.x = item.radius; item.drift = Math.abs(item.drift); }
    if (item.x > FIELD.width - item.radius) { item.x = FIELD.width - item.radius; item.drift = -Math.abs(item.drift); }
    if (item.y - item.radius > FIELD.height + 30) { item.active = false; continue; }
    if (world.screen !== SCREEN_PLAY || pod.dead) continue;

    const dx = item.x - pod.x;
    const dy = item.y - pod.y;
    const dist = Math.hypot(dx, dy);
    const hitDist = item.radius + POD.radius - 6;
    if (item.kind === KIND_ORE && dist < hitDist) {
      item.active = false;
      world.combo += 1;
      world.bestCombo = Math.max(world.bestCombo, world.combo);
      world.drilled += 1;
      const gained = ORE.points * Math.min(world.combo, 8);
      world.score += gained;
      burst(world, item.x, item.y, '#ffc53d', 12, 240, 4, 0.55, 240);
      burst(world, item.x, item.y, '#8a5a33', 8, 170, 6, 0.7, 300);
      floater(world, item.x, item.y - item.radius, `+${gained}`, '#ffc53d');
      world.events.push('drill');
    } else if (item.kind === KIND_CRYSTAL && dist < hitDist + 4) {
      item.active = false;
      world.crystals += 1;
      world.score += CRYSTAL.points;
      burst(world, item.x, item.y, '#35f1ff', 14, 200, 4, 0.6, -60);
      floater(world, item.x, item.y - 16, `+${CRYSTAL.points}`, '#35f1ff');
      world.events.push('crystal');
      if (world.crystals % CRYSTAL.comboForRepair === 0 && pod.hull < POD.startHull) {
        pod.hull += 1;
        floater(world, pod.x, pod.y - 44, 'HULL +1', '#b8f53d');
        world.events.push('repair');
      }
    } else if (item.kind === KIND_OBSIDIAN) {
      if (dist < hitDist) {
        item.active = false;
        if (pod.invulnerable <= 0) damagePod(world);
      } else if (!item.grazed && dist < hitDist + OBSIDIAN.grazeDistance && item.y > pod.y - 10) {
        item.grazed = true;
        world.score += OBSIDIAN.grazePoints;
        floater(world, pod.x, pod.y - 40, `GRAZE +${OBSIDIAN.grazePoints}`, '#9b5de5');
        world.events.push('graze');
      }
    }
  }

  for (const p of world.particles) {
    if (!p.active) continue;
    p.life -= STEP;
    if (p.life <= 0) { p.active = false; continue; }
    p.vy += p.gravity * STEP;
    p.x += p.vx * STEP;
    p.y += p.vy * STEP + fall * 0.35 * STEP;
  }
  for (const f of world.floaters) {
    if (!f.active) continue;
    f.life -= STEP;
    f.y -= 44 * STEP;
    if (f.life <= 0) f.active = false;
  }
  if (world.waveBanner > 0) world.waveBanner -= STEP;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - STEP * 1.4);
}

/** On the title screen the belt still drifts by, as an attract mode behind the logo. */
export function stepAttract(world) {
  if (world.spawn.ore <= 0) { spawnItem(world, KIND_ORE); world.spawn.ore = 0.5; }
  if (world.spawn.obsidian <= 0) { spawnItem(world, KIND_OBSIDIAN); world.spawn.obsidian = 1.6; }
  if (world.spawn.crystal <= 0) { spawnItem(world, KIND_CRYSTAL); world.spawn.crystal = 2.4; }
  world.spawn.ore -= STEP;
  world.spawn.obsidian -= STEP;
  world.spawn.crystal -= STEP;
  stepWorld(world, { x: 0, y: 0 });
}

export { STEP };
