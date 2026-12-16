import {
  CHARGE_TIER_SPEEDS,
  GRAVITY,
  GROUND_Y,
  PLANT_QUOTES,
  SHOCK_BLAST_RADIUS,
  SHOCK_MAX_DAMAGE,
  STAGES,
  WORLD_W,
} from './stages';
import {
  ArrowEntity,
  BounceCount,
  ChargeTier,
  KillFeedEntry,
  OutcomeId,
  RagdollState,
  RectObstacle,
  SimState,
  StageConfig,
} from './types';

const SAVE_KEY = 'sova_shock_dart_save_v4';

interface SavedProgress {
  discoveredOutcomes: OutcomeId[];
  wins: number;
  attempts: number;
}

function createRagdoll(): RagdollState {
  return { active: false, vx: 0, vy: 0, rot: 0, vrot: 0, offsetY: 0 };
}

export function meterToBounce(val: number): BounceCount {
  if (val < 1 / 3) return 0;
  if (val < 2 / 3) return 1;
  return 2;
}

export function meterToChargeTier(val: number): ChargeTier {
  if (val < 1 / 3) return 1;
  if (val < 2 / 3) return 2;
  return 3;
}

export class ShockDartSimulation {
  public state: SimState;
  private nextKillId = 1;
  private resultDelayTimer = 0;
  private dustTimer = 0;

  constructor() {
    const saved = this.loadSave();
    this.state = this.createInitialState(0, saved);
  }

  private loadSave(): SavedProgress {
    try {
      const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem('sova_shock_dart_save_v3');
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
      angleDeg: 90,
      chargeTier: 1,
      bouncesInitial: 0,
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
      damageDealtBrim: 0,
      damageDealtAlly: 0,
      damageDealtSelf: 0,
    };
  }

  private pickPlantQuote(): string {
    return PLANT_QUOTES[Math.floor(Math.random() * PLANT_QUOTES.length)];
  }

