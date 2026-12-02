// Lantern Deep — entities. The player lanternfish, the four hunter kinds
// plus the Gloomwhale boss, light-orbs, bolts and particles. Every entity
// is a plain object; these functions spawn them and step them one frame.
import { PLAYER, ORB, BULLET, PARTICLE_LIMIT, SCORING } from './config.js';
import { clamp, dist2 } from './random.js';

export function makePlayer() {
  return {
    kind: 'player',
    x: 640,
    y: 560,
    vx: 0,
    vy: 0,
    radius: PLAYER.radius,
    aim: -Math.PI / 2,
    fireTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashX: 0,
    dashY: 0,
    invulnerable: 0,
    alive: true,
    trail: [],
  };
}

export function makeEnemy(kind, x, y, rng, wave) {
  const speedScale = 1 + (wave - 1) * 0.06;
  const base = {
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    t: rng.range(0, Math.PI * 2),
    hp: 1,
    radius: 20,
    score: SCORING.drifter,
    flash: 0,
    seed: rng.next(),
  };
  if (kind === 'drifter') {
    base.hp = 1;
    base.radius = 24;
    base.vy = rng.range(55, 95) * speedScale;
    base.score = SCORING.drifter;
  } else if (kind === 'darter') {
    base.hp = 1;
    base.radius = 18;
    base.vy = rng.range(90, 130) * speedScale;
    base.score = SCORING.darter;
  } else if (kind === 'spinner') {
    base.hp = 3;
    base.radius = 22;
    base.vy = rng.range(45, 70) * speedScale;
    base.score = SCORING.spinner;
  } else if (kind === 'hunter') {
    base.hp = 2;
    base.radius = 21;
    base.vy = rng.range(70, 105) * speedScale;
    base.score = SCORING.hunter;
  }
  return base;
}

export function makeBoss(x, y, wave) {
  return {
    kind: 'boss',
    x,
    y,
    vx: 0,
    vy: 26,
    t: 0,
    hp: 42 + wave * 4,
    maxHp: 42 + wave * 4,
    radius: 86,
    score: SCORING.boss,
    flash: 0,
    seed: 0.5,
    shootTimer: 1.4,
  };
}

export function makeOrb(x, y, rng) {
  return {
    kind: 'orb',
    x,
    y,
    vx: rng.range(-30, 30),
    vy: rng.range(-70, -30),
    radius: ORB.radius,
    life: ORB.life,
    t: rng.range(0, Math.PI * 2),
    hue: rng.pick(['gold', 'cyan', 'pink']),
  };
}

export function makeBullet(x, y, angle) {
  return {
    kind: 'bullet',
    x,
    y,
    vx: Math.cos(angle) * PLAYER.bulletSpeed,
    vy: Math.sin(angle) * PLAYER.bulletSpeed,
    radius: BULLET.radius,
    life: 1.1,
  };
}

export function makeEnemyShot(x, y, angle, speed) {
  return {
    kind: 'eshot',
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: 7,
    life: 4,
  };
}

export function spawnBurst(particles, x, y, color, count, speed, rng) {
  for (let i = 0; i < count; i++) {
    if (particles.length >= PARTICLE_LIMIT) return;
    const a = rng.angle();
    const s = rng.range(speed * 0.3, speed);
    particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: rng.range(0.35, 0.8),
      maxLife: 0.8,
      radius: rng.range(2, 5),
      color,
    });
  }
}

export function spawnBubble(particles, rng) {
  particles.push({
    x: rng.range(20, 1260),
    y: 730,
    vx: rng.range(-6, 6),
    vy: rng.range(-34, -16),
    life: rng.range(6, 12),
    maxLife: 12,
    radius: rng.range(2, 6),
    color: 'bubble',
  });
}

// Step one enemy for dt seconds. Hunters steer toward the player, darters
// telegraph then lunge, drifters sway, spinners spin and drift.
export function stepEnemy(e, dt, player, rng) {
  e.t += dt;
  e.flash = Math.max(0, e.flash - dt * 6);
  if (e.kind === 'drifter') {
    e.y += e.vy * dt;
    e.x += Math.sin(e.t * 1.7 + e.seed * 9) * 42 * dt;
  } else if (e.kind === 'darter') {
    const phase = e.t % 2.2;
    if (phase < 1.5) {
      e.y += e.vy * 0.45 * dt;
      e.x += Math.sin(e.t * 2 + e.seed * 7) * 26 * dt;
    } else {
      const dx = player.x - e.x;
      const dy = player.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      e.x += (dx / d) * 300 * dt;
      e.y += (dy / d) * 300 * dt;
    }
  } else if (e.kind === 'spinner') {
    e.y += e.vy * dt;
    e.x += Math.cos(e.t * 2.4 + e.seed * 5) * 70 * dt;
  } else if (e.kind === 'hunter') {
    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    e.vx += (dx / d) * 260 * dt;
    e.vy += (dy / d) * 260 * dt;
    const sp = Math.hypot(e.vx, e.vy);
    const cap = 165;
    if (sp > cap) {
      e.vx = (e.vx / sp) * cap;
      e.vy = (e.vy / sp) * cap;
    }
    e.x += e.vx * dt;
    e.y += e.vy * dt;
  } else if (e.kind === 'boss') {
    e.y = Math.min(e.y + e.vy * dt, 150);
    e.x = 640 + Math.sin(e.t * 0.55) * 330;
    e.shootTimer -= dt;
  }
  e.x = clamp(e.x, 30, 1250);
}

export function stepOrb(o, dt, player) {
  o.t += dt;
  o.life -= dt;
  const d2 = dist2(o.x, o.y, player.x, player.y);
  if (d2 < ORB.magnetRadius * ORB.magnetRadius) {
    const d = Math.sqrt(d2) || 1;
    const pull = 900 * (1 - d / ORB.magnetRadius) + 240;
    o.vx += ((player.x - o.x) / d) * pull * dt;
    o.vy += ((player.y - o.y) / d) * pull * dt;
  }
  o.vx *= 0.985;
  o.vy *= 0.985;
  o.vy -= 12 * dt;
  o.x += o.vx * dt;
  o.y += o.vy * dt;
}

export function stepParticle(p, dt) {
  p.life -= dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.vx *= 0.98;
  p.vy *= 0.98;
}
