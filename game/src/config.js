// Every tuning number and colour for Meteor Miner in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule depends on the
// screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const POD = {
  radius: 22,
  speed: 520,
  invulnerableSeconds: 1.6,
  startHull: 3,
};

export const SCROLL = {
  base: 150,
  perWave: 26,
  max: 430,
};

/** Seconds a wave lasts before the next one arrives faster and denser. */
export const WAVE_SECONDS = 15;

export const ORE = {
  minRadius: 20,
  maxRadius: 44,
  points: 10,
  spawnInterval: 0.62,
};

export const OBSIDIAN = {
  minRadius: 18,
  maxRadius: 40,
  spawnInterval: 1.05,
  grazePoints: 5,
  grazeDistance: 26,
};

export const CRYSTAL = {
  radius: 13,
  points: 25,
  spawnInterval: 2.6,
  comboForRepair: 12,
};

/** How many world things can exist at once; pools are allocated once, at boot. */
export const POOL_SIZE = 96;
export const PARTICLE_POOL = 420;

export const PALETTE = {
  spaceTop: '#0b1030',
  spaceBottom: '#1c0f38',
  nebulaA: 'rgba(88, 60, 180, 0.20)',
  nebulaB: 'rgba(20, 120, 160, 0.16)',
  star: '#dfe8ff',
  podBody: '#b8f53d',
  podCabin: '#17301f',
  podFlame: '#ff9f1c',
  oreRock: '#8a5a33',
  oreRockDark: '#6e4525',
  oreGlow: '#ffc53d',
  obsidian: '#3d2b56',
  obsidianEdge: '#9b5de5',
  crystal: '#35f1ff',
  crystalCore: '#e8feff',
  text: '#f4f7ff',
  muted: '#9aa7c7',
  danger: '#ff5470',
  panel: 'rgba(10, 14, 34, 0.72)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'meteor-miner.best';
