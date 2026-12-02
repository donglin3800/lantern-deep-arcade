// Lantern Deep — the game itself. State, the fixed-step loop, collisions,
// scoring and the combo, the wave flow, and the autopilot that both the
// attract screen and the staged screenshots drive.
import { PLAYER, SCORING, ORB } from './config.js';
import { makeRng, hashSeed, clamp, dist2 } from './random.js';
import { SoundEngine } from './audio.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import {
  makePlayer,
  makeOrb,
  makeBullet,
  makeEnemyShot,
  spawnBurst,
  spawnBubble,
  stepEnemy,
  stepOrb,
  stepParticle,
} from './entities.js';
import { WaveDirector } from './waves.js';
import { stageShot } from './shots.js';

const FIXED = 1 / 60;

export class LanternDeep {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.sound = new SoundEngine();
    this.input = new Input(canvas);
    this.rng = makeRng((Date.now() % 2147483647) || 7);
    this.best = this.readBest();
    this.reset();
    this.phase = 'title';
    this.time = 0;
    this.shake = 0;
    this.attractTimer = 0;
  }

  readBest() {
    try {
      return Number(window.localStorage.getItem('lantern-deep-best') || 0) || 0;
    } catch {
      return 0;
    }
  }

  saveBest() {
    try {
      window.localStorage.setItem('lantern-deep-best', String(this.best));
    } catch {
      // Storage unavailable (file://, private mode): best simply resets.
    }
  }

  reset() {
    this.player = makePlayer();
    this.enemies = [];
    this.bullets = [];
    this.eshots = [];
    this.orbs = [];
    this.particles = [];
    this.director = new WaveDirector();
    this.score = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.lives = PLAYER.startLives;
    this.wave = 0;
    this.orbsCollected = 0;
    this.kills = 0;
    this.newBest = false;
    this.waveClearTimer = 0;
    this.bubbleTimer = 0;
    this.auto = false;
  }

  startGame() {
    this.reset();
    this.phase = 'playing';
    this.director.startWave(1, this.rng);
    this.wave = 1;
    this.sound.ensure();
  }

  // ---- autopilot: steers the fish for the title screen and screenshots ----
  autopilotMove() {
    const p = this.player;
    // Flee every nearby threat first: hunters and their shots.
    let fx = 0;
    let fy = 0;
    for (const e of this.enemies) {
      const d2 = dist2(e.x, e.y, p.x, p.y);
      if (d2 < 190 * 190) {
        const d = Math.sqrt(d2) || 1;
        const w = (190 - d) / 190;
        fx += ((p.x - e.x) / d) * w;
        fy += ((p.y - e.y) / d) * w;
      }
    }
    for (const s of this.eshots) {
      const d2 = dist2(s.x, s.y, p.x, p.y);
      if (d2 < 110 * 110) {
        const d = Math.sqrt(d2) || 1;
        fx += ((p.x - s.x) / d) * 0.8;
        fy += ((p.y - s.y) / d) * 0.8;
      }
    }
    if (fx !== 0 || fy !== 0) {
      const d = Math.hypot(fx, fy) || 1;
      return { x: fx / d, y: fy / d };
    }
    // Otherwise chase the nearest glow-orb that is not hugging a hunter.
    let target = null;
    let bestD = Infinity;
    for (const o of this.orbs) {
      let safe = true;
      for (const e of this.enemies) {
        if (dist2(o.x, o.y, e.x, e.y) < 120 * 120) {
          safe = false;
          break;
        }
      }
      if (!safe) continue;
      const d = dist2(o.x, o.y, p.x, p.y);
      if (d < bestD) {
        bestD = d;
        target = o;
      }
    }
    if (target) {
      const dx = target.x - p.x;
      const dy = target.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      return { x: dx / d, y: dy / d };
    }
    // No orb in reach: hover below the nearest hunter, out of its path.
    if (this.enemies.length > 0) {
      let e = this.enemies[0];
      let bd = Infinity;
      for (const en of this.enemies) {
        const d = dist2(en.x, en.y, p.x, p.y);
        if (d < bd) {
          bd = d;
          e = en;
        }
      }
      const dx = e.x - p.x;
      const dy = Math.min(660, e.y + 190) - p.y;
      const d = Math.hypot(dx, dy) || 1;
      return { x: dx / d, y: dy / d };
    }
    return { x: 0, y: 0 };
  }

  autopilotAim() {
    let target = null;
    let bestD = Infinity;
    for (const e of this.enemies) {
      const d = dist2(e.x, e.y, this.player.x, this.player.y);
      if (d < bestD) {
        bestD = d;
        target = e;
      }
    }
    if (!target) return -Math.PI / 2;
    return Math.atan2(target.y - this.player.y, target.x - this.player.x);
  }

  // ---- one fixed step ----
  update(dt) {
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 26);
    // Ambient bubbles drift up through every phase.
    this.bubbleTimer -= dt;
    if (this.bubbleTimer <= 0) {
      this.bubbleTimer = 0.55;
      spawnBubble(this.particles, this.rng);
    }
    for (const p of this.particles) stepParticle(p, dt);
    this.particles = this.particles.filter((p) => p.life > 0);
    if (this.phase === 'title') {
      this.attractTimer += dt;
      return;
    }
    if (this.phase !== 'playing') return;

    const p = this.player;
    const driver = this.auto ? null : this.input;
    // Movement: autopilot or the player's keys.
    const mv = this.auto ? this.autopilotMove() : driver.moveVector();
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.x += p.dashX * PLAYER.dashSpeed * dt;
      p.y += p.dashY * PLAYER.dashSpeed * dt;
    } else {
      p.vx += mv.x * PLAYER.accel * dt;
      p.vy += mv.y * PLAYER.accel * dt;
      p.vx *= Math.pow(PLAYER.drag, dt * 60);
      p.vy *= Math.pow(PLAYER.drag, dt * 60);
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > PLAYER.maxSpeed) {
        p.vx = (p.vx / sp) * PLAYER.maxSpeed;
        p.vy = (p.vy / sp) * PLAYER.maxSpeed;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    p.x = clamp(p.x, 30, 1250);
    p.y = clamp(p.y, 90, 690);
    p.invulnerable = Math.max(0, p.invulnerable - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > 14) p.trail.shift();
    // Aim: mouse in live play, nearest hunter for the autopilot.
    p.aim = this.auto
      ? this.autopilotAim()
      : Math.atan2(this.input.mouseY - p.y, this.input.mouseX - p.x);
    // Dash on Shift or Space, in the movement direction.
    const wantDash =
      !this.auto &&
      (this.input.wasPressed('shift') || this.input.wasPressed(' ')) &&
      p.dashCooldown <= 0 &&
      (mv.x !== 0 || mv.y !== 0);
    if (wantDash) {
      p.dashTimer = PLAYER.dashTime;
      p.dashCooldown = PLAYER.dashCooldown;
      p.dashX = mv.x;
      p.dashY = mv.y;
      this.sound.dash();
    }
    if (this.auto && p.dashCooldown <= 0) {
      for (const e of this.enemies) {
        if (dist2(e.x, e.y, p.x, p.y) < 120 * 120) {
          p.dashTimer = PLAYER.dashTime;
          p.dashCooldown = PLAYER.dashCooldown;
          p.dashX = -mv.x || 0;
          p.dashY = -mv.y || -1;
          break;
        }
      }
    }
    // Fire light bolts toward the aim.
    p.fireTimer -= dt;
    const firing = this.auto ? this.enemies.length > 0 : this.input.firing();
    if (firing && p.fireTimer <= 0) {
      p.fireTimer = PLAYER.fireInterval;
      const spread = this.rng.range(-0.03, 0.03);
      this.bullets.push(makeBullet(p.x + Math.cos(p.aim) * 26, p.y + Math.sin(p.aim) * 26, p.aim + spread));
      this.sound.shoot();
    }
    // Waves and enemies.
    this.director.banner = Math.max(0, this.director.banner - dt);
    this.director.update(dt, this.rng, this.enemies);
    for (const e of this.enemies) stepEnemy(e, dt, p, this.rng);
    // The boss spits radial shots.
    for (const e of this.enemies) {
      if (e.kind === 'boss' && e.shootTimer <= 0 && e.y > 0) {
        e.shootTimer = 1.5;
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 + this.rng.range(-0.1, 0.1);
          this.eshots.push(makeEnemyShot(e.x, e.y + 30, a, 165));
        }
        this.sound.tone(160, 0.3, 'sawtooth', 0.12, 70);
      }
    }
    // Bullets fly and hit.
    for (const b of this.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
    }
    this.bullets = this.bullets.filter((b) => b.life > 0 && b.x > -20 && b.x < 1300 && b.y > -20 && b.y < 740);
    for (const b of this.bullets) {
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        const rr = e.radius + b.radius;
        if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
          b.life = 0;
          e.hp -= PLAYER.bulletDamage;
          e.flash = 1;
          if (e.hp <= 0) this.killEnemy(e);
          break;
        }
      }
    }
    this.bullets = this.bullets.filter((b) => b.life > 0);
    // Enemy shots drift.
    for (const s of this.eshots) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
    }
    this.eshots = this.eshots.filter((s) => s.life > 0 && s.x > -20 && s.x < 1300 && s.y > -20 && s.y < 740);
    // Orbs drift, magnetise and get collected.
    for (const o of this.orbs) stepOrb(o, dt, p);
    this.orbs = this.orbs.filter((o) => o.life > 0);
    for (const o of this.orbs) {
      const rr = o.radius + p.radius;
      if (dist2(o.x, o.y, p.x, p.y) < rr * rr) {
        o.life = 0;
        this.collectOrb(o);
      }
    }
    this.orbs = this.orbs.filter((o) => o.life > 0);
    // Combo decays when nothing is collected.
    this.comboTimer -= dt;
    if (this.comboTimer <= 0) this.combo = 1;
    // Touching a hunter, or an enemy shot, costs a life.
    if (p.invulnerable <= 0) {
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        const rr = e.radius + p.radius - 6;
        if (dist2(e.x, e.y, p.x, p.y) < rr * rr) {
          this.hurtPlayer(e);
          break;
        }
      }
      if (p.invulnerable <= 0) {
        for (const s of this.eshots) {
          const rr = s.radius + p.radius - 4;
          if (dist2(s.x, s.y, p.x, p.y) < rr * rr) {
            s.life = 0;
            this.hurtPlayer(s);
            break;
          }
        }
      }
    }
    // Enemies that drift off the bottom respawn at the top, still hungry.
    for (const e of this.enemies) {
      if (e.y > 760 && e.kind !== 'boss') {
        e.y = -40;
        e.x = this.rng.range(70, 1210);
      }
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0);
    // Wave cleared: bonus, banner, next wave.
    if (this.director.waveCleared(this.enemies, this.eshots) && this.waveClearTimer <= 0) {
      const bonus = SCORING.waveClear * this.wave;
      this.score += bonus;
      this.waveClearTimer = 1.6;
      this.director.banner = 1.6;
      this.director.bannerText = `WAVE ${this.wave} CLEAR  +${bonus}`;
      this.sound.waveClear();
    }
    if (this.waveClearTimer > 0) {
      this.waveClearTimer -= dt;
      if (this.waveClearTimer <= 0 && this.phase === 'playing') {
        this.wave += 1;
        this.director.startWave(this.wave, this.rng);
      }
    }
    this.sound.updateMusic(dt, this.wave, true);
  }

  killEnemy(e) {
    const p = this.player;
    this.kills += 1;
    const near = dist2(e.x, e.y, p.x, p.y) < 220 * 220;
    const gained = e.score * this.combo + (near ? SCORING.proximityBonus : 0);
    this.score += gained;
    const colors = { drifter: '#ff6b9d', darter: '#b388ff', spinner: '#e8e6ff', hunter: '#ff5252', boss: '#b388ff' };
    spawnBurst(this.particles, e.x, e.y, colors[e.kind] || '#ffffff', e.kind === 'boss' ? 60 : 22, 260, this.rng);
    this.sound.explode(e.kind === 'boss');
    if (e.kind === 'boss') {
      this.shake = 14;
      for (let i = 0; i < 12; i++) {
        this.orbs.push(makeOrb(e.x + this.rng.range(-90, 90), e.y + this.rng.range(-40, 60), this.rng));
      }
      return;
    }
    // Hunters drop 1–3 glow-orbs; the combo is what makes them valuable.
    const drops = e.kind === 'drifter' ? 1 : e.kind === 'spinner' ? 3 : 2;
    for (let i = 0; i < drops; i++) {
      this.orbs.push(makeOrb(e.x + this.rng.range(-16, 16), e.y + this.rng.range(-16, 16), this.rng));
    }
  }

  collectOrb(o) {
    this.orbsCollected += 1;
    this.combo = Math.min(this.combo + 1, 12);
    this.comboTimer = 2.2;
    this.score += ORB.value * this.combo;
    spawnBurst(this.particles, o.x, o.y, '#ffd166', 6, 120, this.rng);
    this.sound.pickup(this.combo);
  }

  hurtPlayer(source) {
    const p = this.player;
    this.lives -= 1;
    this.combo = 1;
    this.comboTimer = 0;
    this.shake = 12;
    p.invulnerable = PLAYER.invulnerableTime;
    p.vx = (p.x - source.x) * 2.4;
    p.vy = (p.y - source.y) * 2.4 - 120;
    spawnBurst(this.particles, p.x, p.y, '#ff6b9d', 26, 300, this.rng);
    this.sound.hurt();
    if (this.lives <= 0) {
      this.phase = 'gameover';
      this.newBest = this.score > this.best;
      if (this.newBest) {
        this.best = this.score;
        this.saveBest();
      }
      this.sound.gameOver();
    }
  }

  // ---- drawing ----
  render() {
    const ctx = this.renderer.ctx;
    const shakeX = this.shake > 0 ? (this.rng.next() - 0.5) * this.shake : 0;
    const shakeY = this.shake > 0 ? (this.rng.next() - 0.5) * this.shake : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    this.renderer.drawBackground(ctx, this.time, shakeX, shakeY);
    this.renderer.drawCoral(ctx, this.time);
    for (const o of this.orbs) this.renderer.drawOrb(ctx, o, this.time);
    for (const e of this.enemies) this.renderer.drawEnemy(ctx, e, this.time);
    if (this.phase !== 'title') {
      // Player trail: fading lure-light.
      ctx.save();
      for (let i = 0; i < this.player.trail.length; i++) {
        const t = this.player.trail[i];
        ctx.globalAlpha = (i / this.player.trail.length) * 0.25;
        ctx.fillStyle = '#5ef2e2';
        ctx.beginPath();
        ctx.arc(t.x, t.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      this.renderer.drawPlayer(ctx, this.player, this.time);
    }
    for (const b of this.bullets) this.renderer.drawBullet(ctx, b);
    for (const s of this.eshots) {
      ctx.save();
      ctx.shadowColor = '#ff5252';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#ff8a80';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    this.renderer.drawParticles(ctx, this.particles);
    ctx.restore();
    if (this.phase === 'playing' || this.phase === 'gameover' || this.phase === 'paused') {
      this.renderer.drawHud(ctx, this);
    }
    if (this.director.banner > 0 && this.phase === 'playing') {
      this.renderer.drawBanner(ctx, this.director.bannerText, Math.min(1, this.director.banner));
    }
    if (this.phase === 'title') this.renderer.drawTitle(ctx, this, this.time);
    if (this.phase === 'gameover') this.renderer.drawGameOver(ctx, this);
    if (this.phase === 'paused') this.renderer.drawPaused(ctx);
  }

  // ---- frame driver ----
  frame(now) {
    const dt = Math.min(FIXED * 2, FIXED);
    if (this.input.wasPressed('m')) this.sound.toggleMute();
    if (this.phase === 'title' && (this.input.wasPressed('enter') || this.input.wasPressed('mouse'))) {
      this.startGame();
    } else if (this.phase === 'gameover' && (this.input.wasPressed('r') || this.input.wasPressed('mouse'))) {
      this.startGame();
    } else if (this.phase === 'playing' && this.input.wasPressed('p')) {
      this.phase = 'paused';
    } else if (this.phase === 'paused' && this.input.wasPressed('p')) {
      this.phase = 'playing';
    }
    this.update(dt);
    this.render();
    this.input.endFrame();
    void now;
  }

  run() {
    const loop = () => {
      this.frame(0);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

// Boot: a ?shot= URL stages one deterministic scene and renders it once,
// so screenshots are real frames of this code. Anything else plays live.
export function boot(canvas) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || 1);
  const game = new LanternDeep(canvas);
  if (shot) {
    game.rng = makeRng(hashSeed(`${shot}:${seed}`));
    game.sound.silent = true;
    stageShot(game, shot, game.rng);
    game.render();
    window.__lanternShot = shot;
    window.__lantern = game;
    return game;
  }
  game.run();
  window.__lantern = game;
  return game;
}
