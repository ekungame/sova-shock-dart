import {
  CHARGE_SPEEDS,
  GRAVITY,
  GROUND_Y,
  SHOCK_BLAST_RADIUS,
  SHOCK_MAX_DAMAGE,
  STAGES,
  WORLD_W,
} from './stages';
import {
  ArrowEntity,
  KillFeedEntry,
  OutcomeId,
  RectObstacle,
  ShotConfig,
  SimState,
  StageConfig,
} from './types';

const SAVE_KEY = 'sova_shock_dart_save_v1';

interface SavedProgress {
  discoveredOutcomes: OutcomeId[];
  wins: number;
  attempts: number;
}

export class ShockDartSimulation {
  public state: SimState;
  private nextKillId = 1;
  private resultDelayTimer = 0;

  constructor() {
    const saved = this.loadSave();
    this.state = this.createInitialState(0, saved);
  }

  private loadSave(): SavedProgress {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const p = JSON.parse(raw) as Partial<SavedProgress>;
        return {
          discoveredOutcomes: Array.isArray(p.discoveredOutcomes) ? p.discoveredOutcomes : [],
          wins: p.wins || 0,
          attempts: p.attempts || 0,
        };
      }
    } catch {
      // ignore
    }
    return { discoveredOutcomes: [], wins: 0, attempts: 0 };
  }

  private persistSave() {
    try {
      const data: SavedProgress = {
        discoveredOutcomes: this.state.discoveredOutcomes,
        wins: this.state.wins,
        attempts: this.state.attempts,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // ignore
    }
  }

  public get stage(): StageConfig {
    return STAGES[this.state.stageIndex];
  }

  private createEmptyArrow(index: 1 | 2): ArrowEntity {
    return {
      index,
      active: false,
      launched: false,
      exploded: false,
      launchTime: 0,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      bouncesLeft: 0,
      bouncesUsed: 0,
      trail: [],
      explodeX: 0,
      explodeY: 0,
      explodeTime: 0,
      explodeRadius: SHOCK_BLAST_RADIUS,
      hitTarget: 'none',
      damageDealtEnemy: 0,
      damageDealtAlly: 0,
      damageDealtSelf: 0,
    };
  }

  private createInitialState(stageIndex: number, saved: SavedProgress): SimState {
    const st = STAGES[stageIndex];
    return {
      phase: 'setup',
      stageIndex,
      selectedShot: 1,
      shot1: { angleDeg: 82, charge: 2, bounces: 0 },
      shot2: { angleDeg: 95, charge: 1, bounces: 0 },
      shot2Delay: 1.0,
      showLastGhost: true,

      elapsed: 0,
      sovaX: st.spikeX - 24,
      sovaY: GROUND_Y,
      sovaHp: 85,
      sovaAlive: true,
      sovaFacing: 1,

      allyX: st.allyX,
      allyY: GROUND_Y,
      allyHp: 85,
      allyAlive: true,

      enemyX: st.enemySpawnX,
      enemyY: GROUND_Y,
      enemyHp: 150,
      enemyMaxHp: 150,
      enemyAlive: true,
      enemyState: 'waiting',
      defuseProgress: 0,
      spikeDefused: false,
      spikeExploded: false,

      arrows: [this.createEmptyArrow(1), this.createEmptyArrow(2)],
      lastGhostTrails: [],
      killFeed: [],
      floatingTexts: [],
      screenShake: 0,

      outcome: null,
      discoveredOutcomes: saved.discoveredOutcomes,
      wins: saved.wins,
      attempts: saved.attempts,
    };
  }

  public selectStage(index: number) {
    const clamped = Math.max(0, Math.min(STAGES.length - 1, index));
    const saved: SavedProgress = {
      discoveredOutcomes: this.state.discoveredOutcomes,
      wins: this.state.wins,
      attempts: this.state.attempts,
    };
    const showGhost = this.state.showLastGhost;
    this.state = this.createInitialState(clamped, saved);
    this.state.showLastGhost = showGhost;
    // Stage-helpful default angles (not automatic wins, encourages experimentation!)
    if (clamped === 1) {
      this.state.shot1 = { angleDeg: 74, charge: 3, bounces: 1 };
      this.state.shot2 = { angleDeg: 86, charge: 2, bounces: 1 };
    } else if (clamped === 2) {
      this.state.shot1 = { angleDeg: 86, charge: 3, bounces: 0 };
      this.state.shot2 = { angleDeg: 84, charge: 2, bounces: 0 };
    }
  }

  public resetToSetup() {
    const s = this.state;
    const st = this.stage;
    // Save ghost trails from previous run
    const trails: Array<Array<{ x: number; y: number }>> = [];
    for (const a of s.arrows) {
      if (a.trail.length > 2) trails.push([...a.trail]);
    }
    if (trails.length > 0) {
      s.lastGhostTrails = trails;
    }

    s.phase = 'setup';
    s.elapsed = 0;
    s.sovaX = st.spikeX - 24;
    s.sovaY = GROUND_Y;
    s.sovaHp = 85;
    s.sovaAlive = true;
    s.sovaFacing = 1;

    s.allyX = st.allyX;
    s.allyY = GROUND_Y;
    s.allyHp = 85;
    s.allyAlive = true;

    s.enemyX = st.enemySpawnX;
    s.enemyY = GROUND_Y;
    s.enemyHp = 150;
    s.enemyAlive = true;
    s.enemyState = 'waiting';
    s.defuseProgress = 0;
    s.spikeDefused = false;
    s.spikeExploded = false;

    s.arrows = [this.createEmptyArrow(1), this.createEmptyArrow(2)];
    s.killFeed = [];
    s.floatingTexts = [];
    s.screenShake = 0;
    s.outcome = null;
    this.resultDelayTimer = 0;
  }

  public fireLineup() {
    if (this.state.phase !== 'setup') return;
    const s = this.state;
    s.phase = 'playing';
    s.elapsed = 0;
    s.attempts += 1;
    this.resultDelayTimer = 0;

    // Launch arrow 1 immediately at t = 0
    this.launchArrow(s.arrows[0], s.shot1, 0);
    // Arrow 2 scheduled at shot2Delay
    s.arrows[1].launchTime = s.shot2Delay;
    this.persistSave();
  }

  private launchArrow(arrow: ArrowEntity, cfg: ShotConfig, launchTime: number) {
    const s = this.state;
    const rad = (cfg.angleDeg * Math.PI) / 180;
    const speed = CHARGE_SPEEDS[cfg.charge];
    arrow.launched = true;
    arrow.active = true;
    arrow.exploded = false;
    arrow.launchTime = launchTime;
    arrow.x = s.sovaX + 10;
    arrow.y = GROUND_Y - 68;
    arrow.vx = Math.cos(rad) * speed;
    arrow.vy = -Math.sin(rad) * speed;
    arrow.bouncesLeft = cfg.bounces;
    arrow.bouncesUsed = 0;
    arrow.trail = [{ x: arrow.x, y: arrow.y }];

    this.addFloatingText(
      arrow.x,
      arrow.y - 24,
      arrow.index === 1 ? 'SHOCK DART #1!' : 'SHOCK DART #2!',
      '#38bdf8'
    );
  }

  private addFloatingText(x: number, y: number, text: string, color: string) {
    this.state.floatingTexts.push({ x, y, text, color, life: 0, maxLife: 1.5 });
  }

  private pushKillFeed(killer: string, victim: string, isTeamKill: boolean, isSelf: boolean) {
    const entry: KillFeedEntry = {
      id: this.nextKillId++,
      killer,
      victim,
      isTeamKill,
      isSelf,
      time: this.state.elapsed,
    };
    this.state.killFeed.unshift(entry);
  }

  public update(dt: number) {
    const clampedDt = Math.min(dt, 0.05);
    const s = this.state;

    // Decay screen shake & floating texts
    if (s.screenShake > 0) {
      s.screenShake = Math.max(0, s.screenShake - clampedDt * 28);
    }
    for (let i = s.floatingTexts.length - 1; i >= 0; i--) {
      const ft = s.floatingTexts[i];
      ft.life += clampedDt;
      ft.y -= 28 * clampedDt;
      if (ft.life >= ft.maxLife) s.floatingTexts.splice(i, 1);
    }

    if (s.phase !== 'playing') return;

    s.elapsed += clampedDt;
    const st = this.stage;

    // 1. Launch Arrow #2 at scheduled delay (if Sova is still alive!)
    if (!s.arrows[1].launched && s.elapsed >= s.shot2Delay && s.sovaAlive) {
      this.launchArrow(s.arrows[1], s.shot2, s.elapsed);
    }

    // 2. Sova retreats to safe main area right after shooting Arrow #2
    const retreatStart = s.shot2Delay + 0.16;
    if (s.sovaAlive && s.elapsed >= retreatStart) {
      if (s.sovaX > st.retreatX) {
        s.sovaFacing = -1;
        s.sovaX = Math.max(st.retreatX, s.sovaX - 315 * clampedDt);
      } else {
        s.sovaFacing = 1; // Turn back to watch the lineup!
      }
    }

    // 3. Enemy runs in from defender spawn and starts defusing spike!
    if (s.enemyAlive) {
      const defuseSpotX = st.spikeX + 46;
      if (s.enemyState === 'waiting' && s.elapsed >= st.enemyArriveDelay) {
        s.enemyState = 'running';
        this.addFloatingText(st.enemySpawnX - 60, GROUND_Y - 110, '敵が解除に向かっている！', '#ff4655');
      }
      if (s.enemyState === 'running') {
        s.enemyX -= 320 * clampedDt;
        if (s.enemyX <= defuseSpotX) {
          s.enemyX = defuseSpotX;
          s.enemyState = 'defusing';
          this.addFloatingText(s.enemyX, GROUND_Y - 115, 'DEFUSING SPIKE...', '#ff4655');
        }
      } else if (s.enemyState === 'defusing') {
        s.defuseProgress = Math.min(1, s.defuseProgress + clampedDt / st.defuseDuration);
        if (s.defuseProgress >= 1) {
          s.spikeDefused = true;
          s.enemyState = 'celebrating';
          this.addFloatingText(st.spikeX, GROUND_Y - 120, 'SPIKE DEFUSED!', '#ff4655');
        }
      }
    }

    // 4. Step arrow physics with substeps for crisp bounce reflection
    const subSteps = 6;
    const subDt = clampedDt / subSteps;
    for (const arrow of s.arrows) {
      if (!arrow.active) continue;
      for (let step = 0; step < subSteps; step++) {
        if (!arrow.active) break;
        this.stepArrow(arrow, subDt, st);
      }
    }

    // 5. Determine when round concludes
    const bothFinished =
      s.arrows[0].launched &&
      !s.arrows[0].active &&
      (!s.arrows[1].launched ? !s.sovaAlive : !s.arrows[1].active);

    const enemyKilled = !s.enemyAlive;
    const roundOver =
      enemyKilled ||
      s.spikeDefused ||
      (!s.sovaAlive && bothFinished) ||
      (bothFinished && s.elapsed > 8.6);

    if (roundOver) {
      this.resultDelayTimer += clampedDt;
      // Wait ~1.1s after round end so explosions / death animations play out nicely
      const waitGoal = enemyKilled && !bothFinished ? 1.5 : 1.05;
      if (this.resultDelayTimer >= waitGoal) {
        this.finalizeOutcome();
      }
    }
  }

  private stepArrow(arrow: ArrowEntity, dt: number, st: StageConfig) {
    const prevX = arrow.x;
    const prevY = arrow.y;

    arrow.vx += st.windAccelX * dt;
    arrow.vy += GRAVITY * dt;
    arrow.x += arrow.vx * dt;
    arrow.y += arrow.vy * dt;

    // Record trail point every ~10px
    const last = arrow.trail[arrow.trail.length - 1];
    if (!last || Math.hypot(arrow.x - last.x, arrow.y - last.y) > 9) {
      arrow.trail.push({ x: arrow.x, y: arrow.y });
      if (arrow.trail.length > 260) arrow.trail.shift();
    }

    // Out-of-bounds horizontal / ultra-high check
    if (arrow.x < -120 || arrow.x > WORLD_W + 120 || arrow.y < -1400) {
      arrow.active = false;
      arrow.exploded = true;
      arrow.explodeX = Math.max(0, Math.min(WORLD_W, arrow.x));
      arrow.explodeY = Math.max(0, Math.min(GROUND_Y, arrow.y));
      arrow.explodeTime = this.state.elapsed;
      arrow.hitTarget = 'out_of_bounds';
      return;
    }

    // Ground collision
    if (arrow.y >= GROUND_Y) {
      arrow.y = GROUND_Y - 1;
      if (arrow.bouncesLeft > 0) {
        arrow.bouncesLeft -= 1;
        arrow.bouncesUsed += 1;
        arrow.vy = -Math.abs(arrow.vy) * 0.84;
        arrow.vx *= 0.88;
        this.addFloatingText(arrow.x, GROUND_Y - 20, 'BOUNCE!', '#67e8f9');
      } else {
        this.explodeArrow(arrow);
      }
      return;
    }

    // Obstacle collisions
    for (const obs of st.obstacles) {
      if (this.pointInRect(arrow.x, arrow.y, obs)) {
        if (arrow.bouncesLeft > 0) {
          this.bounceOffRect(arrow, prevX, prevY, obs);
          arrow.bouncesLeft -= 1;
          arrow.bouncesUsed += 1;
          this.addFloatingText(arrow.x, arrow.y - 16, 'BOUNCE!', '#67e8f9');
        } else {
          this.explodeArrow(arrow);
        }
        return;
      }
    }
  }

  private pointInRect(x: number, y: number, r: RectObstacle): boolean {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  private bounceOffRect(arrow: ArrowEntity, prevX: number, prevY: number, r: RectObstacle) {
    // Determine which side was crossed
    const fromLeft = prevX <= r.x;
    const fromRight = prevX >= r.x + r.w;
    const fromTop = prevY <= r.y;
    const fromBottom = prevY >= r.y + r.h;

    if (fromLeft || fromRight) {
      arrow.vx = -arrow.vx * 0.86;
      arrow.vy *= 0.92;
      arrow.x = fromLeft ? r.x - 2 : r.x + r.w + 2;
    } else if (fromTop || fromBottom) {
      arrow.vy = -arrow.vy * 0.84;
      arrow.vx *= 0.9;
      arrow.y = fromTop ? r.y - 2 : r.y + r.h + 2;
    } else {
      // Fallback nearest edge
      arrow.vy = -arrow.vy * 0.85;
      arrow.y = r.y + r.h + 2;
    }
  }

  private calcBlastDamage(ax: number, ay: number, tx: number, ty: number): number {
    const dist = Math.hypot(ax - tx, (ay - ty) * 0.65);
    if (dist > SHOCK_BLAST_RADIUS) return 0;
    // Inner sweet spot (like VALORANT shock dart inner core) deals full 90 dmg so 2 clean hits = 180 >= 150 HP!
    if (dist <= 48) return SHOCK_MAX_DAMAGE;
    const t = (dist - 48) / (SHOCK_BLAST_RADIUS - 48);
    return Math.round(SHOCK_MAX_DAMAGE * (1 - t * 0.62));
  }

  private explodeArrow(arrow: ArrowEntity) {
    const s = this.state;
    const st = this.stage;

    arrow.active = false;
    arrow.exploded = true;
    arrow.explodeX = arrow.x;
    arrow.explodeY = arrow.y;
    arrow.explodeTime = s.elapsed;
    s.screenShake = Math.max(s.screenShake, 12);

    // 1. Check Enemy damage (only when enemy is on the map)
    if (s.enemyAlive && s.enemyState !== 'waiting') {
      const dmg = this.calcBlastDamage(arrow.x, arrow.y, s.enemyX, GROUND_Y - 46);
      if (dmg > 0) {
        arrow.damageDealtEnemy = dmg;
        s.enemyHp = Math.max(0, s.enemyHp - dmg);
        arrow.hitTarget = 'enemy';
        this.addFloatingText(s.enemyX, GROUND_Y - 125, `-${dmg} DMG!`, '#ff4655');
        if (s.enemyHp <= 0) {
          s.enemyAlive = false;
          s.enemyState = 'dead';
          s.spikeExploded = true;
          this.pushKillFeed('Sova (You)', 'Enemy', false, false);
          this.addFloatingText(s.enemyX, GROUND_Y - 155, 'ELIMINATED!', '#38bdf8');
        }
      }
    }

    // 2. Check Ally friendly fire!
    if (s.allyAlive) {
      const dmg = this.calcBlastDamage(arrow.x, arrow.y, s.allyX, GROUND_Y - 52);
      if (dmg > 0) {
        arrow.damageDealtAlly = dmg;
        s.allyHp = Math.max(0, s.allyHp - dmg);
        if (arrow.hitTarget === 'none') arrow.hitTarget = 'ally';
        this.addFloatingText(s.allyX, GROUND_Y - 125, `味方に -${dmg}!!`, '#facc15');
        if (s.allyHp <= 0) {
          s.allyAlive = false;
          this.pushKillFeed('Sova (You)', 'Ally (Sage)', true, false);
          this.addFloatingText(s.allyX, GROUND_Y - 155, 'TEAM KILL!!', '#facc15');
        }
      }
    }

    // 3. Check Sova self-shock!
    if (s.sovaAlive) {
      const dmg = this.calcBlastDamage(arrow.x, arrow.y, s.sovaX, GROUND_Y - 52);
      if (dmg > 0) {
        arrow.damageDealtSelf = dmg;
        s.sovaHp = Math.max(0, s.sovaHp - dmg);
        if (arrow.hitTarget === 'none') arrow.hitTarget = 'self';
        this.addFloatingText(s.sovaX, GROUND_Y - 125, `自爆 -${dmg}!!`, '#fb923c');
        if (s.sovaHp <= 0) {
          s.sovaAlive = false;
          this.pushKillFeed('Sova (You)', 'Sova (You)', false, true);
          this.addFloatingText(s.sovaX, GROUND_Y - 155, 'SELF SHOCK!', '#fb923c');
        }
      }
    }

    // 4. Did it land near the spike while nobody was there?
    if (arrow.hitTarget === 'none') {
      const distSpike = Math.hypot(arrow.x - st.spikeX, arrow.y - GROUND_Y);
      if (distSpike <= SHOCK_BLAST_RADIUS + 20) {
        arrow.hitTarget = 'spike_empty';
      }
    }
  }

  private finalizeOutcome() {
    const s = this.state;
    if (s.phase === 'result') return;
    s.phase = 'result';

    const totalEnemyDmg = s.arrows[0].damageDealtEnemy + s.arrows[1].damageDealtEnemy;
    const totalAllyDmg = s.arrows[0].damageDealtAlly + s.arrows[1].damageDealtAlly;
    const totalSelfDmg = s.arrows[0].damageDealtSelf + s.arrows[1].damageDealtSelf;
    const landedOnSpikeEmpty = s.arrows.some((a) => a.hitTarget === 'spike_empty');

    let outcome: OutcomeId;

    if (!s.enemyAlive && s.allyAlive && s.sovaAlive) {
      outcome = 'double_shock_kill';
      s.wins += 1;
    } else if ((!s.enemyAlive || totalEnemyDmg > 0) && (!s.allyAlive || !s.sovaAlive)) {
      outcome = 'chaos_both_dead';
    } else if (!s.allyAlive || totalAllyDmg >= 40) {
      outcome = 'ally_teamkill';
    } else if (!s.sovaAlive || totalSelfDmg >= 40) {
      outcome = 'self_shock';
    } else if (totalEnemyDmg > 0) {
      outcome = 'single_hit_defused';
    } else if (landedOnSpikeEmpty) {
      // Check whether it exploded before enemy arrived or after defuse
      const spikeArrow = s.arrows.find((a) => a.hitTarget === 'spike_empty')!;
      if (spikeArrow.explodeTime < this.stage.enemyArriveDelay + 1.45) {
        outcome = 'too_early_empty';
      } else {
        outcome = 'too_late_defused';
      }
    } else {
      outcome = 'whiff_missed';
    }

    s.outcome = outcome;
    if (!s.discoveredOutcomes.includes(outcome)) {
      s.discoveredOutcomes.push(outcome);
    }
    this.persistSave();
  }
}
