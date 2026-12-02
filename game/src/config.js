// Lantern Deep — tuning and palette. One place for every number the game
// balances on, so waves, speeds and scores can be retuned without touching
// the simulation code.
export const VIEW = { width: 1280, height: 720 };

export const PALETTE = {
  deepTop: '#04101f',
  deepMid: '#07283d',
  deepBottom: '#0a3a4a',
  glowCyan: '#5ef2e2',
  glowGold: '#ffd166',
  glowPink: '#ff6b9d',
  glowViolet: '#b388ff',
  danger: '#ff5252',
  ink: '#eafcff',
  dim: '#8fb8c4',
};

export const PLAYER = {
  radius: 22,
  accel: 2600,
  maxSpeed: 430,
  drag: 0.86,
  fireInterval: 0.14,
  bulletSpeed: 780,
  bulletDamage: 1,
  dashSpeed: 980,
  dashTime: 0.16,
  dashCooldown: 1.1,
  invulnerableTime: 1.6,
  startLives: 3,
};

export const SCORING = {
  drifter: 100,
  darter: 150,
  spinner: 200,
  hunter: 300,
  boss: 5000,
  orb: 50,
  waveClear: 500,
  proximityBonus: 25,
  comboWindow: 2.2,
  comboCap: 12,
};

// Wave table: each wave names how many of each hunter the director may
// release, how fast they arrive, and whether the Gloomwhale surfaces.
export const WAVES = [
  { drifters: 6, darters: 0, spinners: 0, hunters: 0, interval: 1.15, boss: false },
  { drifters: 9, darters: 3, spinners: 0, hunters: 0, interval: 1.0, boss: false },
  { drifters: 10, darters: 5, spinners: 3, hunters: 0, interval: 0.9, boss: false },
  { drifters: 12, darters: 7, spinners: 5, hunters: 2, interval: 0.8, boss: false },
  { drifters: 8, darters: 6, spinners: 6, hunters: 3, interval: 0.75, boss: true },
  { drifters: 14, darters: 9, spinners: 7, hunters: 4, interval: 0.68, boss: false },
  { drifters: 16, darters: 11, spinners: 9, hunters: 5, interval: 0.62, boss: false },
  { drifters: 12, darters: 10, spinners: 10, hunters: 6, interval: 0.58, boss: true },
];

export function waveSpec(wave) {
  if (wave <= WAVES.length) return WAVES[wave - 1];
  const last = WAVES[WAVES.length - 1];
  const extra = wave - WAVES.length;
  return {
    drifters: last.drifters + extra * 2,
    darters: last.darters + extra,
    spinners: last.spinners + extra,
    hunters: last.hunters + Math.floor(extra / 2),
    interval: Math.max(0.42, last.interval - extra * 0.03),
    boss: wave % 5 === 0,
  };
}

// Depth in metres grows with the wave so the HUD can show the dive getting
// deeper as the game escalates.
export function depthForWave(wave) {
  return 120 + (wave - 1) * 85;
}

export const ORB = { radius: 9, magnetRadius: 170, life: 9, value: SCORING.orb };
export const BULLET = { radius: 5 };
export const PARTICLE_LIMIT = 420;
