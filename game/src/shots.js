// The screenshot scenes behind ?shot=start|play|frenzy|end. Each scene runs the real rules
// forward from a fresh world for a fixed number of steps, steered by a pilot, so the frame
// is what a real game looks like and the same seed always gives the same frame. The play
// and frenzy scenes use a careful pilot that drills ore and dodges obsidian; the end
// scene uses a reckless one that rams the shards, as a hurried player does.

import { FIELD, POD, STEP } from './config.js';
import { KIND_OBSIDIAN, SCREEN_OVER, createWorld, scrollSpeed, startRun, stepAttract, stepWorld } from './world.js';

const LOOK_AHEAD = 0.45;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/** The ore or crystal the pilot most wants: near, and still above the pod so it will arrive. */
function pickTarget(world) {
  const pod = world.pod;
  let target = null;
  let best = Infinity;
  for (const item of world.items) {
    if (!item.active || item.kind === KIND_OBSIDIAN) continue;
    const cost = Math.abs(item.x - pod.x) + Math.abs(item.y - pod.y) * 0.6 + (item.y > pod.y + 30 ? 500 : 0);
    if (cost < best) { best = cost; target = item; }
  }
  return target;
}

/** A careful pilot: roll each of the nine moves forward in samples, punish any that meet an obsidian shard, then reward progress toward the target. */
function carefulPilot(world) {
  const pod = world.pod;
  const fall = scrollSpeed(world);
  const target = pickTarget(world);
  const samples = [0.12, 0.24, 0.36, LOOK_AHEAD];
  let bestMove = { x: 0, y: 0 };
  let bestValue = -Infinity;
  for (const dx of [-1, 0, 1]) {
    for (const dy of [-1, 0, 1]) {
      let value = 0;
      for (const t of samples) {
        const nx = clamp(pod.x + dx * POD.speed * t, POD.radius, FIELD.width - POD.radius);
        const ny = clamp(pod.y + dy * POD.speed * t, POD.radius + 40, FIELD.height - POD.radius);
        for (const item of world.items) {
          if (!item.active || item.kind !== KIND_OBSIDIAN) continue;
          const iy = item.y + (fall + item.radius * 1.1) * t;
          const ix = item.x + item.drift * t;
          const dist = Math.hypot(ix - nx, iy - ny);
          const danger = item.radius + POD.radius + 12;
          if (dist < danger) value -= (5000 + (danger - dist) * 60) * (1.2 - t);
          else if (dist < danger + 54) value -= (danger + 54 - dist) * 0.8;
        }
        if (t === LOOK_AHEAD) {
          for (const item of world.items) {
            if (!item.active || item.kind === KIND_OBSIDIAN) continue;
            const iy = item.y + (fall + item.radius * 1.1) * t;
            const ix = item.x + item.drift * t;
            if (Math.hypot(ix - nx, iy - ny) < item.radius + POD.radius + 26) value += item.kind === 'crystal' ? 200 : 280;
          }
          if (target) {
            const ty = target.y + (fall + target.radius * 1.1) * t;
            value -= Math.hypot(target.x - nx, ty - ny) * 0.25;
          } else {
            value -= Math.abs(nx - FIELD.width / 2) * 0.02;
          }
        }
      }
      if (value > bestValue) { bestValue = value; bestMove = { x: dx, y: dy }; }
    }
  }
  return bestMove;
}

/** A reckless pilot: chase the nearest obsidian shard and ram it. */
function recklessPilot(world) {
  const pod = world.pod;
  let target = null;
  let best = Infinity;
  for (const item of world.items) {
    if (!item.active || item.kind !== KIND_OBSIDIAN) continue;
    const dist = Math.hypot(item.x - pod.x, item.y - pod.y);
    if (dist < best) { best = dist; target = item; }
  }
  if (!target) return { x: 0, y: 0 };
  return {
    x: Math.sign(target.x - pod.x),
    y: target.y > pod.y ? 1 : target.y < pod.y - 20 ? -1 : 0,
  };
}

function runSteps(world, steps, pilot) {
  for (let i = 0; i < steps; i++) {
    stepWorld(world, pilot(world));
    world.events.length = 0;
  }
}

/** Build the world for one named scene, already stepped to the frame worth photographing. */
export function createShotWorld(name, seed) {
  const world = createWorld(seed);
  if (name === 'start') {
    for (let i = 0; i < 60 * 4; i++) { stepAttract(world); world.time += STEP; }
    return world;
  }
  startRun(world);
  if (name === 'play') {
    runSteps(world, 60 * 29, carefulPilot);
  } else if (name === 'frenzy') {
    runSteps(world, 60 * 52, carefulPilot);
  } else if (name === 'end') {
    // A real run first, so the game-over panel carries a real score; then the reckless pilot takes over.
    runSteps(world, 60 * 35, carefulPilot);
    let steps = 0;
    while (world.screen !== SCREEN_OVER && steps < 60 * 150) {
      stepWorld(world, recklessPilot(world));
      world.events.length = 0;
      steps++;
    }
    // Let the explosion breathe for a moment behind the game-over panel.
    for (let i = 0; i < 24; i++) { stepWorld(world, { x: 0, y: 0 }); world.time += STEP; }
  }
  return world;
}
