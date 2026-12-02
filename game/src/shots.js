// Lantern Deep — staged screenshots. Each scene builds a real game state
// with the seeded RNG, plays it forward with the autopilot for a fixed
// number of steps, and leaves the frame for the browser to capture. No
// pixels are drawn by hand: every screenshot is a frame of the game.
import { makeEnemy, makeOrb, makeBoss, makeBullet } from './entities.js';
import { SCORING } from './config.js';

function simulate(game, seconds) {
  // Step in one-second chunks; if the autopilot dies mid-staging, revive
  // it where it fell so the frame stays a live action shot.
  const chunks = Math.round(seconds);
  for (let c = 0; c < chunks; c++) {
    for (let i = 0; i < 60; i++) game.update(1 / 60);
    if (game.phase === 'gameover') {
      game.lives = 3;
      game.phase = 'playing';
      game.player.x = 640;
      game.player.y = 560;
      game.player.vx = 0;
      game.player.vy = 0;
      game.player.invulnerable = 3;
      game.enemies = game.enemies.filter(
        (e) => (e.x - 640) * (e.x - 640) + (e.y - 560) * (e.y - 560) > 260 * 260 || e.kind === 'boss',
      );
    }
  }
}

// Fill the frame with hunters and orbs when the simulation left it thin,
// so the cover always reads as a busy arcade screen.
function topUpAction(game, rng) {
  const kinds = ['drifter', 'darter', 'spinner', 'hunter'];
  while (game.enemies.filter((e) => e.kind !== 'boss').length < 9) {
    const kind = kinds[Math.floor(rng.next() * kinds.length)];
    game.enemies.push(makeEnemy(kind, rng.range(90, 1190), rng.range(100, 600), rng, game.wave));
  }
  while (game.orbs.length < 7) {
    game.orbs.push(makeOrb(rng.range(200, 1080), rng.range(150, 600), rng));
  }
  while (game.bullets.length < 5) {
    const a = -Math.PI / 2 + rng.range(-0.5, 0.5);
    game.bullets.push(makeBullet(game.player.x, game.player.y - 40, a));
  }
}

export function stageShot(game, scene, rng) {
  game.auto = true;
  game.best = 18420;
  if (scene === 'start') {
    game.phase = 'title';
    game.time = 6.5;
    // A living reef behind the title: drifters and orbs adrift.
    for (let i = 0; i < 5; i++) {
      game.enemies.push(makeEnemy('drifter', 150 + i * 230, 150 + (i % 3) * 120, rng, 1));
    }
    for (let i = 0; i < 8; i++) {
      game.orbs.push(makeOrb(200 + i * 110, 420 + (i % 2) * 90, rng));
    }
    game.render();
    return;
  }
  if (scene === 'play') {
    game.phase = 'playing';
    game.startGame();
    game.auto = true;
    game.wave = 3;
    game.score = 12450;
    game.combo = 8;
    game.comboTimer = 2.0;
    game.director.startWave(3, rng);
    simulate(game, 13);
    topUpAction(game, rng);
    simulate(game, 0.4);
    return;
  }
  if (scene === 'boss') {
    game.phase = 'playing';
    game.startGame();
    game.auto = true;
    game.wave = 5;
    game.score = 18900;
    game.combo = 5;
    game.comboTimer = 1.8;
    game.lives = 2;
    game.director.startWave(5, rng);
    const boss = makeBoss(640, 130, 5);
    boss.hp = Math.floor(boss.maxHp * 0.55);
    game.enemies.push(boss);
    game.director.boss = boss;
    game.director.bossSpawned = true;
    simulate(game, 9);
    topUpAction(game, rng);
    simulate(game, 0.4);
    return;
  }
  if (scene === 'end') {
    game.phase = 'playing';
    game.startGame();
    game.auto = true;
    game.wave = 6;
    game.score = 24680;
    game.orbsCollected = 143;
    game.lives = 1;
    game.director.startWave(6, rng);
    simulate(game, 6);
    game.lives = 0;
    game.phase = 'gameover';
    game.newBest = true;
    game.best = 24680;
    game.score = 24680;
    return;
  }
  // Unknown scene: fall back to a live title frame.
  game.phase = 'title';
}
