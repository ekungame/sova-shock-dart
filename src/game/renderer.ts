import { GameAssets } from './assets';
import {
  CHARGE_SPEEDS,
  GROUND_Y,
  SHOCK_BLAST_RADIUS,
  WORLD_H,
  WORLD_W,
} from './stages';
import { ArrowEntity, SimState, StageConfig } from './types';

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

    // Camera screen shake on shock explosion
    if (state.screenShake > 0.2) {
      const sx = (Math.random() - 0.5) * state.screenShake;
      const sy = (Math.random() - 0.5) * state.screenShake;
      ctx.translate(sx, sy);
    }

    // 1. Background image (Sunlit Ascent-style side view)
    if (assets.bgSite) {
      ctx.drawImage(assets.bgSite, 0, 0, WORLD_W, WORLD_H);
    } else {
      const skyGrad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      skyGrad.addColorStop(0, '#1d3557');
      skyGrad.addColorStop(1, '#457b9d');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    // Stage atmosphere tint
    ctx.fillStyle = stage.skyTint;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Subtle tactical ground band + zone markers
    this.drawGroundAndZones(ctx, stage);

    // Wind streaks (Stage 3)
    if (stage.windAccelX !== 0) {
      this.drawWindStreaks(ctx, stage.windAccelX);
    }

    // 2. Collidable Tactical Obstacles (walls / boxes / ceiling)
    this.drawObstacles(ctx, stage);

    // 3. Last attempt ghost trails (helps player dial in exact lineups!)
    if (state.showLastGhost && state.lastGhostTrails.length > 0) {
      this.drawGhostTrails(ctx, state.lastGhostTrails);
    }

    // 4. Aiming guides during setup phase
    if (state.phase === 'setup') {
      this.drawAimPreview(ctx, state);
    }

    // 5. Spike on ground + pulse ring + defuse beam
    this.drawSpike(ctx, state, stage, assets);

    // 6. Characters (Ally, Sova, Enemy)
    this.drawAlly(ctx, state, assets);
    this.drawSova(ctx, state, assets);
    this.drawEnemy(ctx, state, assets);

    // 7. Shock Darts & Explosions
    for (const arrow of state.arrows) {
      this.drawArrow(ctx, arrow, state.elapsed);
    }

    // 8. Floating Combat Callouts
    this.drawFloatingTexts(ctx, state);

    // 9. Top-Right VALORANT-style Kill Feed & Round Banner inside canvas
    this.drawInCanvasHud(ctx, state, stage);

    ctx.restore();
  }

  private drawGroundAndZones(ctx: CanvasRenderingContext2D, stage: StageConfig) {
    // Ground line highlight
    ctx.fillStyle = 'rgba(15, 25, 35, 0.48)';
    ctx.fillRect(0, GROUND_Y, WORLD_W, WORLD_H - GROUND_Y);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(WORLD_W, GROUND_Y);
    ctx.stroke();

    // Safe Retreat Zone (Left / Main)
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.fillRect(85, GROUND_Y - 6, 260, 12);
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '700 13px "Rajdhani", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SAFE MAIN (退避・味方エリア)', 215, GROUND_Y + 26);

    // Spike Plant Zone (Center)
    ctx.fillStyle = 'rgba(255, 70, 85, 0.22)';
    ctx.fillRect(stage.spikeX - 75, GROUND_Y - 6, 150, 12);
    ctx.fillStyle = '#ff6b78';
    ctx.fillText('SPIKE SITE (解除エリア)', stage.spikeX, GROUND_Y + 26);

    // Defender Spawn (Right / CT)
    ctx.fillStyle = 'rgba(255, 70, 85, 0.14)';
    ctx.fillRect(1040, GROUND_Y - 6, 190, 12);
    ctx.fillStyle = '#fca5a5';
    ctx.fillText('CT SPAWN (敵接近)', 1135, GROUND_Y + 26);
  }

  private drawWindStreaks(ctx: CanvasRenderingContext2D, windAccelX: number) {
    const dir = Math.sign(windAccelX);
    ctx.save();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.34)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const y = 70 + i * 52;
      const baseX = ((i * 210 + this.windOffset * dir) % (WORLD_W + 200) + (WORLD_W + 200)) % (WORLD_W + 200) - 100;
      ctx.beginPath();
      ctx.moveTo(baseX, y);
      ctx.lineTo(baseX + dir * 75, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawObstacles(ctx: CanvasRenderingContext2D, stage: StageConfig) {
    for (const obs of stage.obstacles) {
      ctx.save();
      ctx.fillStyle = obs.color;
      ctx.globalAlpha = 0.84;
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

      // Subtle diagonal tactical hatch
      ctx.strokeStyle = obs.borderColor;
      ctx.globalAlpha = 0.92;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

      // Label
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 12px "Rajdhani", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(obs.label, obs.x + obs.w / 2, obs.y + obs.h / 2 + 4);
      ctx.restore();
    }
  }

  private drawGhostTrails(ctx: CanvasRenderingContext2D, trails: Array<Array<{ x: number; y: number }>>) {
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    trails.forEach((trail, idx) => {
      ctx.strokeStyle = idx === 0 ? 'rgba(56, 189, 248, 0.36)' : 'rgba(250, 204, 21, 0.36)';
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
      const len = 75 + (speed / 1240) * 145;
      const ex = ox + Math.cos(rad) * len;
      const ey = oy - Math.sin(rad) * len;

      ctx.save();
      ctx.strokeStyle = item.color;
      ctx.globalAlpha = item.isSelected ? 0.96 : 0.42;
      ctx.lineWidth = item.isSelected ? 4 : 2;
      ctx.setLineDash(item.isSelected ? [10, 6] : [4, 6]);
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      // Arrowhead tip
      ctx.setLineDash([]);
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.arc(ex, ey, item.isSelected ? 6 : 4, 0, Math.PI * 2);
      ctx.fill();

      // Shot tag pill
      if (item.isSelected) {
        ctx.fillStyle = 'rgba(15, 25, 35, 0.88)';
        const label = `${item.tag} ${item.cfg.angleDeg}° / CHG:${item.cfg.charge} / B:${item.cfg.bounces}`;
        ctx.font = '700 13px "Rajdhani", sans-serif';
        const tw = ctx.measureText(label).width + 18;
        const lx = Math.max(12, Math.min(WORLD_W - tw - 12, ex - tw / 2));
        const ly = Math.max(54, ey - 32);
        ctx.fillRect(lx, ly, tw, 24);
        ctx.strokeStyle = item.color;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(lx, ly, tw, 24);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText(label, lx + tw / 2, ly + 16);
      }
      ctx.restore();
    }
  }

  private drawSpike(ctx: CanvasRenderingContext2D, state: SimState, stage: StageConfig, assets: GameAssets) {
    const sx = stage.spikeX;
    const sy = GROUND_Y;

    // Animated planted pulse ring
    const pulse = (performance.now() * 0.0022) % 1;
    ctx.save();
    ctx.strokeStyle = state.spikeDefused
      ? 'rgba(56, 189, 248, 0.4)'
      : `rgba(255, 70, 85, ${(1 - pulse) * 0.65})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(sx, sy - 4, 18 + pulse * 72, 7 + pulse * 18, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Draw generated Spike sprite
    if (assets.spike) {
      const drawH = 56;
      const drawW = (assets.spike.width / assets.spike.height) * drawH;
      ctx.drawImage(assets.spike, sx - drawW / 2, sy - drawH + 2, drawW, drawH);
    } else {
      ctx.fillStyle = '#111827';
      ctx.fillRect(sx - 12, sy - 44, 24, 44);
    }

    // Defusing laser beam + progress bar!
    if (state.enemyState === 'defusing' && state.enemyAlive) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(state.enemyX - 18, GROUND_Y - 46);
      ctx.lineTo(sx, sy - 28);
      ctx.stroke();

      // Defuse progress bar
      const bw = 130;
      const bh = 12;
      const bx = sx - bw / 2;
      const by = sy - 148;
      ctx.fillStyle = 'rgba(15, 25, 35, 0.9)';
      ctx.fillRect(bx - 4, by - 20, bw + 8, bh + 26);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx - 4, by - 20, bw + 8, bh + 26);

      ctx.fillStyle = '#e0f2fe';
      ctx.font = '700 12px "Rajdhani", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`DEFUSING ${Math.round(state.defuseProgress * 100)}%`, sx, by - 6);

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = state.defuseProgress > 0.5 ? '#ff4655' : '#38bdf8';
      ctx.fillRect(bx, by, bw * state.defuseProgress, bh);
    }

    // Spike Detonation glow on victory!
    if (state.spikeExploded) {
      const grad = ctx.createRadialGradient(sx, sy - 20, 10, sx, sy - 20, 190);
      grad.addColorStop(0, 'rgba(56, 189, 248, 0.85)');
      grad.addColorStop(0.5, 'rgba(30, 64, 175, 0.35)');
      grad.addColorStop(1, 'rgba(15, 25, 35, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy - 20, 190, 0, Math.PI * 2);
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
    label: string,
    hp: number,
    maxHp: number,
    accentColor: string
  ) {
    ctx.save();
    ctx.translate(x, y);

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 0, alive ? 34 : 52, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    if (!alive) {
      ctx.translate(0, -14);
      ctx.rotate(flipX ? Math.PI / 2 : -Math.PI / 2);
      ctx.globalAlpha = 0.65;
    }
    if (flipX) ctx.scale(-1, 1);

    if (sprite) {
      const w = (sprite.width / sprite.height) * targetH;
      ctx.drawImage(sprite, -w / 2, -targetH + 4, w, targetH);
    } else {
      ctx.fillStyle = accentColor;
      ctx.fillRect(-20, -targetH, 40, targetH);
    }
    ctx.restore();

    // Nameplate & HP bar
    const barW = 72;
    const barY = alive ? -targetH - 22 : -46;
    ctx.fillStyle = 'rgba(15, 25, 35, 0.86)';
    ctx.fillRect(-barW / 2 - 4, barY - 14, barW + 8, 25);
    ctx.fillStyle = alive ? accentColor : '#94a3b8';
    ctx.font = '700 11px "Rajdhani", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(alive ? `${label} (${hp})` : `${label} [DEAD]`, 0, barY - 3);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-barW / 2, barY + 2, barW, 5);
    ctx.fillStyle = accentColor;
    ctx.fillRect(-barW / 2, barY + 2, barW * Math.max(0, hp / maxHp), 5);

    ctx.restore();
  }

  private drawSova(ctx: CanvasRenderingContext2D, state: SimState, assets: GameAssets) {
    this.drawSpriteCharacter(
      ctx,
      assets.sova,
      state.sovaX,
      state.sovaY,
      118,
      state.sovaFacing === -1,
      state.sovaAlive,
      'SOVA (YOU)',
      state.sovaHp,
      85,
      '#38bdf8'
    );
  }

  private drawAlly(ctx: CanvasRenderingContext2D, state: SimState, assets: GameAssets) {
    this.drawSpriteCharacter(
      ctx,
      assets.ally,
      state.allyX,
      state.allyY,
      114,
      false,
      state.allyAlive,
      'ALLY (SAGE)',
      state.allyHp,
      85,
      '#34d399'
    );
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, state: SimState, assets: GameAssets) {
    if (state.enemyState === 'waiting') return;
    const height = state.enemyState === 'defusing' ? 98 : 114;
    this.drawSpriteCharacter(
      ctx,
      assets.enemy,
      state.enemyX,
      state.enemyY,
      height,
      false,
      state.enemyAlive,
      'ENEMY',
      state.enemyHp,
      state.enemyMaxHp,
      '#ff4655'
    );
  }

  private drawArrow(ctx: CanvasRenderingContext2D, arrow: ArrowEntity, elapsed: number) {
    if (!arrow.launched) return;

    const color = arrow.index === 1 ? '#38bdf8' : '#facc15';

    // Flight Trail
    if (arrow.trail.length > 1) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 3.5;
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

    // Active flying arrow
    if (arrow.active) {
      if (arrow.y < 14) {
        // Offscreen high-altitude tracker badge at top of canvas!
        const altitudeM = Math.round((14 - arrow.y) / 14);
        const clampedX = Math.max(54, Math.min(WORLD_W - 54, arrow.x));
        ctx.save();
        ctx.fillStyle = 'rgba(15, 25, 35, 0.9)';
        ctx.fillRect(clampedX - 42, 10, 84, 24);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.strokeRect(clampedX - 42, 10, 84, 24);
        ctx.fillStyle = color;
        ctx.font = '700 12px "Rajdhani", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`↑ #${arrow.index} ${altitudeM}m`, clampedX, 26);
        ctx.restore();
      } else {
        const angle = Math.atan2(arrow.vy, arrow.vx);
        ctx.save();
        ctx.translate(arrow.x, arrow.y);
        ctx.rotate(angle);
        ctx.strokeStyle = '#ffffff';
        ctx.shadowColor = color;
        ctx.shadowBlur = 14;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(14, 0);
        ctx.stroke();

        // Glowing arrowhead
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.lineTo(6, -6);
        ctx.lineTo(6, 6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Electric Shock Dome Explosion!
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
        grad.addColorStop(0, `rgba(224, 242, 254, ${alpha * 0.95})`);
        grad.addColorStop(0.55, `rgba(56, 189, 248, ${alpha * 0.62})`);
        grad.addColorStop(1, `rgba(14, 165, 233, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(arrow.explodeX, arrow.explodeY, r, 0, Math.PI * 2);
        ctx.fill();

        // Outer electric shock ring
        ctx.strokeStyle = `rgba(125, 211, 252, ${alpha})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(arrow.explodeX, arrow.explodeY, r, 0, Math.PI * 2);
        ctx.stroke();

        // Crackling lightning bolts
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + age * 8;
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
    ctx.font = '800 18px "Rajdhani", sans-serif';
    ctx.textAlign = 'center';
    for (const ft of state.floatingTexts) {
      const alpha = Math.max(0, 1 - ft.life / ft.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#0f1923';
      ctx.fillText(ft.text, ft.x + 2, ft.y + 2);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  private drawInCanvasHud(ctx: CanvasRenderingContext2D, state: SimState, stage: StageConfig) {
    // Top-center match timer / wind indicator
    ctx.save();
    ctx.fillStyle = 'rgba(15, 25, 35, 0.82)';
    ctx.fillRect(WORLD_W / 2 - 120, 12, 240, 34);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(WORLD_W / 2 - 120, 12, 240, 34);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 15px "Rajdhani", sans-serif';
    ctx.textAlign = 'center';
    const timeLabel =
      state.phase === 'setup'
        ? `STAGE: ${stage.name}`
        : `ELAPSED: ${state.elapsed.toFixed(1)}s`;
    ctx.fillText(timeLabel, WORLD_W / 2, 34);

    if (stage.windAccelX !== 0) {
      ctx.fillStyle = 'rgba(14, 116, 144, 0.9)';
      ctx.fillRect(WORLD_W / 2 - 86, 52, 172, 22);
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '700 12px "Rajdhani", sans-serif';
      ctx.fillText(`← STRONG WIND (${stage.windAccelX})`, WORLD_W / 2, 67);
    }

    // Top-right VALORANT Kill Feed
    state.killFeed.slice(0, 3).forEach((kf, idx) => {
      const y = 16 + idx * 34;
      const w = 236;
      const x = WORLD_W - w - 16;
      ctx.fillStyle = kf.isTeamKill || kf.isSelf
        ? 'rgba(180, 83, 9, 0.92)'
        : 'rgba(15, 25, 35, 0.92)';
      ctx.fillRect(x, y, w, 28);
      ctx.strokeStyle = kf.isTeamKill || kf.isSelf ? '#facc15' : '#ff4655';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, 28);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 13px "Rajdhani", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${kf.killer}  ⚡  ${kf.victim}`, x + w / 2, y + 18);
    });

    ctx.restore();
  }
}
