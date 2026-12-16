import { GameAssets } from './assets';
import {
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

    // =========================================================================
    // WORLD SPACE (with smooth dynamic camera zoom + screen shake!)
    // =========================================================================
    ctx.save();
    const shakeX = state.screenShake > 0.2 ? (Math.random() - 0.5) * state.screenShake : 0;
    const shakeY = state.screenShake > 0.2 ? (Math.random() - 0.5) * state.screenShake : 0;

    ctx.translate(WORLD_W / 2 + shakeX, WORLD_H / 2 + shakeY);
    ctx.scale(state.camZoom, state.camZoom);
    ctx.translate(-state.camX, -state.camY);

    // 1. Background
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

    this.drawGroundAndZones(ctx, state, stage);

    if (stage.windAccelX !== 0) {
      this.drawWindStreaks(ctx, stage.windAccelX);
    }

    // 2. Obstacles
    this.drawObstacles(ctx, stage);

    // 3. Dust / smoke puffs
    this.drawDustPuffs(ctx, state);

    // 4. Last attempt ghost trails (only after Game Start!)
    if (
      state.showLastGhost &&
      state.lastGhostTrails.length > 0 &&
      state.phase !== 'planting' &&
      state.phase !== 'ready'
    ) {
      this.drawGhostTrails(ctx, state.lastGhostTrails);
    }

    // 5. Spike (visible once planted)
    if (state.spikePlanted) {
      this.drawSpike(ctx, state, stage, assets);
    }

    // 6. Characters
    // Only show Ally once camera zooms out for retreat/watch/result so initial screen has ONLY Sova!
    const showAlly = state.phase === 'watch' || state.phase === 'result' || !state.allyAlive;
    if (showAlly) {
      this.drawAlly(ctx, state, assets);
    }
    this.drawSova(ctx, state, assets);
    this.drawBrimstone(ctx, state, assets);

    // 7. Live Oscillating Aim Line (aim1 / aim2) OR Locked Line + Charge Gauge (charge1 / charge2)
    if (state.phase === 'aim1' || state.phase === 'aim2') {
      this.drawOscillatingAimLine(ctx, state);
    } else if (state.phase === 'charge1' || state.phase === 'charge2') {
      this.drawLockedLineAndChargeGauge(ctx, state);
    }

    // 8. Planting progress bar
    if (state.phase === 'planting') {
      this.drawPlantingGauge(ctx, state, stage);
    }

    // 9. Arrows & Electric Explosions
    for (const arrow of state.arrows) {
      this.drawArrow(ctx, arrow, state.elapsed);
    }

    // 10. Comic Onomatopoeia floating texts
    this.drawFloatingTexts(ctx, state);

    ctx.restore(); // End World Space

    // =========================================================================
    // SCREEN SPACE OVERLAYS (Speed lines, HUD, Kill feed, High-altitude markers)
    // =========================================================================
    if (state.comicFlash > 0.02) {
      this.drawComicSpeedLines(ctx, state.comicFlash);
    }
    this.drawScreenSpaceHud(ctx, state, stage);

    ctx.restore();
  }

  private drawGroundAndZones(ctx: CanvasRenderingContext2D, state: SimState, stage: StageConfig) {
    ctx.fillStyle = 'rgba(15, 25, 35, 0.56)';
    ctx.fillRect(-300, GROUND_Y, WORLD_W + 600, 400);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-300, GROUND_Y);
    ctx.lineTo(WORLD_W + 300, GROUND_Y);
    ctx.stroke();

    ctx.font = '900 13px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';

    ctx.fillStyle = 'rgba(255, 70, 85, 0.3)';
    ctx.fillRect(stage.spikeX - 82, GROUND_Y - 5, 164, 10);
    ctx.fillStyle = '#fecdd3';
    ctx.fillText('スパイク設置ポジション', stage.spikeX, GROUND_Y + 24);

    if (state.phase === 'watch' || state.phase === 'result') {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.fillRect(70, GROUND_Y - 5, 260, 10);
      ctx.fillStyle = '#bae6fd';
      ctx.fillText('安全エリア (味方待機)', 200, GROUND_Y + 24);
    }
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

  /**
   * Draws the sweeping left-right aim line directly above Sova!
   */
  private drawOscillatingAimLine(ctx: CanvasRenderingContext2D, state: SimState) {
    const ox = state.sovaX + 14;
    const oy = GROUND_Y - 122;
    const isSecond = state.phase === 'aim2';
    const color = isSecond ? '#facc15' : '#38bdf8';
    const radius = 175;

    ctx.save();
    // Semicircle protractor arc showing sweep range (24°..156°)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 5;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.arc(ox, oy, radius, -Math.PI * 0.87, -Math.PI * 0.13);
    ctx.stroke();
    ctx.setLineDash([]);

    // Sweet-spot vertical marker (90° straight up)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ox, oy - radius + 12);
    ctx.lineTo(ox, oy - radius - 14);
    ctx.stroke();

    // Moving bright aim line!
    const rad = (state.oscAngleDeg * Math.PI) / 180;
    const ex = ox + Math.cos(rad) * (radius + 26);
    const ey = oy - Math.sin(rad) * (radius + 26);

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Glowing arrowhead at tip
    ctx.translate(ex, ey);
    ctx.rotate(-rad);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-10, -10);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Angle & speed readout pill above arc
    ctx.save();
    const label = isSecond
      ? `2発目 (激速!!) 向き: ${Math.round(state.oscAngleDeg)}°`
      : `1発目 向き: ${Math.round(state.oscAngleDeg)}°`;
    ctx.font = '900 16px "Noto Sans JP", sans-serif';
    const tw = ctx.measureText(label).width + 24;
    const bx = ox - tw / 2;
    const by = oy - radius - 52;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(bx, by, tw, 30);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.strokeRect(bx, by, tw, 30);
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.fillText(label, ox, by + 20);
    ctx.restore();
  }

  /**
   * Draws locked aim direction + big timing Charge Gauge!
   */
  private drawLockedLineAndChargeGauge(ctx: CanvasRenderingContext2D, state: SimState) {
    const ox = state.sovaX + 14;
    const oy = GROUND_Y - 122;
    const isSecond = state.phase === 'charge2';
    const color = isSecond ? '#facc15' : '#38bdf8';
    const lockedDeg = isSecond ? state.lockedAngle2 : state.lockedAngle1;
    const rad = (lockedDeg * Math.PI) / 180;
    const len = 85 + state.oscCharge * 130;

    // Locked line growing with charge!
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ox + Math.cos(rad) * len, oy - Math.sin(rad) * len);
    ctx.stroke();
    ctx.restore();

    // Big Horizontal Charge Gauge directly above Sova!
    const gw = 260;
    const gh = 30;
    const gx = ox - gw / 2;
    const gy = oy - 195;

    ctx.save();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(gx - 10, gy - 34, gw + 20, gh + 48);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.5;
    ctx.strokeRect(gx - 10, gy - 34, gw + 20, gh + 48);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 15px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      isSecond ? '2発目チャージ (速い!!) ストップで発射!' : '1発目チャージ!! ストップで発射!',
      ox,
      gy - 11
    );

    // 4-tier color bar background (0 / 1 / 2 / MAX)
    const segW = gw / 4;
    const colors = ['#64748b', '#38bdf8', '#22c55e', '#ff4655'];
    const labels = ['弱', '1本', '2本', 'MAX'];
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = colors[i];
      ctx.globalAlpha = 0.28;
      ctx.fillRect(gx + i * segW, gy, segW - 2, gh);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '900 11px "Noto Sans JP", sans-serif';
      ctx.fillText(labels[i], gx + i * segW + segW / 2, gy + gh + 12);
    }

    // Active filled bar
    const fillGrad = ctx.createLinearGradient(gx, gy, gx + gw, gy);
    fillGrad.addColorStop(0, '#38bdf8');
    fillGrad.addColorStop(0.65, '#facc15');
    fillGrad.addColorStop(1, '#ff4655');
    ctx.fillStyle = fillGrad;
    ctx.fillRect(gx, gy, gw * state.oscCharge, gh);

    // Bright moving needle
    const nx = gx + gw * state.oscCharge;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(nx - 3, gy - 5, 6, gh + 10);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.strokeRect(nx - 3, gy - 5, 6, gh + 10);

    ctx.restore();
  }

  private drawPlantingGauge(ctx: CanvasRenderingContext2D, state: SimState, stage: StageConfig) {
    const cx = stage.spikeX;
    const cy = GROUND_Y - 195;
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
    const padX = 13;
    const tw = ctx.measureText(text).width + padX * 2;
    const th = 29;
    const bx = x - tw / 2;
    const by = y - th;

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(bx, by, tw, th, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(x - 6, by + th - 1);
    ctx.lineTo(x + 6, by + th - 1);
    ctx.lineTo(x, by + th + 8);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 6, by + th);
    ctx.lineTo(x, by + th + 8);
    ctx.lineTo(x + 6, by + th);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.fillText(text, x, by + 19);
    ctx.restore();
  }

  private drawSpike(ctx: CanvasRenderingContext2D, state: SimState, stage: StageConfig, assets: GameAssets) {
    const sx = stage.spikeX;
    const sy = GROUND_Y;

    const pulse = (performance.now() * 0.0024) % 1;
    ctx.save();
    ctx.strokeStyle = state.spikeDefused
      ? 'rgba(56, 189, 248, 0.45)'
      : `rgba(255, 70, 85, ${(1 - pulse) * 0.78})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(sx, sy - 4, 22 + pulse * 78, 8 + pulse * 18, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (assets.spike) {
      const drawH = 68;
      const drawW = (assets.spike.width / assets.spike.height) * drawH;
      ctx.drawImage(assets.spike, sx - drawW / 2, sy - drawH + 2, drawW, drawH);
    } else {
      ctx.fillStyle = '#111827';
      ctx.fillRect(sx - 14, sy - 50, 28, 50);
    }

    if (state.brimState === 'defusing' && state.brimAlive) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(state.brimX - 28, GROUND_Y - 72);
      ctx.lineTo(sx, sy - 34);
      ctx.stroke();

      const bw = 150;
      const bh = 16;
      const bx = sx - bw / 2;
      const by = sy - 200;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(bx - 6, by - 22, bw + 12, bh + 30);
      ctx.strokeStyle = '#ff4655';
      ctx.lineWidth = 3;
      ctx.strokeRect(bx - 6, by - 22, bw + 12, bh + 30);

      ctx.fillStyle = '#fef08a';
      ctx.font = '900 13px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`ブリム解除中!! ${Math.round(state.defuseProgress * 100)}%`, sx, by - 6);

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = state.defuseProgress > 0.5 ? '#ff4655' : '#38bdf8';
      ctx.fillRect(bx, by, bw * state.defuseProgress, bh);
    }

    if (state.spikeExploded) {
      const grad = ctx.createRadialGradient(sx, sy - 20, 10, sx, sy - 20, 220);
      grad.addColorStop(0, 'rgba(56, 189, 248, 0.92)');
      grad.addColorStop(0.5, 'rgba(250, 204, 21, 0.45)');
      grad.addColorStop(1, 'rgba(15, 25, 35, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy - 20, 220, 0, Math.PI * 2);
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
    speech: string,
    hideHud = false
  ) {
    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 0, alive ? 46 : 58, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    if (!alive && ragdoll.active) {
      ctx.translate(0, -64 + ragdoll.offsetY);
      ctx.rotate(ragdoll.rot);
      ctx.filter = 'brightness(0.45) contrast(1.35)';
      ctx.translate(0, 64);
    } else {
      ctx.translate(0, -hopY);
      ctx.scale(flipX ? -1 : 1, squishScaleY);
    }

    if (sprite) {
      const w = (sprite.width / sprite.height) * targetH;
      ctx.drawImage(sprite, -w / 2, -targetH + 6, w, targetH);
    } else {
      ctx.fillStyle = accentColor;
      ctx.fillRect(-26, -targetH, 52, targetH);
    }
    ctx.restore();

    const drawHeightNow = alive ? targetH * squishScaleY + hopY : 68 - Math.min(0, ragdoll.offsetY);

    if (!hideHud) {
      const barW = 86;
      const barY = -drawHeightNow - 18;
      ctx.fillStyle = 'rgba(15, 25, 35, 0.88)';
      ctx.fillRect(-barW / 2 - 4, barY - 14, barW + 8, 25);
      ctx.fillStyle = alive ? accentColor : '#94a3b8';
      ctx.font = '900 11px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(alive ? `${label} (${hp})` : `${label} [ダウン]`, 0, barY - 3);

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-barW / 2, barY + 2, barW, 5);
      ctx.fillStyle = accentColor;
      ctx.fillRect(-barW / 2, barY + 2, barW * Math.max(0, hp / maxHp), 5);
    }

    ctx.restore();

    if (speech) {
      const bubbleY = hideHud ? y - drawHeightNow - 12 : y - drawHeightNow - 44;
      this.drawSpeechBubble(ctx, x, bubbleY, speech, accentColor);
    }
  }

  private drawSova(ctx: CanvasRenderingContext2D, state: SimState, assets: GameAssets) {
    const isCrouching = state.phase === 'planting' || state.phase === 'ready';
    const sprite = isCrouching && assets.sovaPlant ? assets.sovaPlant : assets.sova;
    const jitterX = state.phase === 'planting' ? Math.sin(performance.now() * 0.06) * 2.8 : 0;
    const runHop = state.sovaRunning ? Math.abs(Math.sin(performance.now() * 0.025)) * 18 : 0;

    // Hide speech bubble during active aim/charge gauges so gauges stay ultra clean & readable
    const showSpeech =
      state.phase === 'planting' ||
      state.phase === 'ready' ||
      state.phase === 'watch' ||
      state.phase === 'result';

    this.drawSpriteCharacter(
      ctx,
      sprite,
      state.sovaX + jitterX,
      state.sovaY,
      isCrouching ? 156 : 172, // MUCH BIGGER SOVA!
      state.sovaFacing === -1,
      state.sovaAlive,
      state.sovaRagdoll,
      runHop,
      1.0,
      'ソーヴァ(自分)',
      state.sovaHp,
      85,
      '#38bdf8',
      showSpeech ? state.sovaSpeech : '',
      isCrouching
    );
  }

  private drawAlly(ctx: CanvasRenderingContext2D, state: SimState, assets: GameAssets) {
    this.drawSpriteCharacter(
      ctx,
      assets.ally,
      state.allyX,
      state.allyY,
      160,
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

  private drawBrimstone(ctx: CanvasRenderingContext2D, state: SimState, assets: GameAssets) {
    if (state.brimState === 'waiting') return;

    const isTeabag = state.brimState === 'celebrating' && state.brimAlive;
    const isDefusing = state.brimState === 'defusing' && state.brimAlive;
    const squishY = isTeabag
      ? 0.7 + Math.abs(Math.sin(performance.now() * 0.024)) * 0.3
      : isDefusing
      ? 0.84
      : 1.0;
    const runHop =
      state.brimState === 'running' ? Math.abs(Math.sin(performance.now() * 0.022)) * 14 : 0;

    this.drawSpriteCharacter(
      ctx,
      assets.brimstone,
      state.brimX,
      state.brimY,
      168,
      false,
      state.brimAlive,
      state.brimRagdoll,
      runHop,
      squishY,
      'ブリムストーン',
      state.brimHp,
      state.brimMaxHp,
      '#fb923c',
      state.brimSpeech
    );

    // Muzzle flash when Brimstone shoots Sova!
    if (state.brimMuzzleFlash > 0.05) {
      ctx.save();
      ctx.fillStyle = `rgba(254, 240, 138, ${state.brimMuzzleFlash})`;
      ctx.beginPath();
      ctx.arc(state.brimX - 74, GROUND_Y - 102, 26 * state.brimMuzzleFlash, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ff4655';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(state.brimX - 74, GROUND_Y - 102);
      ctx.lineTo(state.sovaX + 20, GROUND_Y - 90);
      ctx.stroke();
      ctx.restore();
    }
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
      const angle = Math.atan2(arrow.vy, arrow.vx);
      ctx.save();
      ctx.translate(arrow.x, arrow.y);
      ctx.rotate(angle);
      ctx.strokeStyle = '#ffffff';
      ctx.shadowColor = color;
      ctx.shadowBlur = 14;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-22, 0);
      ctx.lineTo(16, 0);
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(6, -8);
      ctx.lineTo(6, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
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
        ctx.lineWidth = 4;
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

  private drawComicSpeedLines(ctx: CanvasRenderingContext2D, intensity: number) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.6, intensity)})`;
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

  private drawScreenSpaceHud(ctx: CanvasRenderingContext2D, state: SimState, stage: StageConfig) {
    ctx.save();

    // Offscreen high-altitude arrow trackers
    for (const arrow of state.arrows) {
      if (!arrow.active) continue;
      // Project world position to screen space
      const sx = (arrow.x - state.camX) * state.camZoom + WORLD_W / 2;
      const sy = (arrow.y - state.camY) * state.camZoom + WORLD_H / 2;
      if (sy < 18) {
        const color = arrow.index === 1 ? '#38bdf8' : '#facc15';
        const altM = Math.max(1, Math.round((18 - sy) / 14));
        const cx = Math.max(66, Math.min(WORLD_W - 66, sx));
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(cx - 56, 12, 112, 28);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(cx - 56, 12, 112, 28);
        ctx.fillStyle = color;
        ctx.font = '900 13px "Noto Sans JP", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`↑ ${arrow.index}発目 ${altM}m`, cx, 30);
      }
    }

    // Brimstone Approach Countdown Danger Banner (during aiming phases!)
    if (
      state.phase === 'aim1' ||
      state.phase === 'charge1' ||
      state.phase === 'aim2' ||
      state.phase === 'charge2'
    ) {
      const urgent = state.brimCountdown < 3.0;
      const bx = WORLD_W / 2 - 175;
      const by = 12;
      ctx.fillStyle = urgent ? 'rgba(220, 38, 38, 0.94)' : 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(bx, by, 350, 38);
      ctx.strokeStyle = urgent ? '#fef08a' : '#fb923c';
      ctx.lineWidth = 3;
      ctx.strokeRect(bx, by, 350, 38);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 15px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `ブリムストーン到着まで あと ${state.brimCountdown.toFixed(1)}秒!!`,
        WORLD_W / 2,
        by + 25
      );
    }

    if (stage.windAccelX !== 0 && state.phase !== 'planting' && state.phase !== 'ready') {
      ctx.fillStyle = '#0369a1';
      ctx.fillRect(16, 14, 184, 28);
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '900 13px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`← 強風 (${stage.windAccelX})`, 108, 33);
    }

    // Kill Feed
    state.killFeed.slice(0, 3).forEach((kf, idx) => {
      const y = 14 + idx * 36;
      const w = 270;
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
