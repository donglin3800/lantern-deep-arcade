// Lantern Deep — rendering. One canvas, everything drawn in code: the
// reef, the lanternfish, the hunters, the glow, and the whole HUD. The
// screenshots are frames of this file, so it carries the game's look.
import { VIEW, PALETTE, depthForWave } from './config.js';

const TAU = Math.PI * 2;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.stars = [];
    for (let i = 0; i < 130; i++) {
      this.stars.push({
        x: (i * 977) % 1280,
        y: (i * 571) % 720,
        r: 0.6 + ((i * 37) % 10) / 8,
        depth: 0.25 + ((i * 13) % 10) / 14,
        tw: (i * 0.7) % TAU,
      });
    }
  }

  drawBackground(ctx, time, shakeX, shakeY) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, PALETTE.deepTop);
    g.addColorStop(0.55, PALETTE.deepMid);
    g.addColorStop(1, PALETTE.deepBottom);
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, VIEW.width + 40, VIEW.height + 40);
    // God-rays: three soft diagonal shafts.
    ctx.save();
    ctx.globalAlpha = 0.05;
    ctx.fillStyle = '#9ff5e8';
    for (let i = 0; i < 3; i++) {
      const x = 180 + i * 420 + Math.sin(time * 0.11 + i) * 24;
      ctx.beginPath();
      ctx.moveTo(x, -20);
      ctx.lineTo(x + 130, -20);
      ctx.lineTo(x + 30, 740);
      ctx.lineTo(x - 100, 740);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Parallax plankton motes.
    for (const s of this.stars) {
      const y = (s.y + time * 12 * s.depth) % 720;
      const a = 0.25 + 0.35 * Math.abs(Math.sin(time * 0.8 + s.tw));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#bfefff';
      ctx.beginPath();
      ctx.arc(s.x + shakeX * s.depth, y, s.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawCoral(ctx, time) {
    ctx.save();
    ctx.strokeStyle = '#0d4a5e';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const baseX = 40 + i * 150;
      const sway = Math.sin(time * 0.7 + i * 1.3) * 10;
      const h = 46 + ((i * 53) % 60);
      ctx.beginPath();
      ctx.moveTo(baseX, 724);
      ctx.quadraticCurveTo(baseX + sway * 0.4, 724 - h * 0.6, baseX + sway, 724 - h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(baseX + sway * 0.5, 724 - h * 0.55);
      ctx.quadraticCurveTo(baseX + sway + 18, 724 - h * 0.8, baseX + sway + 30, 724 - h - 14);
      ctx.stroke();
    }
    ctx.fillStyle = '#0a3547';
    ctx.fillRect(0, 706, 1280, 14);
    ctx.restore();
  }

  drawPlayer(ctx, p, time) {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.invulnerable > 0 && Math.floor(time * 14) % 2 === 0) ctx.globalAlpha = 0.35;
    const dir = p.vx >= 0 ? 1 : -1;
    ctx.scale(dir, 1);
    // Tail fin.
    ctx.fillStyle = '#1d7f8c';
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(-34 - Math.sin(time * 10) * 5, -12);
    ctx.lineTo(-34 - Math.sin(time * 10) * 5, 12);
    ctx.closePath();
    ctx.fill();
    // Body: a plump lanternfish.
    const body = ctx.createLinearGradient(-24, -16, 24, 16);
    body.addColorStop(0, '#2ec4b6');
    body.addColorStop(1, '#0e6e7d');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 17, 0, 0, TAU);
    ctx.fill();
    // Belly glow.
    ctx.fillStyle = 'rgba(255, 209, 102, 0.85)';
    ctx.beginPath();
    ctx.ellipse(2, 7, 15, 7, 0, 0, TAU);
    ctx.fill();
    // Dorsal spikes.
    ctx.fillStyle = '#0a4a57';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-8 + i * 9, -14);
      ctx.lineTo(-4 + i * 9, -24);
      ctx.lineTo(0 + i * 9, -14);
      ctx.closePath();
      ctx.fill();
    }
    // Eye.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(13, -5, 5.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#06222b';
    ctx.beginPath();
    ctx.arc(15, -5, 2.6, 0, TAU);
    ctx.fill();
    // Lure: stalk + glowing bulb ahead of the snout.
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(18, -12);
    ctx.quadraticCurveTo(34, -30, 40, -26);
    ctx.stroke();
    ctx.save();
    ctx.shadowColor = '#ffd166';
    ctx.shadowBlur = 22;
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(41, -26, 6 + Math.sin(time * 5) * 1.2, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  drawEnemy(ctx, e, time) {
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.flash > 0) ctx.globalAlpha = 0.7;
    if (e.kind === 'drifter') this.drawJelly(ctx, e, time);
    else if (e.kind === 'darter') this.drawEel(ctx, e, time);
    else if (e.kind === 'spinner') this.drawUrchin(ctx, e, time);
    else if (e.kind === 'hunter') this.drawHunter(ctx, e, time);
    else if (e.kind === 'boss') this.drawBoss(ctx, e, time);
    ctx.restore();
  }

  drawJelly(ctx, e, time) {
    const pulse = 1 + Math.sin(e.t * 3) * 0.08;
    ctx.scale(pulse, 1 / pulse);
    ctx.fillStyle = 'rgba(255, 107, 157, 0.9)';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 150, 190, 0.9)';
    ctx.lineWidth = 2.5;
    for (let i = -2; i <= 2; i++) {
      const sway = Math.sin(e.t * 4 + i) * 6;
      ctx.beginPath();
      ctx.moveTo(i * 8, 2);
      ctx.quadraticCurveTo(i * 8 + sway, 22, i * 8 + sway * 1.6, 40);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(-7, -8, 3, 0, TAU);
    ctx.arc(7, -8, 3, 0, TAU);
    ctx.fill();
  }

  drawEel(ctx, e, time) {
    const ang = Math.atan2(Math.sin(e.t * 2), 1) * 0.2;
    ctx.rotate(ang + Math.PI / 2);
    ctx.fillStyle = '#b388ff';
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 26, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#7c4dff';
    ctx.beginPath();
    ctx.ellipse(0, -18, 7, 12, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-4, -24, 2.4, 0, TAU);
    ctx.arc(4, -24, 2.4, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, 10);
    ctx.quadraticCurveTo(0, 26 + Math.sin(time * 8) * 6, 8, 10);
    ctx.stroke();
  }

  drawUrchin(ctx, e, time) {
    ctx.rotate(e.t * 0.9);
    ctx.strokeStyle = '#e8e6ff';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
      ctx.lineTo(Math.cos(a) * (e.radius + 7), Math.sin(a) * (e.radius + 7));
      ctx.stroke();
    }
    ctx.fillStyle = '#3d348b';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ff6b9d';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, TAU);
    ctx.fill();
  }

  drawHunter(ctx, e, time) {
    const ang = Math.atan2(e.vy, e.vx);
    ctx.rotate(ang);
    ctx.fillStyle = '#ff5252';
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(-14, -14);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-14, 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7a0d0d';
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(10, -7);
    ctx.lineTo(10, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(10, -5, 3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1a0505';
    ctx.beginPath();
    ctx.arc(11, -5, 1.5, 0, TAU);
    ctx.fill();
    void time;
  }

  drawBoss(ctx, e, time) {
    // The Gloomwhale: a huge shadow angler with a violet lure and a jaw
    // full of light.
    ctx.save();
    ctx.shadowColor = '#b388ff';
    ctx.shadowBlur = 34;
    const body = ctx.createLinearGradient(-90, -50, 90, 50);
    body.addColorStop(0, '#241b3a');
    body.addColorStop(1, '#12081f');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 0, 92, 52, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#241b3a';
    ctx.beginPath();
    ctx.moveTo(-80, -8);
    ctx.lineTo(-118 - Math.sin(time * 6) * 6, -26);
    ctx.lineTo(-118 - Math.sin(time * 6) * 6, 26);
    ctx.closePath();
    ctx.fill();
    // Belly teeth.
    ctx.fillStyle = '#eafcff';
    for (let i = 0; i < 7; i++) {
      const x = -52 + i * 16;
      ctx.beginPath();
      ctx.moveTo(x, 26);
      ctx.lineTo(x + 7, 40);
      ctx.lineTo(x + 14, 26);
      ctx.closePath();
      ctx.fill();
    }
    // Eye: a cold white glare.
    ctx.save();
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(58, -18, 9, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#12081f';
    ctx.beginPath();
    ctx.arc(60, -18, 4.5, 0, TAU);
    ctx.fill();
    // Violet lure.
    ctx.strokeStyle = '#b388ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(70, -34);
    ctx.quadraticCurveTo(96, -58, 104, -50);
    ctx.stroke();
    ctx.save();
    ctx.shadowColor = '#b388ff';
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#e3d0ff';
    ctx.beginPath();
    ctx.arc(105, -50, 8 + Math.sin(time * 4) * 1.5, 0, TAU);
    ctx.fill();
    ctx.restore();
    // HP bar under the whale.
    const w = 150;
    const frac = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(-w / 2, 66, w, 10);
    ctx.fillStyle = '#b388ff';
    ctx.fillRect(-w / 2, 66, w * frac, 10);
    ctx.strokeStyle = '#eafcff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-w / 2, 66, w, 10);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GLOOMWHALE', 0, 92);
  }

  drawOrb(ctx, o, time) {
    const colors = { gold: '#ffd166', cyan: '#5ef2e2', pink: '#ff6b9d' };
    const c = colors[o.hue] || colors.gold;
    const blink = o.life < 2 ? (Math.floor(time * 8) % 2 === 0 ? 0.35 : 1) : 1;
    ctx.save();
    ctx.globalAlpha = blink;
    ctx.shadowColor = c;
    ctx.shadowBlur = 16;
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.radius * (1 + Math.sin(o.t * 6) * 0.12), 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(o.x - 3, o.y - 3, 3, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  drawBullet(ctx, b) {
    ctx.save();
    ctx.shadowColor = '#ffd166';
    ctx.shadowBlur = 12;
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.016, b.y - b.vy * 0.016);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }

  drawParticles(ctx, particles) {
    for (const p of particles) {
      const a = Math.max(0, p.life / p.maxLife);
      if (p.color === 'bubble') {
        ctx.strokeStyle = `rgba(190, 240, 255, ${0.5 * a})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, TAU);
        ctx.stroke();
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * a + 0.5, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  drawHud(ctx, s) {
    const { width } = VIEW;
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    // Top bar: a dark ribbon so the HUD reads over any background.
    ctx.fillStyle = 'rgba(2, 12, 24, 0.62)';
    ctx.fillRect(0, 0, width, 64);
    ctx.fillStyle = 'rgba(94, 242, 226, 0.35)';
    ctx.fillRect(0, 64, width, 2);
    // Wave, top-left.
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.glowCyan;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(`WAVE ${s.wave}`, 20, 30);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(`DEPTH ${depthForWave(s.wave)}m`, 20, 52);
    // Score, top-centre, big.
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(String(s.score).padStart(6, '0'), width / 2, 38);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('S C O R E', width / 2, 56);
    // Combo under the score.
    if (s.combo > 1) {
      ctx.fillStyle = PALETTE.glowGold;
      ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.fillText(`COMBO x${s.combo}`, width / 2, 84);
    }
    // Lives, top-right: hearts in a corner.
    ctx.textAlign = 'right';
    for (let i = 0; i < 3; i++) {
      const x = width - 28 - i * 34;
      const y = 30;
      ctx.fillStyle = i < s.lives ? '#ff6b9d' : 'rgba(255,107,157,0.22)';
      ctx.beginPath();
      ctx.moveTo(x, y + 7);
      ctx.bezierCurveTo(x - 11, y - 3, x - 6, y - 12, x, y - 4);
      ctx.bezierCurveTo(x + 6, y - 12, x + 11, y - 3, x, y + 7);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('LIVES', width - 20, 56);
    // Dash cooldown pip, bottom-left.
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('DASH', 20, 700);
    const dashFrac = s.player ? Math.max(0, 1 - s.player.dashCooldown / 1.1) : 1;
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(70, 690, 110, 8);
    ctx.fillStyle = dashFrac >= 1 ? PALETTE.glowCyan : PALETTE.glowGold;
    ctx.fillRect(70, 690, 110 * dashFrac, 8);
    // Best score, bottom-right.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`BEST ${String(s.best).padStart(6, '0')}`, width - 20, 700);
    ctx.restore();
  }

  drawBanner(ctx, text, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.shadowColor = '#5ef2e2';
    ctx.shadowBlur = 26;
    ctx.fillText(text, 640, 300);
    ctx.restore();
  }

  drawTitle(ctx, s, time) {
    ctx.save();
    ctx.fillStyle = 'rgba(2, 10, 20, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.glowCyan;
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.shadowColor = '#5ef2e2';
    ctx.shadowBlur = 34;
    ctx.fillText('LANTERN DEEP', 640, 218);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.glowGold;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('A BIOLUMINESCENT ARCADE DIVE', 640, 262);
    ctx.fillStyle = '#eafcff';
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText('Steer with WASD or arrows — aim with the mouse — hold click to fire light', 640, 330);
    ctx.fillText('SPACE dashes through danger — catch glow-orbs to build your combo', 640, 360);
    ctx.fillText('Chain orbs near hunters for bonus points. Survive the Gloomwhale.', 640, 390);
    const blink = Math.floor(time * 1.6) % 2 === 0;
    if (blink) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.fillText('CLICK OR PRESS ENTER TO DIVE', 640, 470);
    }
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`BEST DIVE  ${String(s.best).padStart(6, '0')}    ·    M MUTES SOUND`, 640, 530);
    ctx.restore();
  }

  drawGameOver(ctx, s) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 2, 12, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff6b9d';
    ctx.font = 'bold 72px system-ui, sans-serif';
    ctx.shadowColor = '#ff6b9d';
    ctx.shadowBlur = 30;
    ctx.fillText('THE LIGHT FADES', 640, 210);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('GAME OVER', 640, 258);
    ctx.fillStyle = PALETTE.glowGold;
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText(`FINAL SCORE  ${String(s.score).padStart(6, '0')}`, 640, 340);
    ctx.fillStyle = '#eafcff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(`WAVE ${s.wave}  ·  DEPTH ${depthForWave(s.wave)}m  ·  ORBS ${s.orbsCollected}`, 640, 388);
    if (s.newBest) {
      ctx.fillStyle = PALETTE.glowGold;
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.fillText('★ NEW BEST DIVE ★', 640, 430);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('PRESS R OR CLICK TO DIVE AGAIN', 640, 500);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`BEST  ${String(s.best).padStart(6, '0')}`, 640, 540);
    ctx.restore();
  }

  drawPaused(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(2, 10, 20, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('PAUSED', 640, 350);
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText('Press P to keep diving', 640, 392);
    ctx.restore();
  }
}