  private createInitialState(stageIndex: number, saved: SavedProgress): SimState {
    const st = STAGES[stageIndex];
    return {
      phase: 'planting',
      stageIndex,

      oscBounce: 0.1,
      oscBounceDir: 1,
      lockedBounce1: 0,
      lockedBounce2: 0,

      oscAngleDeg: 50,
      oscAngleDir: 1,
      lockedAngle1: 90,
      lockedAngle2: 90,

      oscCharge: 0.05,
      oscChargeDir: 1,

      // Fixed close-up camera on Sova & Spike — stays zoomed in without pulling back!
      camX: st.spikeX,
      camY: GROUND_Y - 140,
      camZoom: 1.48,

      plantProgress: 0,
      sovaSpeech: this.pickPlantQuote(),
      allySpeech: '',
      brimSpeech: '',

      elapsed: 0,
      brimCountdown: st.brimApproachTime,

      sovaX: st.spikeX - 28,
      sovaY: GROUND_Y,
      sovaHp: 85,
      sovaAlive: true,
      sovaFacing: 1,
      sovaRunning: false,
      sovaRagdoll: createRagdoll(),

      allyX: st.allyX,
      allyY: GROUND_Y,
      allyHp: 85,
      allyAlive: true,
      allyRagdoll: createRagdoll(),

      brimX: st.brimSpawnX,
      brimY: GROUND_Y,
      brimHp: 150,
      brimMaxHp: 150,
      brimAlive: true,
      brimState: 'waiting',
      brimRagdoll: createRagdoll(),
      brimMuzzleFlash: 0,

      defuseProgress: 0,
      spikePlanted: false,
      spikeDefused: false,
      spikeExploded: false,

      arrows: [this.createEmptyArrow(1), this.createEmptyArrow(2)],
      killFeed: [],
      dustPuffs: [],
      floatingTexts: [],
      screenShake: 0,
      comicFlash: 0,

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
    this.state = this.createInitialState(clamped, saved);
  }

  public resetToPlant() {
    const s = this.state;
    const saved: SavedProgress = {
      discoveredOutcomes: s.discoveredOutcomes,
      wins: s.wins,
      attempts: s.attempts,
    };
    this.state = this.createInitialState(s.stageIndex, saved);
    this.resultDelayTimer = 0;
  }

  public pressMainButton() {
    const s = this.state;

    if (s.phase === 'planting') {
      s.plantProgress = 1;
      s.spikePlanted = true;
      s.phase = 'ready';
      s.sovaSpeech = 'よし設置完了！ゲームスタートを押せ!!';
      return;
    }

    if (s.phase === 'ready') {
      // GAME START -> Start with Bounce Meter for Shot #1!
      s.phase = 'bounce1';
      s.elapsed = 0;
      s.brimCountdown = this.stage.brimApproachTime;
      s.attempts += 1;
      s.oscBounce = 0.05;
      s.oscBounceDir = 1;
      s.comicFlash = 0.25;
      this.persistSave();
      return;
    }

    if (s.phase === 'bounce1') {
      s.lockedBounce1 = meterToBounce(s.oscBounce);
      s.phase = 'aim1';
      s.oscAngleDeg = 42;
      s.oscAngleDir = 1;
      this.addFloatingText(s.sovaX, GROUND_Y - 195, `バウンス ${s.lockedBounce1}回!!`, '#facc15', 24);
      return;
    }

    if (s.phase === 'aim1') {
      s.lockedAngle1 = Math.round(s.oscAngleDeg);
      s.phase = 'charge1';
      s.oscCharge = 0.05;
      s.oscChargeDir = 1;
      this.addFloatingText(s.sovaX, GROUND_Y - 195, `向き ${s.lockedAngle1}°!!`, '#38bdf8', 24);
      return;
    }

    if (s.phase === 'charge1') {
      const tier = meterToChargeTier(s.oscCharge);
      this.launchArrow(s.arrows[0], s.lockedAngle1, tier, s.lockedBounce1);
      // Immediately start FAST Shot #2: Bounce -> Aim -> Charge!
      s.phase = 'bounce2';
      s.oscBounce = 0.95;
      s.oscBounceDir = -1;
      return;
    }

    if (s.phase === 'bounce2') {
      s.lockedBounce2 = meterToBounce(s.oscBounce);
      s.phase = 'aim2';
      s.oscAngleDeg = 142;
      s.oscAngleDir = -1;
      this.addFloatingText(s.sovaX, GROUND_Y - 195, `2発目バウンス ${s.lockedBounce2}回!!`, '#facc15', 24);
      return;
    }

    if (s.phase === 'aim2') {
      s.lockedAngle2 = Math.round(s.oscAngleDeg);
      s.phase = 'charge2';
      s.oscCharge = 0.05;
      s.oscChargeDir = 1;
      this.addFloatingText(s.sovaX, GROUND_Y - 195, `2発目 ${s.lockedAngle2}°!!`, '#facc15', 24);
      return;
    }

    if (s.phase === 'charge2') {
      const tier = meterToChargeTier(s.oscCharge);
      this.launchArrow(s.arrows[1], s.lockedAngle2, tier, s.lockedBounce2);
      s.phase = 'watch';
      s.sovaRunning = true;
      s.sovaFacing = -1;
      s.sovaSpeech = '2発撃った!! ｽﾀｺﾗｻｯｻ〜!!';
      return;
    }
  }

  private launchArrow(
    arrow: ArrowEntity,
    angleDeg: number,
    chargeTier: ChargeTier,
    bounces: BounceCount
  ) {
    const s = this.state;
    const rad = (angleDeg * Math.PI) / 180;
    const speed = CHARGE_TIER_SPEEDS[chargeTier];
    arrow.launched = true;
    arrow.active = true;
    arrow.exploded = false;
    arrow.launchTime = s.elapsed;
    arrow.angleDeg = angleDeg;
    arrow.chargeTier = chargeTier;
    arrow.bouncesInitial = bounces;
    arrow.x = s.sovaX + 16;
    arrow.y = GROUND_Y - 115;
    arrow.vx = Math.cos(rad) * speed;
    arrow.vy = -Math.sin(rad) * speed;
    arrow.bouncesLeft = bounces;
    arrow.bouncesUsed = 0;
    arrow.trail = [{ x: arrow.x, y: arrow.y }];
    s.comicFlash = 0.22;

    this.addFloatingText(
      arrow.x,
      arrow.y - 26,
      arrow.index === 1 ? `バシュッ!! (CHG ${chargeTier})` : `バシュバシュッ!! (CHG ${chargeTier})`,
      arrow.index === 1 ? '#38bdf8' : '#facc15',
      24
    );
  }

  private addFloatingText(x: number, y: number, text: string, color: string, size = 22) {
    this.state.floatingTexts.push({ x, y, text, color, size, life: 0, maxLife: 1.55 });
  }

  private spawnDustBurst(x: number, y: number, count: number, color = '#f1f5f9') {
    for (let i = 0; i < count; i++) {
      this.state.dustPuffs.push({
        x: x + (Math.random() - 0.5) * 32,
        y: y - Math.random() * 16,
        vx: (Math.random() - 0.5) * 95,
        vy: -35 - Math.random() * 70,
        size: 11 + Math.random() * 15,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35,
        color,
      });
    }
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

  private triggerRagdoll(r: RagdollState, dirX: number) {
    r.active = true;
    r.vx = dirX * (165 + Math.random() * 90);
    r.vy = -410 - Math.random() * 110;
    r.vrot = dirX * (10 + Math.random() * 6);
    r.rot = 0;
    r.offsetY = 0;
  }

  private updateRagdoll(r: RagdollState, posSetter: (dx: number) => void, dt: number) {
    if (!r.active) return;
    r.vy += 980 * dt;
    r.offsetY += r.vy * dt;
    r.rot += r.vrot * dt;
    posSetter(r.vx * dt);
    if (r.offsetY >= 0) {
      r.offsetY = 0;
      if (Math.abs(r.vy) > 130) {
        r.vy = -r.vy * 0.38;
        r.vx *= 0.65;
        r.vrot *= 0.55;
      } else {
        r.vy = 0;
        r.vx *= 0.8;
        r.vrot = 0;
      }
    }
  }

  public update(dt: number) {
    const clampedDt = Math.min(dt, 0.05);
    const s = this.state;
    const st = this.stage;

    if (s.screenShake > 0) s.screenShake = Math.max(0, s.screenShake - clampedDt * 28);
    if (s.comicFlash > 0) s.comicFlash = Math.max(0, s.comicFlash - clampedDt * 1.4);
    if (s.brimMuzzleFlash > 0) s.brimMuzzleFlash = Math.max(0, s.brimMuzzleFlash - clampedDt * 3.5);

    for (let i = s.floatingTexts.length - 1; i >= 0; i--) {
      const ft = s.floatingTexts[i];
      ft.life += clampedDt;
      ft.y -= 32 * clampedDt;
      if (ft.life >= ft.maxLife) s.floatingTexts.splice(i, 1);
    }

    for (let i = s.dustPuffs.length - 1; i >= 0; i--) {
      const p = s.dustPuffs[i];
      p.life += clampedDt;
      p.x += p.vx * clampedDt;
      p.y += p.vy * clampedDt;
      p.size += 12 * clampedDt;
      if (p.life >= p.maxLife) s.dustPuffs.splice(i, 1);
    }

    this.updateRagdoll(
      s.sovaRagdoll,
      (dx) => {
        s.sovaX = Math.max(40, Math.min(WORLD_W - 40, s.sovaX + dx));
      },
      clampedDt
    );
    this.updateRagdoll(
      s.allyRagdoll,
      (dx) => {
        s.allyX = Math.max(40, Math.min(WORLD_W - 40, s.allyX + dx));
      },
      clampedDt
    );
    this.updateRagdoll(
      s.brimRagdoll,
      (dx) => {
        s.brimX = Math.max(40, Math.min(WORLD_W - 40, s.brimX + dx));
      },
      clampedDt
    );

    // Camera stays fixed and zoomed-in on Spike / Sova (NEVER zooms out after Sova retreats!)
    s.camX = st.spikeX;
    s.camY = GROUND_Y - 140;
    s.camZoom = 1.48;

    // 1. Planting Phase
    if (s.phase === 'planting') {
      s.plantProgress = Math.min(1, s.plantProgress + clampedDt / 1.45);
      if (s.plantProgress >= 1) {
        s.spikePlanted = true;
        s.phase = 'ready';
        s.screenShake = 7;
        s.comicFlash = 0.25;
        s.sovaSpeech = '設置完了!! ゲームスタートを押せ!!';
        this.spawnDustBurst(st.spikeX, GROUND_Y, 8, '#e0f2fe');
        this.addFloatingText(st.spikeX, GROUND_Y - 175, 'ガシャン!! 設置完了!!', '#facc15', 26);
      }
      return;
    }

    if (s.phase === 'ready' || s.phase === 'result') {
      return;
    }

    // 2. Active Live Phases
    s.elapsed += clampedDt;
    s.brimCountdown = Math.max(0, st.brimApproachTime - s.elapsed);

    // Meter oscillations (Shot #2 is much faster!)
    if (s.phase === 'bounce1') {
      s.oscBounce += s.oscBounceDir * 1.15 * clampedDt;
      if (s.oscBounce >= 1) {
        s.oscBounce = 1;
        s.oscBounceDir = -1;
      } else if (s.oscBounce <= 0) {
        s.oscBounce = 0;
        s.oscBounceDir = 1;
      }
    } else if (s.phase === 'aim1') {
      s.oscAngleDeg += s.oscAngleDir * 105 * clampedDt;
      if (s.oscAngleDeg >= 156) {
        s.oscAngleDeg = 156;
        s.oscAngleDir = -1;
      } else if (s.oscAngleDeg <= 24) {
        s.oscAngleDeg = 24;
        s.oscAngleDir = 1;
      }
    } else if (s.phase === 'charge1') {
      s.oscCharge += s.oscChargeDir * 1.2 * clampedDt;
      if (s.oscCharge >= 1) {
        s.oscCharge = 1;
        s.oscChargeDir = -1;
      } else if (s.oscCharge <= 0) {
        s.oscCharge = 0;
        s.oscChargeDir = 1;
      }
    } else if (s.phase === 'bounce2') {
      s.oscBounce += s.oscBounceDir * 1.95 * clampedDt;
      if (s.oscBounce >= 1) {
        s.oscBounce = 1;
        s.oscBounceDir = -1;
      } else if (s.oscBounce <= 0) {
        s.oscBounce = 0;
        s.oscBounceDir = 1;
      }
    } else if (s.phase === 'aim2') {
      s.oscAngleDeg += s.oscAngleDir * 195 * clampedDt;
      if (s.oscAngleDeg >= 156) {
        s.oscAngleDeg = 156;
        s.oscAngleDir = -1;
      } else if (s.oscAngleDeg <= 24) {
        s.oscAngleDeg = 24;
        s.oscAngleDir = 1;
      }
    } else if (s.phase === 'charge2') {
      s.oscCharge += s.oscChargeDir * 1.9 * clampedDt;
      if (s.oscCharge >= 1) {
        s.oscCharge = 1;
        s.oscChargeDir = -1;
      } else if (s.oscCharge <= 0) {
        s.oscCharge = 0;
        s.oscChargeDir = 1;
      }
    }

    // 3. Sova runs left off-screen after firing Shot #2
    if (s.phase === 'watch' && s.sovaAlive) {
      if (s.sovaX > st.retreatX) {
        s.sovaFacing = -1;
        s.sovaRunning = true;
        s.sovaX = Math.max(st.retreatX, s.sovaX - 350 * clampedDt);
        this.dustTimer -= clampedDt;
        if (this.dustTimer <= 0) {
          this.dustTimer = 0.08;
          this.spawnDustBurst(s.sovaX + 26, GROUND_Y, 2, '#f8fafc');
        }
      } else {
        s.sovaFacing = 1;
        s.sovaRunning = false;
      }
    }

    // 4. Brimstone marches in from the right!
    const runStartTime = Math.max(2.0, st.brimApproachTime - 1.95);
    const defuseSpotX = st.spikeX + 64;

    if (s.brimAlive) {
      if (s.brimState === 'waiting' && s.elapsed >= runStartTime) {
        s.brimState = 'running';
        s.brimSpeech = 'ブリムストーン参上!! 解除すんぞコラ!!';
      }

      if (s.brimState === 'running') {
        s.brimX -= 275 * clampedDt;

        // If Sova is STILL standing on the spike when Brimstone gets in line-of-sight -> BRIMSTONE SHOOTS SOVA!
        const sovaStillOnSite =
          s.sovaAlive &&
          s.phase !== 'watch' &&
          Math.abs(s.sovaX - st.spikeX) < 120;

        if (sovaStillOnSite && s.brimX <= st.spikeX + 245) {
          s.brimState = 'shooting_sova';
          s.brimMuzzleFlash = 1.0;
          s.brimSpeech = 'そこで何モタモタしてんじゃ!! ズドン!!';
          s.sovaAlive = false;
          s.sovaHp = 0;
          s.sovaSpeech = 'ギャアアア!! まだ狙ってたのに!!';
          s.screenShake = 18;
          s.comicFlash = 0.35;
          this.triggerRagdoll(s.sovaRagdoll, -1);
          this.spawnDustBurst(s.sovaX, GROUND_Y - 70, 12, '#ff4655');
          this.addFloatingText(s.sovaX, GROUND_Y - 185, 'ズドォォン!! 蜂の巣!!', '#ff4655', 28);
          this.pushKillFeed('ブリムストーン', 'ソーヴァ(モタモタ)', false, false);
          s.phase = 'watch';
        } else if (s.brimX <= defuseSpotX) {
          s.brimX = defuseSpotX;
          s.brimState = 'defusing';
          s.brimSpeech = 'ピーーッ…どうせ空撃ち外れるわいw';
        }
      } else if (s.brimState === 'shooting_sova') {
        if (s.brimX > defuseSpotX + 35) {
          s.brimX -= 160 * clampedDt;
        }
      } else if (s.brimState === 'defusing') {
        s.defuseProgress = Math.min(1, s.defuseProgress + clampedDt / st.defuseDuration);
        if (s.defuseProgress >= 1) {
          s.spikeDefused = true;
          s.brimState = 'celebrating';
          s.brimSpeech = '解除完了じゃ!! 屈伸シュッシュッw';
          this.addFloatingText(st.spikeX, GROUND_Y - 175, '解除されたァァ!!', '#ff4655', 28);
        }
      }
    }

    // 5. Real-time arrow physics
    const subSteps = 6;
    const subDt = clampedDt / subSteps;
    for (const arrow of s.arrows) {
      if (!arrow.active) continue;
      for (let step = 0; step < subSteps; step++) {
        if (!arrow.active) break;
        this.stepArrow(arrow, subDt, st);
      }
    }

    if (!s.sovaAlive && s.phase !== 'watch') {
      s.phase = 'watch';
    }

    // 6. Check round end
    const a1Done = !s.arrows[0].launched || !s.arrows[0].active;
    const a2Done = !s.arrows[1].launched || !s.arrows[1].active;
    const bothArrowsSettled =
      (s.arrows[0].launched && !s.arrows[0].active && s.arrows[1].launched && !s.arrows[1].active) ||
      (!s.sovaAlive && a1Done && a2Done);

    const brimKilled = !s.brimAlive;
    const shotByBrim = s.brimState === 'shooting_sova';
    const roundOver =
      brimKilled ||
      s.spikeDefused ||
      shotByBrim ||
      (!s.sovaAlive && bothArrowsSettled) ||
      (s.phase === 'watch' && bothArrowsSettled && s.elapsed > st.brimApproachTime + 3.5);

    if (roundOver) {
      this.resultDelayTimer += clampedDt;
      const waitGoal = brimKilled && !bothArrowsSettled ? 1.5 : 1.15;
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

    const last = arrow.trail[arrow.trail.length - 1];
    if (!last || Math.hypot(arrow.x - last.x, arrow.y - last.y) > 9) {
      arrow.trail.push({ x: arrow.x, y: arrow.y });
      if (arrow.trail.length > 260) arrow.trail.shift();
    }

    if (arrow.x < -120 || arrow.x > WORLD_W + 120 || arrow.y < -3200) {
      arrow.active = false;
      arrow.exploded = true;
      arrow.explodeX = Math.max(0, Math.min(WORLD_W, arrow.x));
      arrow.explodeY = Math.max(0, Math.min(GROUND_Y, arrow.y));
      arrow.explodeTime = this.state.elapsed;
      arrow.hitTarget = 'out_of_bounds';
      return;
    }

    if (arrow.y >= GROUND_Y) {
      arrow.y = GROUND_Y - 1;
      if (arrow.bouncesLeft > 0) {
        arrow.bouncesLeft -= 1;
        arrow.bouncesUsed += 1;
        arrow.vy = -Math.abs(arrow.vy) * 0.84;
        arrow.vx *= 0.88;
        this.addFloatingText(arrow.x, GROUND_Y - 30, 'ビヨォン!!', '#67e8f9', 24);
      } else {
        this.explodeArrow(arrow);
      }
      return;
    }

    for (const obs of st.obstacles) {
      if (this.pointInRect(arrow.x, arrow.y, obs)) {
        if (arrow.bouncesLeft > 0) {
          this.bounceOffRect(arrow, prevX, prevY, obs);
          arrow.bouncesLeft -= 1;
          arrow.bouncesUsed += 1;
          this.addFloatingText(arrow.x, arrow.y - 20, 'カキィン!!', '#fde047', 24);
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
      arrow.vy = -arrow.vy * 0.85;
      arrow.y = r.y + r.h + 2;
    }
  }

  private calcBlastDamage(ax: number, ay: number, tx: number, ty: number): number {
    const dist = Math.hypot(ax - tx, (ay - ty) * 0.55);
    if (dist > SHOCK_BLAST_RADIUS) return 0;
    if (dist <= 78) return SHOCK_MAX_DAMAGE;
    const t = (dist - 78) / (SHOCK_BLAST_RADIUS - 78);
    return Math.round(SHOCK_MAX_DAMAGE * (1 - t * 0.58));
  }

  private explodeArrow(arrow: ArrowEntity) {
    const s = this.state;
    const st = this.stage;

    arrow.active = false;
    arrow.exploded = true;
    arrow.explodeX = arrow.x;
    arrow.explodeY = arrow.y;
    arrow.explodeTime = s.elapsed;
    s.screenShake = Math.max(s.screenShake, 17);
    s.comicFlash = 0.28;
    this.spawnDustBurst(arrow.x, arrow.y, 12, '#7dd3fc');
    this.addFloatingText(arrow.x, arrow.y - 50, 'ドゴォォン!!', '#38bdf8', 28);

    // 1. Brimstone hit
    if (s.brimAlive && s.brimState !== 'waiting') {
      const dmg = this.calcBlastDamage(arrow.x, arrow.y, s.brimX, GROUND_Y - 72);
      if (dmg > 0) {
        arrow.damageDealtBrim = dmg;
        s.brimHp = Math.max(0, s.brimHp - dmg);
        arrow.hitTarget = 'brim';
        this.addFloatingText(s.brimX, GROUND_Y - 175, `アッツ!! -${dmg}`, '#ff4655', 26);
        if (s.brimHp <= 0) {
          s.brimAlive = false;
          s.brimState = 'dead';
          s.spikeExploded = true;
          s.brimSpeech = 'ぐわぁぁ!! ワシのヒゲがァァ!!';
          this.triggerRagdoll(s.brimRagdoll, 1);
          this.spawnDustBurst(s.brimX, GROUND_Y - 60, 14, '#334155');
          this.pushKillFeed('ソーヴァ(自分)', 'ブリムストーン', false, false);
        } else {
          s.brimSpeech = '痛ぇな小僧!! だがまだ耐えるわい!!';
        }
      }
    }

    // 2. Ally hit (offscreen left -> show dramatic scream!)
    if (s.allyAlive) {
      const dmg = this.calcBlastDamage(arrow.x, arrow.y, s.allyX, GROUND_Y - 75);
      if (dmg > 0) {
        arrow.damageDealtAlly = dmg;
        s.allyHp = Math.max(0, s.allyHp - dmg);
        if (arrow.hitTarget === 'none') arrow.hitTarget = 'ally';
        if (s.allyHp <= 0) {
          s.allyAlive = false;
          s.allySpeech = 'ギャアアア!! 俺は敵じゃねえぞ!! (左から悲鳴)';
          this.triggerRagdoll(s.allyRagdoll, -1);
          this.pushKillFeed('ソーヴァ(自分)', '味方(ブチギレ)', true, false);
        } else {
          s.allySpeech = '熱っ!! こっち撃つなや!!';
        }
      }
    }

    // 3. Sova self-shock!
    if (s.sovaAlive) {
      const dmg = this.calcBlastDamage(arrow.x, arrow.y, s.sovaX, GROUND_Y - 75);
      if (dmg > 0) {
        arrow.damageDealtSelf = dmg;
        s.sovaHp = Math.max(0, s.sovaHp - dmg);
        if (arrow.hitTarget === 'none') arrow.hitTarget = 'self';
        this.addFloatingText(s.sovaX, GROUND_Y - 185, `自爆 -${dmg}!!`, '#fb923c', 27);
        if (s.sovaHp <= 0) {
          s.sovaAlive = false;
          s.sovaSpeech = 'あっ…1発目が降ってきたァァ!!';
          this.triggerRagdoll(s.sovaRagdoll, -1);
          this.spawnDustBurst(s.sovaX, GROUND_Y - 60, 14, '#334155');
          this.pushKillFeed('ソーヴァ(自分)', 'ソーヴァ(自爆)', false, true);
        } else {
          s.sovaSpeech = 'あちっ!! 自分の矢かすった!!';
        }
      }
    }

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

    const totalBrimDmg = s.arrows[0].damageDealtBrim + s.arrows[1].damageDealtBrim;
    const totalAllyDmg = s.arrows[0].damageDealtAlly + s.arrows[1].damageDealtAlly;
    const totalSelfDmg = s.arrows[0].damageDealtSelf + s.arrows[1].damageDealtSelf;
    const landedOnSpikeEmpty = s.arrows.some((a) => a.hitTarget === 'spike_empty');

    let outcome: OutcomeId;

    if (!s.brimAlive && s.allyAlive && s.sovaAlive) {
      outcome = 'double_shock_kill';
      s.wins += 1;
    } else if (s.brimState === 'shooting_sova') {
      outcome = 'killed_by_brim';
    } else if ((!s.brimAlive || totalBrimDmg > 0) && (!s.allyAlive || !s.sovaAlive)) {
      outcome = 'chaos_both_dead';
    } else if (!s.allyAlive || totalAllyDmg >= 40) {
      outcome = 'ally_teamkill';
    } else if (!s.sovaAlive || totalSelfDmg >= 40) {
      outcome = 'self_shock';
    } else if (totalBrimDmg > 0) {
      outcome = 'single_hit_defused';
    } else if (landedOnSpikeEmpty) {
      const spikeArrow = s.arrows.find((a) => a.hitTarget === 'spike_empty')!;
      if (spikeArrow.explodeTime < this.stage.brimApproachTime) {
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
