import { CutInType, drawFunnyCutIn, drawWeaponSilhouette } from './artwork';
import { GameAssets } from './assets';
import { meterToBounce, meterToChargeTier } from './simulation';
import {
  GROUND_Y,
  SHOCK_BLAST_RADIUS,
  SPIKE_X,
  WORLD_H,
  WORLD_W,
} from './stages';
import { ArrowEntity, RagdollState, SimState } from './types';

export class TacticalRenderer {
  private ctx: CanvasRenderingContext2D;
  private cloudTime = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
  }

  public render(state: SimState, assets: GameAssets, dt: number) {
    const ctx = this.ctx;
    this.cloudTime += dt;

    ctx.save();
    ctx.clearRect(0, 0, WORLD_W, WORLD_H);

    // Subtle screen shake on impact
    if (state.screenShake > 0.2) {
      const sx = (Math.random() - 0.5) * state.screenShake;
      const sy = (Math.random() - 0.5) * state.screenShake;
      ctx.translate(sx, sy);
    }

    // 1. Seamless Vertical 9:16 Sunny Sky + Site Background
    this.drawVerticalBackground(ctx, assets);

    // 1b. Offscreen 5v5 Brawl Edge Muzzle Flashes & Scorch Marks on Ground
    this.drawEdgeFlashes(ctx, state);
    this.drawScorchMarks(ctx, state);

    // 1c. Shrinking Ground Landing Shadows for descending Shock Darts!
    this.drawLandingShadows(ctx, state);

    // 2. Dust / smoke puffs
    this.drawDustPuffs(ctx, state);

    // 3. Spike on ground (hidden during crouching plant/ready since sovaPlant art already shows Sova typing on the Spike!)
    if (state.spikePlanted && state.phase !== 'ready') {
      this.drawSpike(ctx, state, assets);
    }

    // 3b. Brimstone Celebration Taunt Spray ("EZ!! w")
    if (state.brimSprayActive && state.brimSprayAlpha > 0.02) {
      this.drawBrimSpray(ctx, state);
    }

    // 4. BIG Close-up Characters (Only Sova on screen at start!)
    this.drawSova(ctx, state, assets);
    this.drawEnemyCover(ctx, state, assets);
    this.drawBrimstone(ctx, state, assets);

    // 4a. Flying Comedic Props (Brimstone's Orange Beret + Offscreen Ally flying across on TK!)
    this.drawFlyingProps(ctx, state);

    // 4b. Brimstone's Translucent Semicircular Dome Smoke over the Spike!
    if (state.smokeActive && state.smokeRadius > 1 && state.smokeAlpha > 0.02) {
      this.drawBrimSmoke(ctx, state);
    }

    // 4c. Gunfire Bullet Tracers + Expanding Shockwaves + Sparks / Shells / Stars / Sweat!
    this.drawBulletTracers(ctx, state);
    this.drawShockwaves(ctx, state);
    this.drawSparks(ctx, state);

    // 4d. Alternating Blue (Ally) & Red (Enemy) Offscreen Shouts ("ゴラァ!!" "シバくぞゴルァ!!" "当たるかゴルァ!!")
    this.drawOffscreenShouts(ctx, state);

    // 5. Big Smartphone-Friendly Meters directly above Sova!
    if (state.phase === 'bounce1' || state.phase === 'bounce2') {
      this.drawBounceMeter(ctx, state);
    } else if (state.phase === 'aim1' || state.phase === 'aim2') {
      this.drawOscillatingAimLine(ctx, state);
    } else if (state.phase === 'charge1' || state.phase === 'charge2') {
      this.drawLockedLineAndChargeGauge(ctx, state);
    }

    // 6. Planting Progress Bar
    if (state.phase === 'planting') {
      this.drawPlantingGauge(ctx, state);
    }

    // 7. Shock Darts & Electric Dome Explosions
    for (const arrow of state.arrows) {
      this.drawArrow(ctx, arrow, state.elapsed);
    }

    // 8. Comic Onomatopoeia
    this.drawFloatingTexts(ctx, state);

    // 8b. Subtle Offscreen Flashbang Glare during 5v5 Brawl
    if (state.flashbangAlpha > 0.01) {
      ctx.save();
      ctx.fillStyle = `rgba(255, 255, 240, ${state.flashbangAlpha})`;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      ctx.restore();
    }

    // 8c. Manga Black-and-White Lightning IMPACT FRAME on kill!
    if (state.impactFrameTimer > 0) {
      this.drawImpactFrame(ctx, state.impactFrameTimer);
    }

    // 9. Speed lines, Top Compact HUD / Kill Feed, Cut-In, and PERFECT DOUBLE SHOCK Stamp!
    if (state.comicFlash > 0.02) {
      this.drawComicSpeedLines(ctx, state.comicFlash);
    }
    this.drawHudOverlays(ctx, state);

    if (state.cutIn) {
      const p = Math.min(1, state.cutIn.timer / state.cutIn.duration);
      const cutImg = assets.cutIns[state.cutIn.type];
      if (cutImg) {
        this.drawImageCutIn(ctx, cutImg, state.cutIn.type, state.cutIn.text, p);
      } else {
        drawFunnyCutIn(ctx, WORLD_W, WORLD_H, state.cutIn.type, state.cutIn.text, p);
      }
    }

    if (state.perfectSyncTimer > 0) {
      this.drawPerfectSyncStamp(ctx, state.perfectSyncTimer);
    }

    ctx.restore();
  }

  private drawVerticalBackground(ctx: CanvasRenderingContext2D, assets: GameAssets) {
    // Rich blue sky gradient across upper 60% of the vertical phone screen
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 520);
    skyGrad.addColorStop(0, '#1e88e5');
    skyGrad.addColorStop(0.55, '#4fc3f7');
    skyGrad.addColorStop(1, '#9be2fe');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, WORLD_W, 560);

    // Soft animated anime clouds drifting across open sky
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    const clouds = [
      { x: 90, y: 120, s: 1.0, spd: 8 },
      { x: 370, y: 195, s: 0.85, spd: 5 },
      { x: 220, y: 270, s: 0.7, spd: 6.5 },
    ];
    for (const c of clouds) {
      const cx = ((c.x + this.cloudTime * c.spd) % (WORLD_W + 180)) - 90;
      ctx.beginPath();
      ctx.arc(cx, c.y, 26 * c.s, 0, Math.PI * 2);
      ctx.arc(cx + 26 * c.s, c.y - 8 * c.s, 32 * c.s, 0, Math.PI * 2);
      ctx.arc(cx + 56 * c.s, c.y, 24 * c.s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Draw sunlit Ascent-style site architecture seamlessly along the lower stage!
    if (assets.bgSite) {
      // Crop center-right portion of bg_site (preserving natural 1:1 proportions, zero squishing!)
      const img = assets.bgSite;
      const srcH = img.height;
      const srcW = Math.round(srcH * (WORLD_W / 440));
      const srcX = Math.max(0, Math.min(img.width - srcW, Math.round(img.width * 0.44)));
      const destY = 342;
      const destH = 440;
      ctx.drawImage(img, srcX, 0, srcW, srcH, 0, destY, WORLD_W, destH);

      // Blend top edge of bg_site smoothly into the sky gradient
      const blendGrad = ctx.createLinearGradient(0, destY - 10, 0, destY + 125);
      blendGrad.addColorStop(0, '#7cd4fb');
      blendGrad.addColorStop(1, 'rgba(124, 212, 251, 0)');
      ctx.fillStyle = blendGrad;
      ctx.fillRect(0, destY - 10, WORLD_W, 135);
    }

    // Clean stone floor + dark stylish bottom pedestal area behind the Stop button
    const floorGrad = ctx.createLinearGradient(0, GROUND_Y, 0, WORLD_H);
    floorGrad.addColorStop(0, '#334155');
    floorGrad.addColorStop(0.14, '#1e293b');
    floorGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, GROUND_Y, WORLD_W, WORLD_H - GROUND_Y);

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(WORLD_W, GROUND_Y);
    ctx.stroke();
  }

  private drawDustPuffs(ctx: CanvasRenderingContext2D, state: SimState) {
    ctx.save();
    for (const p of state.dustPuffs) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife) * 0.8;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * STEP 1: Bounce Meter (0 | 1 | 2) with 2 clear vertical lines!
   */
  private drawBounceMeter(ctx: CanvasRenderingContext2D, state: SimState) {
    const isSecond = state.phase === 'bounce2';
    const accent = isSecond ? '#facc15' : '#38bdf8';

    const gw = 396;
    const gh = 50;
    const gx = (WORLD_W - gw) / 2;
    const gy = 270;
    const segW = gw / 3;
    const currentBounce = meterToBounce(state.oscBounce);

    ctx.save();
    // Rounded comic card backdrop
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.beginPath();
    ctx.roundRect(gx - 14, gy - 44, gw + 28, gh + 62, 16);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 19px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      isSecond ? '2発目 バウンス数 (速い!!)' : '1発目 バウンス数を選べ!!',
      WORLD_W / 2,
      gy - 15
    );

    const colors = ['#38bdf8', '#facc15', '#fb923c'];
    const labels = ['0回', '1回', '2回'];

    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = colors[i];
      ctx.globalAlpha = currentBounce === i ? 0.72 : 0.22;
      ctx.fillRect(gx + i * segW, gy, segW, gh);
      ctx.globalAlpha = 1;
      ctx.fillStyle = currentBounce === i ? '#ffffff' : '#cbd5e1';
      ctx.font = '900 20px "Noto Sans JP", sans-serif';
      ctx.fillText(labels[i], gx + i * segW + segW / 2, gy + 32);
    }

    // 2 bold white vertical lines
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    for (let d = 1; d <= 2; d++) {
      const lx = gx + d * segW;
      ctx.beginPath();
      ctx.moveTo(lx, gy);
      ctx.lineTo(lx, gy + gh);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(gx, gy, gw, gh);

    // Moving needle
    const nx = gx + gw * state.oscBounce;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(nx - 4, gy - 7, 8, gh + 14);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(nx - 4, gy - 7, 8, gh + 14);
    ctx.restore();
  }

  /**
   * STEP 2: Left-Right Sweeping Aim Line above Sova — with Radiant Gold Sweet-Spot Flash at ~90°!
   */
  private drawOscillatingAimLine(ctx: CanvasRenderingContext2D, state: SimState) {
    const ox = state.sovaX + 20;
    const oy = GROUND_Y - 178;
    const isSecond = state.phase === 'aim2';
    const isSweetSpot = Math.abs(state.oscAngleDeg - 90) <= 4.2;
    const baseColor = isSecond ? '#facc15' : '#38bdf8';
    const color = isSweetSpot ? '#fef08a' : baseColor;
    const radius = 195;

    ctx.save();
    // Semicircle sweep guide
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 5;
    ctx.setLineDash([9, 9]);
    ctx.beginPath();
    ctx.arc(ox, oy, radius, -Math.PI * 0.85, -Math.PI * 0.15);
    ctx.stroke();
    ctx.setLineDash([]);

    // Straight up 90° center sweet-spot beacon tick
    ctx.strokeStyle = isSweetSpot ? '#fef08a' : 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = isSweetSpot ? 6 : 3.5;
    if (isSweetSpot) {
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 18;
    }
    ctx.beginPath();
    ctx.moveTo(ox, oy - radius + 12);
    ctx.lineTo(ox, oy - radius - 22);
    ctx.stroke();
    ctx.shadowBlur = 0;

    const rad = (state.oscAngleDeg * Math.PI) / 180;
    const ex = ox + Math.cos(rad) * (radius + (isSweetSpot ? 36 : 26));
    const ey = oy - Math.sin(rad) * (radius + (isSweetSpot ? 36 : 26));

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = isSweetSpot ? 16 : 12;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.lineWidth = isSweetSpot ? 10 : 7;
    ctx.shadowColor = isSweetSpot ? '#ffffff' : color;
    ctx.shadowBlur = isSweetSpot ? 26 : 14;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    if (isSweetSpot) {
      // Bright white-gold core + star flash at tip when crossing straight up!
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }

    ctx.translate(ex, ey);
    ctx.rotate(-rad);
    ctx.fillStyle = isSweetSpot ? '#ffffff' : color;
    ctx.beginPath();
    ctx.moveTo(isSweetSpot ? 22 : 16, 0);
    ctx.lineTo(-12, isSweetSpot ? -15 : -12);
    ctx.lineTo(-12, isSweetSpot ? 15 : 12);
    ctx.closePath();
    ctx.fill();

    if (isSweetSpot) {
      // Crisp 4-point diamond sparkle!
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(24, 0);
      ctx.lineTo(10, -5);
      ctx.lineTo(6, -18);
      ctx.lineTo(2, -5);
      ctx.lineTo(-12, 0);
      ctx.lineTo(2, 5);
      ctx.lineTo(6, 18);
      ctx.lineTo(10, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Label pill above arc
    ctx.save();
    const lockedB = isSecond ? state.lockedBounce2 : state.lockedBounce1;
    const label = isSecond
      ? `2発目(速!!) ${Math.round(state.oscAngleDeg)}° [バウンス:${lockedB}]`
      : `1発目 向き ${Math.round(state.oscAngleDeg)}° [バウンス:${lockedB}]`;
    ctx.font = '900 18px "Noto Sans JP", sans-serif';
    const tw = ctx.measureText(label).width + 28;
    const bx = WORLD_W / 2 - tw / 2;
    const by = 225;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.beginPath();
    ctx.roundRect(bx, by, tw, 38, 12);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.fillText(label, WORLD_W / 2, by + 25);
    ctx.restore();
  }

  /**
   * STEP 3: 3-Stage Charge Gauge with 2 BOLD vertical divider lines!
   */
  private drawLockedLineAndChargeGauge(ctx: CanvasRenderingContext2D, state: SimState) {
    const ox = state.sovaX + 20;
    const oy = GROUND_Y - 178;
    const isSecond = state.phase === 'charge2';
    const accent = isSecond ? '#facc15' : '#38bdf8';
    const lockedDeg = isSecond ? state.lockedAngle2 : state.lockedAngle1;
    const rad = (lockedDeg * Math.PI) / 180;
    const currentTier = meterToChargeTier(state.oscCharge);
    const len = 85 + currentTier * 50;

    // Locked angle line + Live 3-Tier Bow Charge Energy Aura!
    ctx.save();
    ctx.strokeStyle = currentTier === 3 ? '#ffffff' : accent;
    ctx.lineWidth = currentTier === 3 ? 8 : 6;
    ctx.shadowColor = currentTier === 3 ? '#ff4655' : accent;
    ctx.shadowBlur = currentTier * 9;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ox + Math.cos(rad) * len, oy - Math.sin(rad) * len);
    ctx.stroke();
    ctx.setLineDash([]);

    // Crackling Electric Energy Orb growing at Sova's bow as charge climbs 1 -> 2 -> 3!
    const orbR = 14 + currentTier * 12 + Math.sin(performance.now() * 0.03) * 3;
    const orbColor =
      currentTier === 1
        ? 'rgba(56, 189, 248, 0.78)'
        : currentTier === 2
        ? 'rgba(250, 204, 21, 0.85)'
        : 'rgba(255, 255, 255, 0.96)';
    const orbGlow =
      currentTier === 1 ? '#38bdf8' : currentTier === 2 ? '#facc15' : '#ff4655';
    const orbGrad = ctx.createRadialGradient(ox, oy, 2, ox, oy, orbR * 1.5);
    orbGrad.addColorStop(0, orbColor);
    orbGrad.addColorStop(0.55, orbGlow);
    orbGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = orbGrad;
    ctx.beginPath();
    ctx.arc(ox, oy, orbR * 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Jagged crackling electric arcs around the bow (more intense at Tier 3!)
    const arcCount = currentTier * 2 + 1;
    const tNow = performance.now() * 0.025;
    ctx.strokeStyle = currentTier === 3 ? '#fef08a' : '#e0f2fe';
    ctx.lineWidth = currentTier === 3 ? 3 : 2;
    for (let i = 0; i < arcCount; i++) {
      const a = (i / arcCount) * Math.PI * 2 + tNow;
      const r1 = orbR * 0.4;
      const r2 = orbR * (1.25 + currentTier * 0.25);
      ctx.beginPath();
      ctx.moveTo(ox + Math.cos(a) * r1, oy + Math.sin(a) * r1);
      ctx.lineTo(
        ox + Math.cos(a + 0.25) * ((r1 + r2) * 0.55),
        oy + Math.sin(a + 0.25) * ((r1 + r2) * 0.55)
      );
      ctx.lineTo(ox + Math.cos(a) * r2, oy + Math.sin(a) * r2);
      ctx.stroke();
    }
    ctx.restore();

    const gw = 396;
    const gh = 50;
    const gx = (WORLD_W - gw) / 2;
    const gy = 270;
    const segW = gw / 3;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.beginPath();
    ctx.roundRect(gx - 14, gy - 44, gw + 28, gh + 76, 16);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 19px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      isSecond ? '2発目チャージ (速!!) ストップで発射!' : '1発目チャージ!! ストップで発射!',
      WORLD_W / 2,
      gy - 15
    );

    const tierColors = ['#38bdf8', '#22c55e', '#ff4655'];
    const tierLabels = ['チャージ 1', 'チャージ 2', 'チャージ 3'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = tierColors[i];
      ctx.globalAlpha = 0.25;
      ctx.fillRect(gx + i * segW, gy, segW, gh);
      ctx.globalAlpha = 1;
    }

    // Active gauge bar
    const fillGrad = ctx.createLinearGradient(gx, gy, gx + gw, gy);
    fillGrad.addColorStop(0, '#38bdf8');
    fillGrad.addColorStop(0.5, '#22c55e');
    fillGrad.addColorStop(1, '#ff4655');
    ctx.fillStyle = fillGrad;
    ctx.fillRect(gx, gy, gw * state.oscCharge, gh);

    // TWO BOLD VERTICAL DIVIDER LINES clearly showing the 3 charge tiers!
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    for (let d = 1; d <= 2; d++) {
      const lx = gx + d * segW;
      ctx.beginPath();
      ctx.moveTo(lx, gy - 3);
      ctx.lineTo(lx, gy + gh + 3);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(gx, gy, gw, gh);

    for (let i = 0; i < 3; i++) {
      const isActive = currentTier === i + 1;
      ctx.fillStyle = isActive ? '#fde047' : '#cbd5e1';
      ctx.font = '900 15px "Noto Sans JP", sans-serif';
      ctx.fillText(tierLabels[i], gx + i * segW + segW / 2, gy + gh + 22);
    }

    // Moving needle
    const nx = gx + gw * state.oscCharge;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(nx - 4, gy - 7, 8, gh + 14);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(nx - 4, gy - 7, 8, gh + 14);
    ctx.restore();
  }

  private drawPlantingGauge(ctx: CanvasRenderingContext2D, state: SimState) {
    const gw = 320;
    const gh = 28;
    const gx = (WORLD_W - gw) / 2;
    const gy = 390;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.beginPath();
    ctx.roundRect(gx - 14, gy - 42, gw + 28, gh + 56, 14);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.font = '900 19px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    const dots = '.'.repeat(1 + (Math.floor(performance.now() / 180) % 3));
    ctx.fillText(`ピピピッ！スパイク設置中${dots}`, WORLD_W / 2, gy - 14);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(gx, gy, gw, gh);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(gx, gy, gw * state.plantProgress, gh);

    ctx.fillStyle = '#0f172a';
    ctx.font = '900 16px "Rajdhani", sans-serif';
    ctx.fillText(`${Math.round(state.plantProgress * 100)}%`, WORLD_W / 2, gy + 20);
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
    ctx.font = '900 16px "Noto Sans JP", sans-serif';
    const padX = 16;
    const tw = Math.min(WORLD_W - 28, ctx.measureText(text).width + padX * 2);
    const th = 38;
    const bx = Math.max(14, Math.min(WORLD_W - tw - 14, x - tw / 2));
    const by = Math.max(92, y - th);

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(bx, by, tw, th, 14);
    ctx.fill();
    ctx.stroke();

    const tipX = Math.max(bx + 20, Math.min(bx + tw - 20, x));
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(tipX - 8, by + th - 1);
    ctx.lineTo(tipX + 8, by + th - 1);
    ctx.lineTo(tipX, by + th + 10);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(tipX - 8, by + th);
    ctx.lineTo(tipX, by + th + 10);
    ctx.lineTo(tipX + 8, by + th);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.fillText(text, bx + tw / 2, by + 25, tw - 18);
    ctx.restore();
  }

  private drawSpike(ctx: CanvasRenderingContext2D, state: SimState, assets: GameAssets) {
    const sx = SPIKE_X;
    const sy = GROUND_Y;

    // Spike beep pulse ring accelerates dramatically as Brimstone nears 100% defuse!
    const pulseSpeed = state.brimState === 'defusing' ? 0.0024 + state.defuseProgress * 0.0085 : 0.0024;
    const pulse = (performance.now() * pulseSpeed) % 1;
    ctx.save();
    ctx.strokeStyle = state.spikeDefused
      ? 'rgba(56, 189, 248, 0.45)'
      : `rgba(255, 70, 85, ${(1 - pulse) * 0.85})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(sx, sy - 4, 24 + pulse * 86, 8 + pulse * 20, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (assets.spike) {
      const drawH = 88;
      const drawW = (assets.spike.width / assets.spike.height) * drawH;
      ctx.drawImage(assets.spike, sx - drawW / 2, sy - drawH + 4, drawW, drawH);
    } else {
      ctx.fillStyle = '#111827';
      ctx.fillRect(sx - 18, sy - 65, 36, 65);
    }

    if (state.brimState === 'defusing' && state.brimAlive) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(state.brimX - 36, GROUND_Y - 108);
      ctx.lineTo(sx, sy - 45);
      ctx.stroke();

      const bw = 240;
      const bh = 22;
      const bx = WORLD_W / 2 - bw / 2;
      const by = 370;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.beginPath();
      ctx.roundRect(bx - 12, by - 36, bw + 24, bh + 48, 12);
      ctx.fill();
      ctx.strokeStyle = '#ff4655';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.font = '900 17px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`ブリム解除中!! ${Math.round(state.defuseProgress * 100)}%`, WORLD_W / 2, by - 10);

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = state.defuseProgress > 0.5 ? '#ff4655' : '#38bdf8';
      ctx.fillRect(bx, by, bw * state.defuseProgress, bh);
    }

    if (state.spikeExploded) {
      const grad = ctx.createRadialGradient(sx, sy - 30, 14, sx, sy - 30, 260);
      grad.addColorStop(0, 'rgba(56, 189, 248, 0.95)');
      grad.addColorStop(0.5, 'rgba(250, 204, 21, 0.5)');
      grad.addColorStop(1, 'rgba(15, 25, 35, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy - 30, 260, 0, Math.PI * 2);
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
    hideHud = false,
    tiltRad = 0,
    charred = false
  ) {
    ctx.save();
    ctx.translate(x, y);

    // Soft grounded shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 2, alive ? 64 : 76, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    if (!alive && ragdoll.active) {
      ctx.translate(0, -90 + ragdoll.offsetY);
      ctx.rotate(ragdoll.rot);
      ctx.filter = 'brightness(0.45) contrast(1.35)';
      ctx.translate(0, 90);
    } else {
      ctx.translate(0, -hopY);
      if (tiltRad !== 0) ctx.rotate(tiltRad);
      ctx.scale(flipX ? -1 : 1, squishScaleY);
      if (charred) {
        ctx.filter = 'brightness(0.68) contrast(1.28) sepia(0.28)';
      }
    }

    if (sprite) {
      const w = (sprite.width / sprite.height) * targetH;
      ctx.drawImage(sprite, -w / 2, -targetH + 6, w, targetH);
    } else {
      ctx.fillStyle = accentColor;
      ctx.fillRect(-35, -targetH, 70, targetH);
    }
    ctx.restore();

    const drawHeightNow = alive ? targetH * squishScaleY + hopY : 86 - Math.min(0, ragdoll.offsetY);

    if (!hideHud) {
      const barW = 112;
      const barY = -drawHeightNow - 18;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.beginPath();
      ctx.roundRect(-barW / 2 - 6, barY - 16, barW + 12, 30, 8);
      ctx.fill();
      ctx.fillStyle = alive ? accentColor : '#94a3b8';
      ctx.font = '900 13px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(alive ? `${label} (${hp})` : `${label} [ダウン]`, 0, barY - 2);

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-barW / 2, barY + 4, barW, 6);
      ctx.fillStyle = accentColor;
      ctx.fillRect(-barW / 2, barY + 4, barW * Math.max(0, hp / maxHp), 6);
    }

    ctx.restore();

    if (speech) {
      const bubbleY = hideHud ? y - drawHeightNow - 14 : y - drawHeightNow - 48;
      this.drawSpeechBubble(ctx, x, bubbleY, speech, accentColor);
    }
  }

  private drawSova(ctx: CanvasRenderingContext2D, state: SimState, assets: GameAssets) {
    if (state.sovaX < -150) return;

    const isCrouching = state.phase === 'planting' || state.phase === 'ready';
    const isCharging = state.phase === 'charge1' || state.phase === 'charge2';
    const chargeTier = isCharging ? meterToChargeTier(state.oscCharge) : 0;
    const chargeShake = isCharging && chargeTier === 3 ? (Math.random() - 0.5) * 5.5 : 0;
    const sprite = isCrouching && assets.sovaPlant ? assets.sovaPlant : assets.sova;
    const jitterX = state.phase === 'planting' ? Math.sin(performance.now() * 0.06) * 3 : chargeShake;
    const runHop = state.sovaRunning ? Math.abs(Math.sin(performance.now() * 0.026)) * 20 : 0;

    // Subtle body lean tracking the live aim line!
    let tiltRad = 0;
    if (state.phase === 'aim1' || state.phase === 'aim2') {
      tiltRad = ((90 - state.oscAngleDeg) * Math.PI) / 180 * 0.14;
    } else if (state.phase === 'charge1') {
      tiltRad = ((90 - state.lockedAngle1) * Math.PI) / 180 * 0.14;
    } else if (state.phase === 'charge2') {
      tiltRad = ((90 - state.lockedAngle2) * Math.PI) / 180 * 0.14;
    }

    const showSpeech =
      state.phase === 'planting' ||
      state.phase === 'ready' ||
      state.phase === 'watch' ||
      state.phase === 'result';

    this.drawSpriteCharacter(
      ctx,
      sprite,
      state.sovaX + (isCrouching ? 24 : 0) + jitterX,
      state.sovaY,
      isCrouching ? 225 : 275,
      state.sovaFacing === -1,
      state.sovaAlive,
      state.sovaRagdoll,
      runHop,
      1.0,
      'ソーヴァ',
      state.sovaHp,
      85,
      '#38bdf8',
      showSpeech ? state.sovaSpeech : '',
      isCrouching,
      tiltRad,
      false
    );
  }

  private drawEnemyCover(ctx: CanvasRenderingContext2D, state: SimState, assets: GameAssets) {
    if (state.coverState === 'waiting') return;
    if (state.coverX > WORLD_W + 170) return;

    const runHop = state.coverAlive ? Math.abs(Math.sin(performance.now() * 0.025)) * 16 : 0;

    this.drawSpriteCharacter(
      ctx,
      assets.reyna,
      state.coverX,
      state.coverY,
      235,
      false,
      state.coverAlive,
      state.coverRagdoll,
      runHop,
      1.0,
      'レイナ',
      state.coverAlive ? 100 : 0,
      100,
      '#e879f9',
      state.coverSpeech
    );
  }

  private drawBrimstone(ctx: CanvasRenderingContext2D, state: SimState, assets: GameAssets) {
    if (state.brimState === 'waiting') return;

    const isTeabag = state.brimState === 'celebrating' && state.brimAlive;
    const isDefusing = state.brimState === 'defusing' && state.brimAlive;
    const squishY = isTeabag
      ? 0.72 + Math.abs(Math.sin(performance.now() * 0.024)) * 0.28
      : isDefusing
      ? 0.8
      : 1.0;
    const runHop =
      state.brimState === 'running' ? Math.abs(Math.sin(performance.now() * 0.022)) * 16 : 0;

    this.drawSpriteCharacter(
      ctx,
      assets.brimstone,
      state.brimX,
      state.brimY,
      268,
      false,
      state.brimAlive,
      state.brimRagdoll,
      runHop,
      squishY,
      'ブリムストーン',
      state.brimHp,
      state.brimMaxHp,
      '#fb923c',
      state.brimSpeech,
      false,
      0,
      state.brimCharred
    );

    if (state.brimMuzzleFlash > 0.05) {
      ctx.save();
      ctx.fillStyle = `rgba(254, 240, 138, ${state.brimMuzzleFlash})`;
      ctx.beginPath();
      ctx.arc(state.brimX - 104, GROUND_Y - 150, 34 * state.brimMuzzleFlash, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ff4655';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(state.brimX - 104, GROUND_Y - 150);
      ctx.lineTo(state.sovaX + 20, GROUND_Y - 135);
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
      ctx.lineWidth = 5;
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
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
        const altM = Math.max(1, Math.round((14 - arrow.y) / 14));
        const cx = Math.max(66, Math.min(WORLD_W - 66, arrow.x));
        const falling = arrow.vy > 0;
        const flash = falling && Math.floor(performance.now() / 110) % 2 === 0;
        ctx.save();
        ctx.fillStyle = falling ? 'rgba(127, 29, 29, 0.94)' : 'rgba(15, 23, 42, 0.92)';
        ctx.beginPath();
        ctx.roundRect(cx - 60, 76, 120, 30, 8);
        ctx.fill();
        ctx.strokeStyle = flash ? '#ffffff' : falling ? '#facc15' : color;
        ctx.lineWidth = falling ? 3 : 2.5;
        ctx.stroke();
        ctx.fillStyle = falling ? '#fef08a' : color;
        ctx.font = '900 13px "Noto Sans JP", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          falling ? `▼ ${arrow.index}発目 落下 ${altM}m` : `↑ ${arrow.index}発目 ${altM}m`,
          cx,
          96
        );
        ctx.restore();
      } else {
        const angle = Math.atan2(arrow.vy, arrow.vx);
        ctx.save();
        ctx.translate(arrow.x, arrow.y);
        ctx.rotate(angle);
        ctx.strokeStyle = '#ffffff';
        ctx.shadowColor = color;
        ctx.shadowBlur = 16;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(-26, 0);
        ctx.lineTo(18, 0);
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(26, 0);
        ctx.lineTo(6, -10);
        ctx.lineTo(6, 10);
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
          6,
          arrow.explodeX,
          arrow.explodeY,
          r
        );
        grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
        grad.addColorStop(0.45, `rgba(56, 189, 248, ${alpha * 0.75})`);
        grad.addColorStop(1, `rgba(14, 165, 233, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(arrow.explodeX, arrow.explodeY, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(250, 204, 21, ${alpha})`;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(arrow.explodeX, arrow.explodeY, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.lineWidth = 3;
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
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#0f172a';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  private drawComicSpeedLines(ctx: CanvasRenderingContext2D, intensity: number) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.55, intensity)})`;
    ctx.lineWidth = 3;
    const cx = WORLD_W / 2;
    const cy = WORLD_H * 0.45;
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2 + intensity * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 190, cy + Math.sin(a) * 260);
      ctx.lineTo(cx + Math.cos(a) * 460, cy + Math.sin(a) * 620);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawBrimSmoke(ctx: CanvasRenderingContext2D, state: SimState) {
    const cx = SPIKE_X + 26;
    const baseY = GROUND_Y;
    const r = state.smokeRadius;
    const t = performance.now() * 0.0025;
    const shocked = state.smokeShockTimer > 0;

    ctx.save();
    ctx.globalAlpha = state.smokeAlpha;
    // True SEMICIRCULAR DOME resting flat on GROUND_Y (electrifies bright cyan & disperses when Shock Dart hits!)
    const grad = ctx.createRadialGradient(cx, baseY - r * 0.35, r * 0.12, cx, baseY, r);
    if (shocked) {
      grad.addColorStop(0, 'rgba(224, 242, 254, 0.45)');
      grad.addColorStop(0.65, 'rgba(56, 189, 248, 0.55)');
      grad.addColorStop(1, 'rgba(14, 165, 233, 0.72)');
    } else {
      grad.addColorStop(0, 'rgba(255, 178, 92, 0.22)');
      grad.addColorStop(0.72, 'rgba(224, 114, 42, 0.38)');
      grad.addColorStop(1, 'rgba(124, 45, 18, 0.56)');
    }

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, baseY, r, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();

    // Inner subtle smoky dome cloud wisps clipped to the semicircle
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, baseY, r, Math.PI, 0, false);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = shocked ? 'rgba(186, 230, 253, 0.3)' : 'rgba(255, 224, 178, 0.16)';
    for (let i = 0; i < 5; i++) {
      const a = Math.PI + ((i + 0.5) / 5) * Math.PI;
      const wx = cx + Math.cos(a) * (r * 0.62) + Math.sin(t + i) * 8;
      const wy = baseY + Math.sin(a) * (r * 0.62);
      ctx.beginPath();
      ctx.arc(wx, wy, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
    if (shocked) {
      // Crackling electric arcs racing across the smoke dome!
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const a1 = Math.PI + (i / 6) * Math.PI;
        const a2 = Math.PI + ((i + 1) / 6) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a1) * r * 0.85, baseY + Math.sin(a1) * r * 0.85);
        ctx.lineTo(
          cx + Math.cos((a1 + a2) * 0.5) * r * (0.55 + Math.random() * 0.35),
          baseY + Math.sin((a1 + a2) * 0.5) * r * (0.55 + Math.random() * 0.35)
        );
        ctx.lineTo(cx + Math.cos(a2) * r * 0.85, baseY + Math.sin(a2) * r * 0.85);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Crisp glowing semicircular dome rim
    ctx.strokeStyle = shocked ? 'rgba(125, 211, 252, 0.95)' : 'rgba(255, 198, 128, 0.78)';
    ctx.lineWidth = shocked ? 6 : 4;
    ctx.beginPath();
    ctx.arc(cx, baseY, r - 2, Math.PI, 0, false);
    ctx.stroke();

    // Ground base seal line of the dome
    ctx.strokeStyle = shocked ? 'rgba(56, 189, 248, 0.9)' : 'rgba(251, 146, 60, 0.72)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx - r, baseY);
    ctx.lineTo(cx + r, baseY);
    ctx.stroke();

    // Small tag above dome apex
    if (!shocked) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.76)';
      ctx.beginPath();
      ctx.roundRect(cx - 64, baseY - r - 28, 128, 22, 999);
      ctx.fill();
      ctx.fillStyle = '#fdba74';
      ctx.font = '900 11.5px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('スカイスモーク (透過)', cx, baseY - r - 13);
    }
    ctx.restore();
  }

  private drawBulletTracers(ctx: CanvasRenderingContext2D, state: SimState) {
    ctx.save();
    for (const tr of state.tracers) {
      const alpha = Math.max(0, 1 - tr.life / tr.maxLife);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = tr.color;
      ctx.lineWidth = 4;
      ctx.shadowColor = tr.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(tr.x1, tr.y1);
      ctx.lineTo(tr.x2, tr.y2);
      ctx.stroke();

      // Bullet spark at impact end
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(tr.x2, tr.y2, 5 * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawOffscreenShouts(ctx: CanvasRenderingContext2D, state: SimState) {
    ctx.save();
    for (const sh of state.shouts) {
      const alpha = Math.min(1, (1 - sh.life / sh.maxLife) * 1.6);
      ctx.globalAlpha = alpha;
      const isAlly = sh.team === 'ally';
      const x = isAlly ? 16 : WORLD_W - 16;

      ctx.font = '900 22px "Noto Sans JP", sans-serif';
      ctx.textAlign = isAlly ? 'left' : 'right';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#0f172a';
      ctx.strokeText(sh.text, x, sh.y);
      ctx.fillStyle = isAlly ? '#38bdf8' : '#ff4655';
      ctx.fillText(sh.text, x, sh.y);
    }
    ctx.restore();
  }

  private drawHudOverlays(ctx: CanvasRenderingContext2D, state: SimState) {
    ctx.save();

    // 5v5 -> 3v1 Live Alive Counter (Blue Allies vs Red Enemies) right below top bar!
    if (state.phase !== 'planting' && state.phase !== 'ready') {
      const cw = 186;
      const cx = (WORLD_W - cw) / 2;
      const cy = 62;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.beginPath();
      ctx.roundRect(cx, cy, cw, 38, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = '900 21px "Rajdhani", "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(`味方 ${state.allyAliveCount}`, cx + 48, cy + 26);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '900 14px "Rajdhani", sans-serif';
      ctx.fillText('VS', cx + cw / 2, cy + 25);
      ctx.font = '900 21px "Rajdhani", "Noto Sans JP", sans-serif';
      ctx.fillStyle = '#ff4655';
      ctx.fillText(`敵 ${state.enemyAliveCount}`, cx + cw - 48, cy + 26);
    }

    // Show Brimstone warning countdown only once it gets close (under 8s)
    const isAimPhase =
      state.phase === 'bounce1' ||
      state.phase === 'aim1' ||
      state.phase === 'charge1' ||
      state.phase === 'bounce2' ||
      state.phase === 'aim2' ||
      state.phase === 'charge2';

    if (isAimPhase && state.brimCountdown <= 8.0) {
      const urgent = state.brimCountdown < 4.5;
      const bw = 290;
      const bx = (WORLD_W - bw) / 2;
      const by = 110;
      ctx.fillStyle = urgent ? 'rgba(220, 38, 38, 0.94)' : 'rgba(15, 23, 42, 0.88)';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 34, 999);
      ctx.fill();
      ctx.strokeStyle = urgent ? '#fef08a' : '#fb923c';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 14px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`ブリム突入まで あと ${state.brimCountdown.toFixed(1)}秒`, WORLD_W / 2, by + 22);
    }

    // Left-edge Ally Scream Bubble when friendly fire happens offscreen!
    if (state.allySpeech) {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.roundRect(14, 535, 330, 44, 12);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.font = '900 14px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`← 味方: ${state.allySpeech}`, 24, 563);
    }

    // Top-right Authentic VALORANT 2-Tone Split Kill Feed (weapon silhouettes + headshot icons!)
    state.killFeed.slice(0, 5).forEach((kf, idx) => {
      const h = 25;
      const y = 108 + idx * 30;
      const w = 266;
      const x = WORLD_W - w - 10;
      const midX = x + w * 0.5;

      const leftBg =
        kf.isTeamKill || kf.isSelf
          ? 'rgba(180, 83, 9, 0.92)'
          : kf.killerTeam === 'ally'
          ? 'rgba(14, 116, 144, 0.9)'
          : 'rgba(190, 18, 60, 0.9)';
      const rightBg =
        kf.isTeamKill || kf.isSelf
          ? 'rgba(217, 119, 6, 0.92)'
          : kf.victimTeam === 'ally'
          ? 'rgba(14, 116, 144, 0.88)'
          : 'rgba(190, 18, 60, 0.88)';

      ctx.save();
      // Left trapezoid (killer side)
      ctx.fillStyle = leftBg;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(midX + 8, y);
      ctx.lineTo(midX - 6, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      ctx.fill();

      // Right trapezoid (victim side)
      ctx.fillStyle = rightBg;
      ctx.beginPath();
      ctx.moveTo(midX + 8, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(midX - 6, y + h);
      ctx.closePath();
      ctx.fill();

      // Bright VALORANT outer accent bars
      ctx.fillStyle = kf.killerTeam === 'ally' ? '#5eead4' : '#fda4af';
      ctx.fillRect(x, y, 3.5, h);
      ctx.fillStyle = kf.victimTeam === 'ally' ? '#5eead4' : '#fda4af';
      ctx.fillRect(x + w - 3.5, y, 3.5, h);

      // Subtle border
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, w, h);

      // Killer name (right-aligned left of weapon)
      ctx.font = '900 11.5px "Noto Sans JP", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'right';
      ctx.fillText(kf.killer, midX - 24, y + 17, 94);

      // Weapon silhouette + optional Headshot reticle in center!
      drawWeaponSilhouette(ctx, kf.weapon, midX - (kf.isHeadshot ? 5 : 0), y + h / 2, kf.isHeadshot);

      // Victim name (left-aligned right of weapon)
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(kf.victim, midX + 26, y + 17, 96);
      ctx.restore();
    });

    ctx.restore();
  }

  /**
   * Dramatic Anime/Manga Diagonal Funny-Face Cut-In Banner using the Codex CLI illustrations!
   */
  private drawImageCutIn(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    type: CutInType,
    text: string,
    progress: number
  ) {
    const slideIn = Math.min(1, progress * 7.5);
    const easeOut = 1 - Math.pow(1 - slideIn, 3);
    const fadeOut = progress > 0.78 ? Math.max(0, (1 - progress) / 0.22) : 1;
    const alpha = Math.min(1, slideIn * 1.4) * fadeOut;

    const isAlly =
      type === 'sova_smug' || type === 'sova_shock' || type === 'ally_rage' || type === 'ally_tk';
    const accent =
      type === 'sova_smug'
        ? '#38bdf8'
        : type === 'sova_shock' || type === 'ally_tk'
        ? '#facc15'
        : type === 'ally_rage'
        ? '#60a5fa'
        : '#ff4655';

    const stripH = 198;
    const stripW = WORLD_W + 120;
    const offsetX = (1 - easeOut) * (isAlly ? -480 : 480);
    const zoom = 1.0 + progress * 0.07;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(WORLD_W / 2 + offsetX, WORLD_H * 0.34);
    ctx.rotate(isAlly ? -0.055 : 0.055);

    // Thick manga drop shadow behind banner
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(-stripW / 2, -stripH / 2 + 10, stripW, stripH);

    // Clip to crisp horizontal anime cut-in strip & draw the Codex CLI funny-face artwork!
    ctx.save();
    ctx.beginPath();
    ctx.rect(-stripW / 2, -stripH / 2, stripW, stripH);
    ctx.clip();

    const drawW = (WORLD_W + 40) * zoom;
    const drawH = (img.height / img.width) * drawW;
    ctx.drawImage(img, -drawW / 2, -drawH / 2 + 6, drawW, drawH);

    // Dark gradient at bottom of strip so screaming comic text pops 100%
    const captionGrad = ctx.createLinearGradient(0, stripH / 2 - 74, 0, stripH / 2);
    captionGrad.addColorStop(0, 'rgba(15, 23, 42, 0)');
    captionGrad.addColorStop(1, 'rgba(15, 23, 42, 0.88)');
    ctx.fillStyle = captionGrad;
    ctx.fillRect(-stripW / 2, stripH / 2 - 74, stripW, 74);
    ctx.restore();

    // Bold black + glowing accent top & bottom manga cut-in borders
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-stripW / 2, -stripH / 2 - 7, stripW, 9);
    ctx.fillRect(-stripW / 2, stripH / 2 - 2, stripW, 9);
    ctx.fillStyle = accent;
    ctx.fillRect(-stripW / 2, -stripH / 2 - 2, stripW, 4);
    ctx.fillRect(-stripW / 2, stripH / 2 - 2, stripW, 4);

    // Giant comic screaming text across the bottom of the cut-in!
    ctx.font = '900 30px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#0f172a';
    ctx.strokeText(text, 0, stripH / 2 - 16, WORLD_W - 36);
    ctx.fillStyle = '#fef08a';
    ctx.fillText(text, 0, stripH / 2 - 16, WORLD_W - 36);

    ctx.restore();
  }

  private drawEdgeFlashes(ctx: CanvasRenderingContext2D, state: SimState) {
    ctx.save();
    for (const ef of state.edgeFlashes) {
      const alpha = Math.max(0, 1 - ef.life / ef.maxLife);
      const x = ef.side === 'left' ? 0 : WORLD_W;
      const grad = ctx.createRadialGradient(x, ef.y, 4, x, ef.y, ef.radius);
      grad.addColorStop(0, `rgba(255, 255, 255, ${alpha * 0.9})`);
      grad.addColorStop(0.45, ef.color);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.globalAlpha = alpha * 0.85;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, ef.y, ef.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawScorchMarks(ctx: CanvasRenderingContext2D, state: SimState) {
    ctx.save();
    for (const sm of state.scorchMarks) {
      const grad = ctx.createRadialGradient(sm.x, GROUND_Y, 4, sm.x, GROUND_Y, sm.radius);
      grad.addColorStop(0, `rgba(15, 23, 42, ${sm.alpha})`);
      grad.addColorStop(0.65, `rgba(30, 41, 59, ${sm.alpha * 0.55})`);
      grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(sm.x, GROUND_Y + 2, sm.radius, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawLandingShadows(ctx: CanvasRenderingContext2D, state: SimState) {
    ctx.save();
    for (const arrow of state.arrows) {
      if (!arrow.active || arrow.vy <= 0) continue;
      if (arrow.x < -20 || arrow.x > WORLD_W + 20) continue;
      const heightRatio = Math.max(0, Math.min(1, (GROUND_Y - arrow.y) / 1400));
      const rx = 18 + heightRatio * 54;
      const ry = 5 + heightRatio * 10;
      const color = arrow.index === 1 ? '#38bdf8' : '#facc15';
      const alpha = 0.25 + (1 - heightRatio) * 0.65;

      // Ground dark landing shadow
      ctx.fillStyle = `rgba(15, 23, 42, ${alpha * 0.45})`;
      ctx.beginPath();
      ctx.ellipse(arrow.x, GROUND_Y + 2, rx * 0.75, ry * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();

      // Shrinking glowing target ring so players feel the exact drop!
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(arrow.x, GROUND_Y + 1, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Vertical faint drop laser when close!
      if (heightRatio < 0.45) {
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 2;
        ctx.globalAlpha = (0.45 - heightRatio) * 1.1;
        ctx.beginPath();
        ctx.moveTo(arrow.x, Math.max(0, arrow.y));
        ctx.lineTo(arrow.x, GROUND_Y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.restore();
  }

  private drawBrimSpray(ctx: CanvasRenderingContext2D, state: SimState) {
    ctx.save();
    ctx.globalAlpha = state.brimSprayAlpha * 0.92;
    ctx.translate(SPIKE_X + 10, GROUND_Y - 125);
    ctx.rotate(-0.14);

    // Graffiti splatter backing
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.beginPath();
    ctx.roundRect(-64, -34, 128, 64, 16);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.font = '900 32px "Rajdhani", "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#0f172a';
    ctx.strokeText('EZ!! w', 0, 10);
    ctx.fillStyle = '#fde047';
    ctx.fillText('EZ!! w', 0, 10);
    ctx.restore();
  }

  private drawFlyingProps(ctx: CanvasRenderingContext2D, state: SimState) {
    // 1. Brimstone's flying Orange Beret!
    if (state.beretProp.active) {
      const b = state.beretProp;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rot);
      ctx.fillStyle = '#ea580c';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-28, 4);
      ctx.quadraticCurveTo(-20, -22, 16, -16);
      ctx.quadraticCurveTo(36, -10, 26, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Gold VALORANT chevron emblem on beret
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-10, -10, 10, 10);
      ctx.restore();
    }

    // 2. Offscreen Ally blasted flying across the screen on TK!
    if (state.flyingAlly.active) {
      const f = state.flyingAlly;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);

      // Comedic spinning ally silhouette (Sage teal & white cloak)
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.5;
      ctx.fillStyle = '#14b8a6';
      ctx.beginPath();
      ctx.roundRect(-18, -32, 36, 56, 10);
      ctx.fill();
      ctx.stroke();

      // Head + dark ponytail flying wild
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(-8, -50, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde2c4';
      ctx.beginPath();
      ctx.arc(4, -44, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Spinning white-eyed panic face
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(8, -46, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(9, -37, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Flailing limbs
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-16, -20);
      ctx.lineTo(-42, -36);
      ctx.moveTo(16, -20);
      ctx.lineTo(42, -32);
      ctx.moveTo(-10, 22);
      ctx.lineTo(-26, 48);
      ctx.moveTo(10, 22);
      ctx.lineTo(28, 46);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawShockwaves(ctx: CanvasRenderingContext2D, state: SimState) {
    ctx.save();
    for (const sw of state.shockwaves) {
      const alpha = Math.max(0, 1 - sw.life / sw.maxLife);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 2 + alpha * 6;
      ctx.shadowColor = sw.color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSparks(ctx: CanvasRenderingContext2D, state: SimState) {
    ctx.save();
    for (const sp of state.sparks) {
      const alpha = Math.max(0, 1 - sp.life / sp.maxLife);
      ctx.globalAlpha = alpha;
      ctx.save();
      ctx.translate(sp.x, sp.y);
      if (sp.rot) ctx.rotate(sp.rot);

      if (sp.kind === 'shell') {
        // Spinning golden brass bullet casing
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-4, -2, 8, 4);
        ctx.strokeRect(-4, -2, 8, 4);
      } else if (sp.kind === 'star') {
        // Golden comic victory star!
        ctx.fillStyle = sp.color;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const r = i % 2 === 0 ? sp.size : sp.size * 0.42;
          const a = (i / 8) * Math.PI * 2;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (sp.kind === 'sweat') {
        // Comical anime blue sweat drop!
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -sp.size);
        ctx.quadraticCurveTo(sp.size, sp.size * 0.4, 0, sp.size);
        ctx.quadraticCurveTo(-sp.size, sp.size * 0.4, 0, -sp.size);
        ctx.fill();
        ctx.stroke();
      } else {
        // Crisp glowing electric spark streak
        ctx.strokeStyle = sp.color;
        ctx.lineWidth = sp.size * 0.7;
        ctx.shadowColor = sp.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(-sp.vx * 0.025, -sp.vy * 0.025);
        ctx.lineTo(0, 0);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  private drawImpactFrame(ctx: CanvasRenderingContext2D, timer: number) {
    // High-contrast Sakuga Manga Black-and-White Lightning Impact Frame!
    const invert = Math.floor(timer * 40) % 2 === 0;
    ctx.save();
    ctx.fillStyle = invert ? 'rgba(255, 255, 255, 0.84)' : 'rgba(9, 13, 22, 0.84)';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Jagged anime lightning rays radiating from Spike/Brim center
    const cx = SPIKE_X + 20;
    const cy = GROUND_Y - 120;
    ctx.strokeStyle = invert ? '#090d16' : '#ffffff';
    ctx.lineWidth = 7;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + timer * 12;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 45, cy + Math.sin(a) * 45);
      ctx.lineTo(cx + Math.cos(a + 0.09) * 240, cy + Math.sin(a + 0.09) * 240);
      ctx.lineTo(cx + Math.cos(a - 0.04) * 560, cy + Math.sin(a - 0.04) * 560);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawPerfectSyncStamp(ctx: CanvasRenderingContext2D, timer: number) {
    const progress = Math.min(1, (2.6 - timer) * 6);
    const scale = 1.65 - 0.65 * Math.min(1, progress);
    const alpha = timer < 0.45 ? timer / 0.45 : 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(WORLD_W / 2, 188);
    ctx.rotate(-0.07);
    ctx.scale(scale, scale);

    // Radiant golden ribbon badge
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-218, -36, 436, 72, 14);
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 5;
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 20;
    ctx.stroke();

    ctx.font = '900 22px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('⚡ 神シンクロ!! ⚡', 0, -8);

    ctx.font = '900 27px "Rajdhani", "Noto Sans JP", sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText('PERFECT DOUBLE SHOCK!!', 0, 24);
    ctx.restore();
  }
}
