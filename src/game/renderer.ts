import { GameAssets } from './assets';
import {
  CHARGE_SPEEDS,
  GROUND_Y,
  SHOCK_BLAST_RADIUS,
  WORLD_H,
  WORLD_W,
} from './stages';
import { ArrowEntity, RagdollState, SimState, StageConfig } from './types';

export class TacticalRenderer {
  private ctx: CanvasRenderingContext2D;
  private windOffset = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
  }

  public render(state: SimState, stage: StageConfig, assets: GameAssets, dt: number) {
    const ctx = this.ctx;
    this.windOffset += dt * Math.abs(stage.windAccelX) * 2.2;

    ctx.save();
    ctx.clearRect(0, 0, WORLD_W, WORLD_H);

    // Comic screen shake
    if (state.screenShake > 0.2) {
      const sx = (Math.random() - 0.5) * state.screenShake;
      const sy = (Math.random() - 0.5) * state.screenShake;
      ctx.translate(sx, sy);
    }

    // 1. Side-view map background
    if (assets.bgSite) {
      ctx.drawImage(assets.bgSite, 0, 0, WORLD_W, WORLD_H);
    } else {
      const skyGrad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      skyGrad.addColorStop(0, '#38bdf8');
      skyGrad.addColorStop(1, '#bae6fd');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    ctx.fillStyle = stage.skyTint;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Ground & comic zone labels
    this.drawGroundAndZones(ctx, stage);

    if (stage.windAccelX !== 0) {
      this.drawWindStreaks(ctx, stage.windAccelX);
    }

    // 2. Obstacles
    this.drawObstacles(ctx, stage);

    // 3. Dust & smoke clouds
    this.drawDustPuffs(ctx, state);

    // 4. Last ghost trails
    if (state.showLastGhost && state.lastGhostTrails.length > 0 && state.phase !== 'planting') {
      this.drawGhostTrails(ctx, state.lastGhostTrails);
    }

    // 5. Aiming preview during setup
    if (state.phase === 'setup') {
      this.drawAimPreview(ctx, state);
    }

    // 6. Spike (appears once planted, or faintly glowing beneath Sova's hands while planting)
    if (state.spikePlanted) {
      this.drawSpike(ctx, state, stage, assets);
    }

    // 7. Characters + Comic Speech Bubbles!
    this.drawAlly(ctx, state, assets);
    this.drawSova(ctx, state, assets);
    this.drawEnemy(ctx, state, assets);

    // 8. Planting progress gauge above crouching Sova!
    if (state.phase === 'planting') {
      this.drawPlantingGauge(ctx, state, stage);
    }

    // 9. Arrows & electric explosions
    for (const arrow of state.arrows) {
      this.drawArrow(ctx, arrow, state.elapsed);
    }

    // 10. Comic Onomatopoeia floating texts
    this.drawFloatingTexts(ctx, state);

    // 11. Comic Speed Lines & Flash on dramatic moments!
    if (state.comicFlash > 0.02) {
      this.drawComicSpeedLines(ctx, state.comicFlash);
    }

    // 12. Big "設置完了!!" Comic Banner Cut-In
    if (state.plantBannerTimer > 0) {
      this.drawPlantCompleteBanner(ctx, state.plantBannerTimer);
    }

    // 13. Top HUD & Kill Feed
    this.drawInCanvasHud(ctx, state, stage);

    ctx.restore();
  }

  private drawGroundAndZones(ctx: CanvasRenderingContext2D, stage: StageConfig) {
    ctx.fillStyle = 'rgba(15, 25, 35, 0.54)';
    ctx.fillRect(0, GROUND_Y, WORLD_W, WORLD_H - GROUND_Y);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(WORLD_W, GROUND_Y);
    ctx.stroke();

    ctx.font = '900 14px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';

    ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
    ctx.fillRect(85, GROUND_Y - 6, 265, 12);
    ctx.fillStyle = '#bae6fd';
    ctx.fillText('安全エリア (味方が待機)', 218, GROUND_Y + 28);

    ctx.fillStyle = 'rgba(255, 70, 85, 0.28)';
    ctx.fillRect(stage.spikeX - 80, GROUND_Y - 6, 160, 12);
    ctx.fillStyle = '#fecdd3';
    ctx.fillText('スパイク設置ポジション', stage.spikeX, GROUND_Y + 28);

    ctx.fillStyle = 'rgba(250, 204, 21, 0.2)';
    ctx.fillRect(1035, GROUND_Y - 6, 195, 12);
    ctx.fillStyle = '#fef08a';
    ctx.fillText('敵が解除に来る方向 ←', 1132, GROUND_Y + 28);
  }

  private drawWindStreaks(ctx: CanvasRenderingContext2D, windAccelX: number) {
    const dir = Math.sign(windAccelX);
    ctx.save();
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 9; i++) {
      const y = 72 + i * 52;
      const baseX =
        (((i * 210 + this.windOffset * dir) % (WORLD_W + 200)) + (WORLD_W + 200)) %
          (WORLD_W + 200) -
        100;
      ctx.beginPath();
      ctx.moveTo(baseX, y);
      ctx.lineTo(baseX + dir * 82, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawObstacles(ctx: CanvasRenderingContext2D, stage: StageConfig) {
    for (const obs of stage.obstacles) {
      ctx.save();
      ctx.fillStyle = obs.color;
      ctx.globalAlpha = 0.88;
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

      ctx.strokeStyle = obs.borderColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(obs.x + 2, obs.y + 2, obs.w - 4, obs.h - 4);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 12px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(obs.label, obs.x + obs.w / 2, obs.y + obs.h / 2 + 4);
      ctx.restore();
    }
  }

  private drawDustPuffs(ctx: CanvasRenderingContext2D, state: SimState) {
    ctx.save();
    for (const p of state.dustPuffs) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife) * 0.78;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawGhostTrails(ctx: CanvasRenderingContext2D, trails: Array<Array<{ x: number; y: number }>>) {
    ctx.save();
    ctx.setLineDash([7, 7]);
    ctx.lineWidth = 2.5;
    trails.forEach((trail, idx) => {
      ctx.strokeStyle = idx === 0 ? 'rgba(56, 189, 248, 0.42)' : 'rgba(250, 204, 21, 0.42)';
      ctx.beginPath();
      trail.forEach((pt, i) => {
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
    });
    ctx.restore();
  }

  private drawAimPreview(ctx: CanvasRenderingContext2D, state: SimState) {
    const ox = state.sovaX + 10;
    const oy = GROUND_Y - 68;

    const shots: Array<{ cfg: typeof state.shot1; color: string; isSelected: boolean; tag: string }> = [
      { cfg: state.shot1, color: '#38bdf8', isSelected: state.selectedShot === 1, tag: '1発目' },
      { cfg: state.shot2, color: '#facc15', isSelected: state.selectedShot === 2, tag: '2発目' },
    ];

    for (const item of shots) {
      const rad = (item.cfg.angleDeg * Math.PI) / 180;
      const speed = CHARGE_SPEEDS[item.cfg.charge];
      const len = 80 + (speed / 1240) * 145;
      const ex = ox + Math.cos(rad) * len;
      const ey = oy - Math.sin(rad) * len;

      ctx.save();
      ctx.strokeStyle = item.color;
      ctx.globalAlpha = item.isSelected ? 0.98 : 0.42;
      ctx.lineWidth = item.isSelected ? 5 : 2.5;
      ctx.setLineDash(item.isSelected ? [10, 6] : [4, 6]);
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.arc(ex, ey, item.isSelected ? 7 : 4.5, 0, Math.PI * 2);
      ctx.fill();

      if (item.isSelected) {
        const label = `${item.tag} ${item.cfg.angleDeg}° / CHG:${item.cfg.charge} / 反射:${item.cfg.bounces}`;
        ctx.font = '900 13px "Noto Sans JP", sans-serif';
        const tw = ctx.measureText(label).width + 20;
        const lx = Math.max(12, Math.min(WORLD_W - tw - 12, ex - tw / 2));
        const ly = Math.max(54, ey - 34);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(lx, ly, tw, 26);
        ctx.strokeStyle = item.color;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(lx, ly, tw, 26);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText(label, lx + tw / 2, ly + 17);
      }
      ctx.restore();
    }
  }

  private drawPlantingGauge(ctx: CanvasRenderingContext2D, state: SimState, stage: StageConfig) {
    const cx = stage.spikeX;
    const cy = GROUND_Y - 148;
    const bw = 220;
    const bh = 22;

    ctx.save();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cx - bw / 2 - 8, cy - 34, bw + 16, bh + 44);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.strokeRect(cx - bw / 2 - 8, cy - 34, bw + 16, bh + 44);

    ctx.fillStyle = '#fde047';
    ctx.font = '900 15px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    const dots = '.'.repeat(1 + (Math.floor(performance.now() / 180) % 3));
    ctx.fillText(`ピピピッ！スパイク設置中${dots}`, cx, cy - 11);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(cx - bw / 2, cy, bw, bh);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(cx - bw / 2, cy, bw * state.plantProgress, bh);

    ctx.fillStyle = '#0f172a';
    ctx.font = '900 13px "Rajdhani", sans-serif';
    ctx.fillText(`${Math.round(state.plantProgress * 100)}%`, cx, cy + 16);
    ctx.restore();
  }

  private drawPlantCompleteBanner(ctx: CanvasRenderingContext2D, timer: number) {
    const alpha = Math.min(1, timer * 2.5);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(WORLD_W / 2, 230);
    ctx.rotate(-0.045);

    ctx.fillStyle = '#facc15';
    ctx.fillRect(-390, -44, 780, 88);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 6;
    ctx.strokeRect(-390, -44, 780, 88);

    ctx.fillStyle = '#0f172a';
    ctx.font = '900 34px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('スパイク設置完了!! ショックダーツを2発撃て!!', 0, 12);
    ctx.restore();
  }

  private drawComicSpeedLines(ctx: CanvasRenderingContext2D, intensity: number) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.65, intensity)})`;
    ctx.lineWidth = 3;
    const cx = WORLD_W / 2;
    const cy = WORLD_H / 2;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + intensity * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 340, cy + Math.sin(a) * 210);
      ctx.lineTo(cx + Math.cos(a) * 820, cy + Math.sin(a) * 520);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSpeechBubble(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    text: string,
    borderColor = '#0f172a'
  ) {
    if (!text) return;
    ctx.save();
    ctx.font = '900 13.5px "Noto Sans JP", sans-serif';
    const padX = 14;
    const tw = ctx.measureText(text).width + padX * 2;
    const th = 30;
    const bx = Math.max(12, Math.min(WORLD_W - tw - 12, x - tw / 2));
    const by = Math.max(60, y - th);

    // Comic bubble body
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(bx, by, tw, th, 12);
    ctx.fill();
    ctx.stroke();

    // Pointer triangle
    const tipX = Math.max(bx + 16, Math.min(bx + tw - 16, x));
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(tipX - 7, by + th - 1);
    ctx.lineTo(tipX + 7, by + th - 1);
    ctx.lineTo(tipX, by + th + 9);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(tipX - 7, by + th);
    ctx.lineTo(tipX, by + th + 9);
    ctx.lineTo(tipX + 7, by + th);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.fillText(text, bx + tw / 2, by + 20);
    ctx.restore();
  }

  private drawSpike(ctx: CanvasRenderingContext2D, state: SimState, stage: StageConfig, assets: GameAssets) {
    const sx = stage.spikeX;
    const sy = GROUND_Y;

    const pulse = (performance.now() * 0.0024) % 1;
    ctx.save();
    ctx.strokeStyle = state.spikeDefused
      ? 'rgba(56, 189, 248, 0.45)'
      : `rgba(255, 70, 85, ${(1 - pulse) * 0.75})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(sx, sy - 4, 18 + pulse * 74, 7 + pulse * 18, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (assets.spike) {
      const drawH = 58;
      const drawW = (assets.spike.width / assets.spike.height) * drawH;
      ctx.drawImage(assets.spike, sx - drawW / 2, sy - drawH + 2, drawW, drawH);
    } else {
      ctx.fillStyle = '#111827';
      ctx.fillRect(sx - 12, sy - 44, 24, 44);
    }

    if (state.enemyState === 'defusing' && state.enemyAlive) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(state.enemyX - 18, GROUND_Y - 46);
      ctx.lineTo(sx, sy - 28);
      ctx.stroke();

      const bw = 140;
      const bh = 14;
      const bx = sx - bw / 2;
      const by = sy - 148;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(bx - 5, by - 22, bw + 10, bh + 28);
      ctx.strokeStyle = '#ff4655';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(bx - 5, by - 22, bw + 10, bh + 28);

      ctx.fillStyle = '#fef08a';
      ctx.font = '900 12px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`解除中!! ${Math.round(state.defuseProgress * 100)}%`, sx, by - 6);

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = state.defuseProgress > 0.5 ? '#ff4655' : '#38bdf8';
      ctx.fillRect(bx, by, bw * state.defuseProgress, bh);
    }

    if (state.spikeExploded) {
      const grad = ctx.createRadialGradient(sx, sy - 20, 10, sx, sy - 20, 210);
      grad.addColorStop(0, 'rgba(56, 189, 248, 0.9)');
      grad.addColorStop(0.5, 'rgba(250, 204, 21, 0.45)');
      grad.addColorStop(1, 'rgba(15, 25, 35, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy - 20, 210, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawSpriteCharacter(
    ctx: CanvasRenderingContext2D,
    sprite: HTMLCanvasElement | null,
    x: number,
    y: number,
    targetH: number,
    flipX: boolean,
    alive: boolean,
    ragdoll: RagdollState,
    hopY: number,
    squishScaleY: number,
    label: string,
    hp: number,
    maxHp: number,
    accentColor: string,
    speech: string
  ) {
    ctx.save();
    ctx.translate(x, y);

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 0, alive ? 36 : 48, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sprite transform (with comic bounce, crouch, or flying ragdoll!)
    ctx.save();
    if (!alive && ragdoll.active) {
      ctx.translate(0, -45 + ragdoll.offsetY);
      ctx.rotate(ragdoll.rot);
      ctx.filter = 'brightness(0.42) contrast(1.4)'; // Comedic charred electrocuted look!
      ctx.translate(0, 45);
    } else {
      ctx.translate(0, -hopY);
      ctx.scale(flipX ? -1 : 1, squishScaleY);
    }

    if (sprite) {
      const w = (sprite.width / sprite.height) * targetH;
      ctx.drawImage(sprite, -w / 2, -targetH + 4, w, targetH);
    } else {
      ctx.fillStyle = accentColor;
      ctx.fillRect(-20, -targetH, 40, targetH);
    }
    ctx.restore();

    // Nameplate & HP bar
    const barW = 78;
    const drawHeightNow = alive ? targetH * squishScaleY + hopY : 52 - Math.min(0, ragdoll.offsetY);
    const barY = -drawHeightNow - 18;
    ctx.fillStyle = 'rgba(15, 25, 35, 0.88)';
    ctx.fillRect(-barW / 2 - 4, barY - 14, barW + 8, 25);
    ctx.fillStyle = alive ? accentColor : '#94a3b8';
    ctx.font = '900 11px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(alive ? `${label} (${hp})` : `${label} [黒焦げ]`, 0, barY - 3);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-barW / 2, barY + 2, barW, 5);
    ctx.fillStyle = accentColor;
    ctx.fillRect(-barW / 2, barY + 2, barW * Math.max(0, hp / maxHp), 5);

    ctx.restore();

    // Comic speech bubble above head
    if (speech) {
      this.drawSpeechBubble(ctx, x, y - drawHeightNow - 44, speech, accentColor);
    }
  }

  private drawSova(ctx: CanvasRenderingContext2D, state: SimState, assets: GameAssets) {
    const isPlanting = state.phase === 'planting';
    const sprite = isPlanting && assets.sovaPlant ? assets.sovaPlant : assets.sova;
    const jitterX = isPlanting ? Math.sin(performance.now() * 0.06) * 2.5 : 0;
    const runHop = state.sovaRunning ? Math.abs(Math.sin(performance.now() * 0.025)) * 16 : 0;

    this.drawSpriteCharacter(
      ctx,
      sprite,
      state.sovaX + jitterX,
      state.sovaY,
      isPlanting ? 110 : 120,
      state.sovaFacing === -1,
      state.sovaAlive,
      state.sovaRagdoll,
      runHop,
      1.0,
      'ソーヴァ(自分)',
      state.sovaHp,
      85,
      '#38bdf8',
      state.sovaSpeech
    );
  }

  private drawAlly(ctx: CanvasRenderingContext2D, state: SimState, assets: GameAssets) {
    this.drawSpriteCharacter(
      ctx,
      assets.ally,
      state.allyX,
      state.allyY,
      116,
      false,
      state.allyAlive,
      state.allyRagdoll,
      0,
      1.0,
      '味方(セージ)',
      state.allyHp,
      85,
      '#34d399',
      state.allySpeech
    );
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, state: SimState, assets: GameAssets) {
    if (state.enemyState === 'waiting') return;
    // Hilarious rapid teabagging crouch animation when enemy defuses!
    const isTeabag = state.enemyState === 'celebrating' && state.enemyAlive;
    const squishY = isTeabag
      ? 0.72 + Math.abs(Math.sin(performance.now() * 0.022)) * 0.28
      : 1.0;
    const runHop =
      state.enemyState === 'running' ? Math.abs(Math.sin(performance.now() * 0.022)) * 12 : 0;
    const height = state.enemyState === 'defusing' ? 100 : 114;

    this.drawSpriteCharacter(
      ctx,
      assets.enemy,
      state.enemyX,
      state.enemyY,
      height,
      false,
      state.enemyAlive,
      state.enemyRagdoll,
      runHop,
      squishY,
      '敵(解除係)',
      state.enemyHp,
      state.enemyMaxHp,
      '#ff4655',
      state.enemySpeech
    );
  }

  private drawArrow(ctx: CanvasRenderingContext2D, arrow: ArrowEntity, elapsed: number) {
    if (!arrow.launched) return;
    const color = arrow.index === 1 ? '#38bdf8' : '#facc15';

    if (arrow.trail.length > 1) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      arrow.trail.forEach((pt, i) => {
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.restore();
    }

    if (arrow.active) {
      if (arrow.y < 14) {
        const altitudeM = Math.round((14 - arrow.y) / 14);
        const clampedX = Math.max(58, Math.min(WORLD_W - 58, arrow.x));
        ctx.save();
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(clampedX - 48, 10, 96, 26);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(clampedX - 48, 10, 96, 26);
        ctx.fillStyle = color;
        ctx.font = '900 13px "Noto Sans JP", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`↑ ${arrow.index}発目 ${altitudeM}m`, clampedX, 28);
        ctx.restore();
      } else {
        const angle = Math.atan2(arrow.vy, arrow.vx);
        ctx.save();
        ctx.translate(arrow.x, arrow.y);
        ctx.rotate(angle);
        ctx.strokeStyle = '#ffffff';
        ctx.shadowColor = color;
        ctx.shadowBlur = 14;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(-20, 0);
        ctx.lineTo(15, 0);
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(20, 0);
        ctx.lineTo(6, -7);
        ctx.lineTo(6, 7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    if (arrow.exploded && arrow.hitTarget !== 'out_of_bounds') {
      const age = elapsed - arrow.explodeTime;
      if (age >= 0 && age < 0.85) {
        const t = age / 0.85;
        const r = SHOCK_BLAST_RADIUS * (0.35 + 0.65 * Math.min(1, t * 2.4));
        const alpha = 1 - t;

        ctx.save();
        const grad = ctx.createRadialGradient(
          arrow.explodeX,
          arrow.explodeY,
          4,
          arrow.explodeX,
          arrow.explodeY,
          r
        );
        grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
        grad.addColorStop(0.45, `rgba(56, 189, 248, ${alpha * 0.72})`);
        grad.addColorStop(1, `rgba(14, 165, 233, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(arrow.explodeX, arrow.explodeY, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(250, 204, 21, ${alpha})`;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(arrow.explodeX, arrow.explodeY, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2 + age * 9;
          ctx.beginPath();
          ctx.moveTo(arrow.explodeX, arrow.explodeY);
          const midX = arrow.explodeX + Math.cos(a + 0.25) * (r * 0.5);
          const midY = arrow.explodeY + Math.sin(a + 0.25) * (r * 0.5);
          ctx.lineTo(midX, midY);
          ctx.lineTo(arrow.explodeX + Math.cos(a) * r, arrow.explodeY + Math.sin(a) * r);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, state: SimState) {
    ctx.save();
    ctx.textAlign = 'center';
    for (const ft of state.floatingTexts) {
      const alpha = Math.max(0, 1 - ft.life / ft.maxLife);
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${ft.size}px "Noto Sans JP", sans-serif`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#0f172a';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  private drawInCanvasHud(ctx: CanvasRenderingContext2D, state: SimState, stage: StageConfig) {
    ctx.save();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(WORLD_W / 2 - 145, 10, 290, 34);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(WORLD_W / 2 - 145, 10, 290, 34);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 14px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    const label =
      state.phase === 'planting'
        ? `STAGE: ${stage.name} (設置中!)`
        : state.phase === 'setup'
        ? `STAGE: ${stage.name} (2発狙え!)`
        : `経過時間: ${state.elapsed.toFixed(1)}秒`;
    ctx.fillText(label, WORLD_W / 2, 32);

    if (stage.windAccelX !== 0) {
      ctx.fillStyle = '#0369a1';
      ctx.fillRect(WORLD_W / 2 - 96, 48, 192, 24);
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '900 12px "Noto Sans JP", sans-serif';
      ctx.fillText(`← 強風注意!! (左向き ${stage.windAccelX})`, WORLD_W / 2, 64);
    }

    // Comic Kill Feed
    state.killFeed.slice(0, 3).forEach((kf, idx) => {
      const y = 14 + idx * 36;
      const w = 264;
      const x = WORLD_W - w - 14;
      ctx.fillStyle = kf.isTeamKill || kf.isSelf ? '#ca8a04' : '#0f172a';
      ctx.fillRect(x, y, w, 30);
      ctx.strokeStyle = kf.isTeamKill || kf.isSelf ? '#fef08a' : '#ff4655';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x, y, w, 30);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 13px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${kf.killer}  ⚡  ${kf.victim}`, x + w / 2, y + 20);
    });

    ctx.restore();
  }
}
