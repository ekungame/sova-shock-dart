import {
  GRAVITY,
  GROUND_Y,
  MAX_SPEED,
  MIN_SPEED,
  PLANT_QUOTES,
  SHOCK_BLAST_RADIUS,
  SHOCK_MAX_DAMAGE,
  STAGES,
  WORLD_W,
} from './stages';
import {
  ArrowEntity,
  BounceCount,
  KillFeedEntry,
  OutcomeId,
  RagdollState,
  RectObstacle,
  SimState,
  StageConfig,
} from './types';

const SAVE_KEY = 'sova_shock_dart_save_v3';

interface SavedProgress {
  discoveredOutcomes: OutcomeId[];
  wins: number;
  attempts: number;
}

function createRagdoll(): RagdollState {
  return { active: false, vx: 0, vy: 0, rot: 0, vrot: 0, offsetY: 0 };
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
      angleDeg: 90,
      chargeRatio: 0,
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

      selectedBounce: stageIndex === 1 ? 1 : 0,
      oscAngleDeg: 55,
      oscAngleDir: 1,
      lockedAngle1: 90,
      lockedAngle2: 90,
      oscCharge: 0,
      oscChargeDir: 1,
      showLastGhost: true,

      // Start zoomed tightly on Sova & Spike so ONLY Sova is visible!
      camX: st.spikeX,
      camY: GROUND_Y - 115,
      camZoom: 1.56,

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
      lastGhostTrails: [],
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
    const showGhost = this.state.showLastGhost;
    this.state = this.createInitialState(clamped, saved);
    this.state.showLastGhost = showGhost;
  }

  public setBounce(b: BounceCount) {
    this.state.selectedBounce = b;
  }

  public resetToPlant() {
    const s = this.state;
    const trails: Array<Array<{ x: number; y: number }>> = [];
    for (const a of s.arrows) {
      if (a.trail.length > 2) trails.push([...a.trail]);
    }
    const saved: SavedProgress = {
      discoveredOutcomes: s.discoveredOutcomes,
      wins: s.wins,
      attempts: s.attempts,
    };
    const showGhost = s.showLastGhost;
    const prevStage = s.stageIndex;
    const prevBounce = s.selectedBounce;

    this.state = this.createInitialState(prevStage, saved);
    this.state.showLastGhost = showGhost;
    this.state.selectedBounce = prevBounce;
    this.state.lastGhostTrails = trails.length > 0 ? trails : s.lastGhostTrails;
    this.resultDelayTimer = 0;
  }

  public pressMainButton() {
    const s = this.state;

    if (s.phase === 'planting') {
      // Skip directly to ready!
      s.plantProgress = 1;
      s.spikePlanted = true;
      s.phase = 'ready';
      s.sovaSpeech = 'よし設置完了！ゲームスタートを押せ!!';
      return;
    }

    if (s.phase === 'ready') {
      // GAME START! Stand up, start oscillating Shot 1 angle!
      s.phase = 'aim1';
      s.elapsed = 0;
      s.brimCountdown = this.stage.brimApproachTime;
      s.attempts += 1;
      s.oscAngleDeg = 42;
      s.oscAngleDir = 1;
      s.sovaSpeech = '1発目！向きをストップで決めろ!!';
      s.comicFlash = 0.28;
      this.persistSave();
      return;
    }

    if (s.phase === 'aim1') {
      s.lockedAngle1 = Math.round(s.oscAngleDeg);
      s.phase = 'charge1';
      s.oscCharge = 0.05;
      s.oscChargeDir = 1;
      s.sovaSpeech = `向き ${s.lockedAngle1}°！チャージを止めろ!!`;
      this.addFloatingText(s.sovaX, GROUND_Y - 195, `${s.lockedAngle1}° ロック!!`, '#38bdf8', 24);
      return;
    }

    if (s.phase === 'charge1') {
      // Fire Shot #1! Immediately start FAST Shot #2 aiming!
      this.launchArrow(s.arrows[0], s.lockedAngle1, s.oscCharge, s.selectedBounce);
      s.phase = 'aim2';
      s.oscAngleDeg = 142;
      s.oscAngleDir = -1;
      s.sovaSpeech = '2発目急げ!! 右左めっちゃ速いぞ!!';
      return;
    }

    if (s.phase === 'aim2') {
      s.lockedAngle2 = Math.round(s.oscAngleDeg);
      s.phase = 'charge2';
      s.oscCharge = 0.05;
      s.oscChargeDir = 1;
      s.sovaSpeech = `2発目 ${s.lockedAngle2}°！チャージ急げ!!`;
      this.addFloatingText(s.sovaX, GROUND_Y - 195, `${s.lockedAngle2}° ロック!!`, '#facc15', 24);
      return;
    }

    if (s.phase === 'charge2') {
      // Fire Shot #2 and immediately sprint away to safety!
      this.launchArrow(s.arrows[1], s.lockedAngle2, s.oscCharge, s.selectedBounce);
      s.phase = 'watch';
      s.sovaRunning = true;
      s.sovaFacing = -1;
      s.sovaSpeech = '2発撃った!! ｽﾀｺﾗｻｯｻ〜!!';
      s.allySpeech = 'おっソーヴァ逃げ帰ってきたw';
      return;
    }
  }

  private launchArrow(
    arrow: ArrowEntity,
    angleDeg: number,
    chargeRatio: number,
    bounces: BounceCount
  ) {
    const s = this.state;
    const rad = (angleDeg * Math.PI) / 180;
    const speed = MIN_SPEED + (MAX_SPEED - MIN_SPEED) * chargeRatio;
    arrow.launched = true;
    arrow.active = true;
    arrow.exploded = false;
    arrow.launchTime = s.elapsed;
    arrow.angleDeg = angleDeg;
    arrow.chargeRatio = chargeRatio;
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
      arrow.index === 1 ? 'バシュッ!! (1発目)' : 'バシュバシュッ!! (2発目)',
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

    // Smooth camera transitions!
    // Close-up on Sova during planting/ready/aiming; pull back cleanly once retreating or Brimstone appears!
    const needWideView =
      s.phase === 'watch' ||
      s.phase === 'result' ||
      s.brimState !== 'waiting' ||
      !s.sovaAlive;
    const targetZoom = needWideView ? 1.0 : s.phase === 'planting' || s.phase === 'ready' ? 1.58 : 1.38;
    const targetCamX = needWideView ? WORLD_W / 2 : st.spikeX;
    const targetCamY = needWideView ? 360 : s.phase === 'planting' || s.phase === 'ready' ? GROUND_Y - 115 : GROUND_Y - 145;

    const camLerp = Math.min(1, clampedDt * 4.2);
    s.camZoom += (targetZoom - s.camZoom) * camLerp;
    s.camX += (targetCamX - s.camX) * camLerp;
    s.camY += (targetCamY - s.camY) * camLerp;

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

    // 2. Active Live Phases (aim1 / charge1 / aim2 / charge2 / watch)
    s.elapsed += clampedDt;
    s.brimCountdown = Math.max(0, st.brimApproachTime - s.elapsed);

    // Oscillate Aim Line or Charge Gauge
    if (s.phase === 'aim1') {
      const speedDegPerSec = 108;
      s.oscAngleDeg += s.oscAngleDir * speedDegPerSec * clampedDt;
      if (s.oscAngleDeg >= 156) {
        s.oscAngleDeg = 156;
        s.oscAngleDir = -1;
      } else if (s.oscAngleDeg <= 24) {
        s.oscAngleDeg = 24;
        s.oscAngleDir = 1;
      }
    } else if (s.phase === 'charge1') {
      const chargeSpeed = 1.25;
      s.oscCharge += s.oscChargeDir * chargeSpeed * clampedDt;
      if (s.oscCharge >= 1) {
        s.oscCharge = 1;
        s.oscChargeDir = -1;
      } else if (s.oscCharge <= 0) {
        s.oscCharge = 0;
        s.oscChargeDir = 1;
      }
    } else if (s.phase === 'aim2') {
      // 2nd shot swings MUCH FASTER!
      const speedDegPerSec = 198;
      s.oscAngleDeg += s.oscAngleDir * speedDegPerSec * clampedDt;
      if (s.oscAngleDeg >= 156) {
        s.oscAngleDeg = 156;
        s.oscAngleDir = -1;
      } else if (s.oscAngleDeg <= 24) {
        s.oscAngleDeg = 24;
        s.oscAngleDir = 1;
      }
    } else if (s.phase === 'charge2') {
      // 2nd shot charge bar is also fast!
      const chargeSpeed = 1.85;
      s.oscCharge += s.oscChargeDir * chargeSpeed * clampedDt;
      if (s.oscCharge >= 1) {
        s.oscCharge = 1;
        s.oscChargeDir = -1;
      } else if (s.oscCharge <= 0) {
        s.oscCharge = 0;
        s.oscChargeDir = 1;
      }
    }

    // 3. Sova retreat movement after firing shot #2
    if (s.phase === 'watch' && s.sovaAlive) {
      if (s.sovaX > st.retreatX) {
        s.sovaFacing = -1;
        s.sovaRunning = true;
        s.sovaX = Math.max(st.retreatX, s.sovaX - 335 * clampedDt);
        this.dustTimer -= clampedDt;
        if (this.dustTimer <= 0) {
          this.dustTimer = 0.08;
          this.spawnDustBurst(s.sovaX + 26, GROUND_Y, 2, '#f8fafc');
        }
      } else {
        s.sovaFacing = 1;
        s.sovaRunning = false;
        if (s.brimAlive && !s.spikeDefused) {
          s.sovaSpeech = 'ふぅ…あとはおじさんに当たるのを待つだけw';
        }
      }
    }

    // 4. Brimstone approaches from the right!
    // Brimstone begins running in ~1.9s before brimApproachTime so he arrives right on schedule.
    const runStartTime = Math.max(1.2, st.brimApproachTime - 1.9);
    const defuseSpotX = st.spikeX + 64;

    if (s.brimAlive) {
      if (s.brimState === 'waiting' && s.elapsed >= runStartTime) {
        s.brimState = 'running';
        s.brimSpeech = 'ブリムストーン参上!! 解除すんぞコラ!!';
        this.addFloatingText(st.brimSpawnX - 90, GROUND_Y - 175, 'ブリムストーン接近!!', '#fb923c', 24);
      }

      if (s.brimState === 'running') {
        s.brimX -= 290 * clampedDt;

        // If Sova is STILL standing on the spike aiming when Brimstone gets within shooting distance -> BRIMSTONE SHOOTS SOVA!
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
          s.sovaSpeech = 'ギャアアア!! まだ2発目狙ってたのに!!';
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
        // After shooting Sova, Brim walks up and celebrates
        if (s.brimX > defuseSpotX + 30) {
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

    // 5. Real-time arrow physics! (Shot #1 flies & can drop right on Sova's head if you wait too long on Shot #2!)
    const subSteps = 6;
    const subDt = clampedDt / subSteps;
    for (const arrow of s.arrows) {
      if (!arrow.active) continue;
      for (let step = 0; step < subSteps; step++) {
        if (!arrow.active) break;
        this.stepArrow(arrow, subDt, st);
      }
    }

    // If Sova died while still aiming (either from his own Arrow #1 or Brimstone), switch to watch so outcome finalizes!
    if (!s.sovaAlive && s.phase !== 'watch') {
      s.phase = 'watch';
    }

    // 6. Check round completion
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
      (s.phase === 'watch' && bothArrowsSettled && s.elapsed > st.brimApproachTime + 3.0);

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

    if (arrow.x < -120 || arrow.x > WORLD_W + 120 || arrow.y < -1500) {
      arrow.active = false;
      arrow.exploded = true;
      arrow.explodeX = Math.max(0, Math.min(WORLD_W, arrow.x));
      arrow.explodeY = Math.max(0, Math.min(GROUND_Y, arrow.y));
      arrow.explodeTime = this.state.elapsed;
      arrow.hitTarget = 'out_of_bounds';
      this.addFloatingText(
        Math.max(120, Math.min(WORLD_W - 120, arrow.x)),
        110,
        '宇宙の彼方へ…！',
        '#facc15',
        22
      );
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
    const dist = Math.hypot(ax - tx, (ay - ty) * 0.6);
    if (dist > SHOCK_BLAST_RADIUS) return 0;
    if (dist <= 52) return SHOCK_MAX_DAMAGE;
    const t = (dist - 52) / (SHOCK_BLAST_RADIUS - 52);
    return Math.round(SHOCK_MAX_DAMAGE * (1 - t * 0.6));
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
          s.sovaSpeech = '計算通り!!（目押し魂）';
          this.triggerRagdoll(s.brimRagdoll, 1);
          this.spawnDustBurst(s.brimX, GROUND_Y - 60, 14, '#334155');
          this.pushKillFeed('ソーヴァ(自分)', 'ブリムストーン', false, false);
        } else {
          s.brimSpeech = '痛ぇな小僧!! だがまだ耐えるわい!!';
        }
      }
    }

    // 2. Ally hit (friendly fire!)
    if (s.allyAlive) {
      const dmg = this.calcBlastDamage(arrow.x, arrow.y, s.allyX, GROUND_Y - 75);
      if (dmg > 0) {
        arrow.damageDealtAlly = dmg;
        s.allyHp = Math.max(0, s.allyHp - dmg);
        if (arrow.hitTarget === 'none') arrow.hitTarget = 'ally';
        this.addFloatingText(s.allyX, GROUND_Y - 180, `味方誤爆 -${dmg}!!`, '#facc15', 26);
        if (s.allyHp <= 0) {
          s.allyAlive = false;
          s.allySpeech = 'いやなんで俺やねん!! 通報したわ!!';
          this.triggerRagdoll(s.allyRagdoll, -1);
          this.spawnDustBurst(s.allyX, GROUND_Y - 60, 14, '#334155');
          this.pushKillFeed('ソーヴァ(自分)', '味方(ブチギレ)', true, false);
        } else {
          s.allySpeech = '熱っ!! こっち撃つなや!!';
        }
      }
    }

    // 3. Sova self-shock! (Wait too long on Shot 2 -> Shot 1 drops on your own head!)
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
