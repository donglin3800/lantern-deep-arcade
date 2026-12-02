// Lantern Deep — waves. The director releases one hunter at a time from a
// shuffled queue, shows a banner when a wave starts, and calls the boss in
// on boss waves. A wave ends when its queue is empty and nothing hostile
// is left alive.
import { waveSpec } from './config.js';
import { makeEnemy, makeBoss } from './entities.js';

export class WaveDirector {
  constructor() {
    this.wave = 0;
    this.queue = [];
    this.spawnTimer = 0;
    this.banner = 0;
    this.bannerText = '';
    this.bossSpawned = false;
    this.boss = null;
  }

  startWave(wave, rng) {
    this.wave = wave;
    const spec = waveSpec(wave);
    this.queue = [];
    for (let i = 0; i < spec.drifters; i++) this.queue.push('drifter');
    for (let i = 0; i < spec.darters; i++) this.queue.push('darter');
    for (let i = 0; i < spec.spinners; i++) this.queue.push('spinner');
    for (let i = 0; i < spec.hunters; i++) this.queue.push('hunter');
    // Fisher-Yates with the game's own RNG so a seeded run shuffles the
    // same way every time.
    for (let i = this.queue.length - 1; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1));
      [this.queue[i], this.queue[j]] = [this.queue[j], this.queue[i]];
    }
    this.spawnTimer = 0.4;
    this.banner = 2.2;
    this.bannerText = spec.boss
      ? `WAVE ${wave} — THE GLOOMWHALE SURFACES`
      : `WAVE ${wave}`;
    this.bossSpawned = false;
    this.boss = null;
    return spec;
  }

  // Release the next hunter when the timer lapses, and the boss once the
  // queue is half out on a boss wave. Returns newly spawned enemies.
  update(dt, rng, enemies) {
    const spawned = [];
    if (this.queue.length === 0 && !this.bossSpawned) return spawned;
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return spawned;
    const spec = waveSpec(this.wave);
    this.spawnTimer = spec.interval * rng.range(0.7, 1.3);
    const kind = this.queue.shift();
    if (kind) {
      const x = rng.range(70, 1210);
      const e = makeEnemy(kind, x, -40, rng, this.wave);
      enemies.push(e);
      spawned.push(e);
    }
    if (
      spec.boss &&
      !this.bossSpawned &&
      this.queue.length <= Math.floor(this.queue.length + 4) &&
      enemies.length < 6
    ) {
      // Boss arrives once the opening hunters are out.
      if (this.queue.length <= 4) {
        const boss = makeBoss(640, -120, this.wave);
        enemies.push(boss);
        this.boss = boss;
        this.bossSpawned = true;
        spawned.push(boss);
      }
    }
    return spawned;
  }

  waveCleared(enemies, shots) {
    if (this.queue.length > 0) return false;
    if (this.boss && enemies.includes(this.boss)) return false;
    return !enemies.some((e) => e.kind !== 'orb' && e.hp > 0);
  }

  get bossAlive() {
    return this.boss !== null && this.boss.hp > 0;
  }
}
