import {
  BRIM_MAX_WAIT_TIME,
  CHARGE_TIER_SPEEDS,
  DEFUSE_DURATION,
  GRAVITY,
  GROUND_Y,
  PLANT_QUOTES,
  RIGHT_WALL_X,
  SHOCK_BLAST_RADIUS,
  SHOCK_MAX_DAMAGE,
  SPIKE_X,
  WORLD_W,
} from './stages';
import {
  ArrowEntity,
  BounceCount,
  ChargeTier,
  KillFeedEntry,
  OutcomeId,
  RagdollState,
  SimState,
} from './types';

const SAVE_KEY = 'sova_shock_dart_save_v5';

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
    this.state = this.createInitialState(saved);
  }

  private loadSave(): SavedProgress {
    try {
      const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem('sova_shock_dart_save_v4');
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

  private createInitialState(saved: SavedProgress): SimState {
    return {
      phase: 'planting',

      oscBounce: 0.1,
      oscBounceDir: 1,
      lockedBounce1: 0,
      lockedBounce2: 0,

      oscAngleDeg: 55,
      oscAngleDir: 1,
      lockedAngle1: 90,
      lockedAngle2: 90,

      oscCharge: 0.05,
      oscChargeDir: 1,

      plantProgress: 0,
      sovaSpeech: this.pickPlantQuote(),
      allySpeech: '',
      brimSpeech: '',

      elapsed: 0,
      brimLimitTime: BRIM_MAX_WAIT_TIME,
      brimCountdown: BRIM_MAX_WAIT_TIME,
      watchStartElapsed: 0,

      sovaX: SPIKE_X - 30,
      sovaY: GROUND_Y,
      sovaHp: 85,
      sovaAlive: true,
      sovaFacing: 1,
      sovaRunning: false,
      sovaRagdoll: createRagdoll(),

      allyHp: 85,
      allyAlive: true,

      brimX: WORLD_W + 130,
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

  public resetToPlant() {
    const s = this.state;
    const saved: SavedProgress = {
      discoveredOutcomes: s.discoveredOutcomes,
      wins: s.wins,
      attempts: s.attempts,
    };
    this.state = this.createInitialState(saved);
    this.resultDelayTimer = 0;
  }

  public pressMainButton() {
    const s = this.state;

    if (s.phase === 'planting') {
      s.plantProgress = 1;
      s.spikePlanted = true;
      s.phase = 'ready';
      s.sovaSpeech = '設置完了!! ゲームスタートを押せ!!';
      return;
    }

    if (s.phase === 'ready') {
      s.phase = 'bounce1';
      s.elapsed = 0;
      s.brimCountdown = s.brimLimitTime;
      s.attempts += 1;
      s.oscBounce = 0.05;
      s.oscBounceDir = 1;
      s.comicFlash = 0.22;
      this.persistSave();
      return;
    }

    if (s.phase === 'bounce1') {
      s.lockedBounce1 = meterToBounce(s.oscBounce);
      s.phase = 'aim1';
      s.oscAngleDeg = 42;
      s.oscAngleDir = 1;
      this.addFloatingText(SPIKE_X, GROUND_Y - 290, `バウンス ${s.lockedBounce1}回!!`, '#facc15', 26);
      return;
    }

    if (s.phase === 'aim1') {
      s.lockedAngle1 = Math.round(s.oscAngleDeg);
      s.phase = 'charge1';
      s.oscCharge = 0.05;
      s.oscChargeDir = 1;
      this.addFloatingText(SPIKE_X, GROUND_Y - 290, `向き ${s.lockedAngle1}°!!`, '#38bdf8', 26);
      return;
    }

    if (s.phase === 'charge1') {
      const tier = meterToChargeTier(s.oscCharge);
      this.launchArrow(s.arrows[0], s.lockedAngle1, tier, s.lockedBounce1);
      // Immediately enter FAST Shot #2!
      s.phase = 'bounce2';
      s.oscBounce = 0.95;
      s.oscBounceDir = -1;
      return;
    }

    if (s.phase === 'bounce2') {
      s.lockedBounce2 = meterToBounce(s.oscBounce);
      s.phase = 'aim2';
      s.oscAngleDeg = 140;
      s.oscAngleDir = -1;
      this.addFloatingText(SPIKE_X, GROUND_Y - 290, `2発目バウンス ${s.lockedBounce2}回!!`, '#facc15', 24);
      return;
    }

    if (s.phase === 'aim2') {
      s.lockedAngle2 = Math.round(s.oscAngleDeg);
      s.phase = 'charge2';
      s.oscCharge = 0.05;
      s.oscChargeDir = 1;
      this.addFloatingText(SPIKE_X, GROUND_Y - 290, `2発目 ${s.lockedAngle2}°!!`, '#facc15', 24);
      return;
    }

    if (s.phase === 'charge2') {
      const tier = meterToChargeTier(s.oscCharge);
      this.launchArrow(s.arrows[1], s.lockedAngle2, tier, s.lockedBounce2);
      s.phase = 'watch';
      s.watchStartElapsed = s.elapsed;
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
    arrow.x = s.sovaX + 20;
    arrow.y = GROUND_Y - 175;
    arrow.vx = Math.cos(rad) * speed;
    arrow.vy = -Math.sin(rad) * speed;
    arrow.bouncesLeft = bounces;
    arrow.bouncesUsed = 0;
    arrow.trail = [{ x: arrow.x, y: arrow.y }];
    s.comicFlash = 0.22;

    this.addFloatingText(
      arrow.x,
      arrow.y - 26,
      arrow.index === 1 ? `バシュッ!! (チャージ${chargeTier})` : `バシュバシュッ!! (チャージ${chargeTier})`,
      arrow.index === 1 ? '#38bdf8' : '#facc15',
      24
    );
  }

  private addFloatingText(x: number, y: number, text: string, color: string, size = 24) {
    this.state.floatingTexts.push({ x, y, text, color, size, life: 0, maxLife: 1.5 });
  }

  private spawnDustBurst(x: number, y: number, count: number, color = '#f1f5f9') {
    for (let i = 0; i < count; i++) {
      this.state.dustPuffs.push({
        x: x + (Math.random() - 0.5) * 34,
        y: y - Math.random() * 18,
        vx: (Math.random() - 0.5) * 95,
        vy: -35 - Math.random() * 75,
        size: 12 + Math.random() * 16,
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
    r.vx = dirX * (150 + Math.random() * 80);
    r.vy = -440 - Math.random() * 110;
    r.vrot = dirX * (10 + Math.random() * 5);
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
        s.sovaX = Math.max(-160, Math.min(WORLD_W + 160, s.sovaX + dx));
      },
      clampedDt
    );
    this.updateRagdoll(
      s.brimRagdoll,
      (dx) => {
        s.brimX = Math.max(-120, Math.min(WORLD_W + 160, s.brimX + dx));
      },
      clampedDt
    );

    // 1. Planting Phase
    if (s.phase === 'planting') {
      s.plantProgress = Math.min(1, s.plantProgress + clampedDt / 1.4);
      if (s.plantProgress >= 1) {
        s.spikePlanted = true;
        s.phase = 'ready';
        s.screenShake = 7;
        s.comicFlash = 0.25;
        s.sovaSpeech = '設置完了!! ゲームスタートを押せ!!';
        this.spawnDustBurst(SPIKE_X, GROUND_Y, 8, '#e0f2fe');
        this.addFloatingText(SPIKE_X, GROUND_Y - 260, 'ガシャン!! 設置完了!!', '#facc15', 28);
      }
      return;
    }

    if (s.phase === 'ready' || s.phase === 'result') {
      return;
    }

    // 2. Active Live Phases
    s.elapsed += clampedDt;
    s.brimCountdown = Math.max(0, s.brimLimitTime - s.elapsed);

    // Meter oscillations (Shot #2 is noticeably faster!)
    if (s.phase === 'bounce1') {
      s.oscBounce += s.oscBounceDir * 1.05 * clampedDt;
      if (s.oscBounce >= 1) {
        s.oscBounce = 1;
        s.oscBounceDir = -1;
      } else if (s.oscBounce <= 0) {
        s.oscBounce = 0;
        s.oscBounceDir = 1;
      }
    } else if (s.phase === 'aim1') {
      s.oscAngleDeg += s.oscAngleDir * 98 * clampedDt;
      if (s.oscAngleDeg >= 152) {
        s.oscAngleDeg = 152;
        s.oscAngleDir = -1;
      } else if (s.oscAngleDeg <= 28) {
        s.oscAngleDeg = 28;
        s.oscAngleDir = 1;
      }
    } else if (s.phase === 'charge1') {
      s.oscCharge += s.oscChargeDir * 1.15 * clampedDt;
      if (s.oscCharge >= 1) {
        s.oscCharge = 1;
        s.oscChargeDir = -1;
      } else if (s.oscCharge <= 0) {
        s.oscCharge = 0;
        s.oscChargeDir = 1;
      }
    } else if (s.phase === 'bounce2') {
      s.oscBounce += s.oscBounceDir * 1.85 * clampedDt;
      if (s.oscBounce >= 1) {
        s.oscBounce = 1;
        s.oscBounceDir = -1;
      } else if (s.oscBounce <= 0) {
        s.oscBounce = 0;
        s.oscBounceDir = 1;
      }
    } else if (s.phase === 'aim2') {
      s.oscAngleDeg += s.oscAngleDir * 188 * clampedDt;
      if (s.oscAngleDeg >= 152) {
        s.oscAngleDeg = 152;
        s.oscAngleDir = -1;
      } else if (s.oscAngleDeg <= 28) {
        s.oscAngleDeg = 28;
        s.oscAngleDir = 1;
      }
    } else if (s.phase === 'charge2') {
      s.oscCharge += s.oscChargeDir * 1.85 * clampedDt;
      if (s.oscCharge >= 1) {
        s.oscCharge = 1;
        s.oscChargeDir = -1;
      } else if (s.oscCharge <= 0) {
        s.oscCharge = 0;
        s.oscChargeDir = 1;
      }
    }

    // 3. Sova dashes offscreen to the left after Shot #2 (camera stays fixed on Spike!)
    if (s.phase === 'watch' && s.sovaAlive) {
      if (s.sovaX > -170) {
        s.sovaFacing = -1;
        s.sovaRunning = true;
        s.sovaX -= 390 * clampedDt;
        this.dustTimer -= clampedDt;
        if (this.dustTimer <= 0) {
          this.dustTimer = 0.08;
          this.spawnDustBurst(s.sovaX + 35, GROUND_Y, 2, '#f8fafc');
        }
      } else {
        s.sovaRunning = false;
      }
    }

    // 4. Brimstone entry logic:
    // - While aiming: generous 18.0s wait limit (starts walking in at 16.5s to shoot Sova if still there!)
    // - Once Sova fires Shot #2 & retreats ('watch'): Brimstone promptly rushes in 0.9s later so there's zero boring wait!
    const defuseSpotX = SPIKE_X + 56;
    const brimEnterTime =
      s.phase === 'watch'
        ? Math.min(s.brimLimitTime - 1.5, s.watchStartElapsed + 0.85)
        : s.brimLimitTime - 1.5;

    if (s.brimAlive) {
      if (s.brimState === 'waiting' && s.elapsed >= brimEnterTime) {
        s.brimState = 'running';
        s.brimSpeech = 'ブリムストーン参上!! 解除すんぞ!!';
      }

      if (s.brimState === 'running') {
        s.brimX -= 255 * clampedDt;

        // Still standing on spike aiming when Brimstone walks in -> BRIMSTONE SHOOTS SOVA!
        const sovaStillOnSite = s.sovaAlive && s.phase !== 'watch' && s.sovaX > 80;

        if (sovaStillOnSite && s.brimX <= SPIKE_X + 175) {
          s.brimState = 'shooting_sova';
          s.brimMuzzleFlash = 1.0;
          s.brimSpeech = 'そこで何モタモタしてんじゃ!! ズドン!!';
          s.sovaAlive = false;
          s.sovaHp = 0;
          s.sovaSpeech = 'ギャアアア!! まだ狙ってたのに!!';
          s.screenShake = 18;
          s.comicFlash = 0.35;
          this.triggerRagdoll(s.sovaRagdoll, -1);
          this.spawnDustBurst(s.sovaX, GROUND_Y - 100, 12, '#ff4655');
          this.addFloatingText(s.sovaX, GROUND_Y - 250, 'ズドォォン!! 蜂の巣!!', '#ff4655', 28);
          this.pushKillFeed('ブリムストーン', 'ソーヴァ(待ちすぎ)', false, false);
          s.phase = 'watch';
        } else if (s.brimX <= defuseSpotX) {
          s.brimX = defuseSpotX;
          s.brimState = 'defusing';
          s.brimSpeech = 'ピーーッ…どうせ空撃ち外れるわいw';
        }
      } else if (s.brimState === 'defusing') {
        s.defuseProgress = Math.min(1, s.defuseProgress + clampedDt / DEFUSE_DURATION);
        if (s.defuseProgress >= 1) {
          s.spikeDefused = true;
          s.brimState = 'celebrating';
          s.brimSpeech = '解除完了じゃ!! 屈伸シュッシュッw';
          this.addFloatingText(SPIKE_X, GROUND_Y - 260, '解除されたァァ!!', '#ff4655', 30);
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
        this.stepArrow(arrow, subDt);
      }
    }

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
      (s.phase === 'watch' && bothArrowsSettled && s.elapsed > s.watchStartElapsed + 4.5 && s.brimState === 'waiting');

    if (roundOver) {
      this.resultDelayTimer += clampedDt;
      const waitGoal = brimKilled && !bothArrowsSettled ? 1.5 : 1.15;
      if (this.resultDelayTimer >= waitGoal) {
        this.finalizeOutcome();
      }
    }
  }

  private stepArrow(arrow: ArrowEntity, dt: number) {
    arrow.vy += GRAVITY * dt;
    arrow.x += arrow.vx * dt;
    arrow.y += arrow.vy * dt;

    const last = arrow.trail[arrow.trail.length - 1];
    if (!last || Math.hypot(arrow.x - last.x, arrow.y - last.y) > 8) {
      arrow.trail.push({ x: arrow.x, y: arrow.y });
      if (arrow.trail.length > 260) arrow.trail.shift();
    }

    // Far out-of-bounds
    if (arrow.x < -1600 || arrow.x > WORLD_W + 400 || arrow.y < -3500) {
      arrow.active = false;
      arrow.exploded = true;
      arrow.explodeX = Math.max(0, Math.min(WORLD_W, arrow.x));
      arrow.explodeY = Math.max(0, Math.min(GROUND_Y, arrow.y));
      arrow.explodeTime = this.state.elapsed;
      arrow.hitTarget = 'out_of_bounds';
      return;
    }

    // Right sandstone wall bounce (x >= RIGHT_WALL_X, y >= 220)
    if (arrow.x >= RIGHT_WALL_X && arrow.y >= 220 && arrow.y < GROUND_Y) {
      arrow.x = RIGHT_WALL_X - 2;
      if (arrow.bouncesLeft > 0) {
        arrow.bouncesLeft -= 1;
        arrow.bouncesUsed += 1;
        arrow.vx = -Math.abs(arrow.vx) * 0.86;
        arrow.vy *= 0.92;
        this.addFloatingText(RIGHT_WALL_X - 36, arrow.y - 16, 'カキィン!!', '#fde047', 24);
      } else {
        this.explodeArrow(arrow);
      }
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
        this.addFloatingText(Math.max(50, Math.min(WORLD_W - 50, arrow.x)), GROUND_Y - 36, 'ビヨォン!!', '#67e8f9', 24);
      } else if (arrow.x < 30 && arrow.x >= -1550) {
        this.explodeOnOffscreenAlly(arrow);
      } else {
        this.explodeArrow(arrow);
      }
    }
  }

  private explodeOnOffscreenAlly(arrow: ArrowEntity) {
    const s = this.state;
    arrow.active = false;
    arrow.exploded = true;
    arrow.explodeX = 12;
    arrow.explodeY = Math.min(GROUND_Y - 40, arrow.y);
    arrow.explodeTime = s.elapsed;
    arrow.hitTarget = 'ally';
    arrow.damageDealtAlly = 90;
    s.screenShake = 18;
    s.comicFlash = 0.28;
    s.allyHp = 0;
    if (s.allyAlive) {
      s.allyAlive = false;
      s.allySpeech = 'ギャアアア!! 俺は敵じゃねえぞ!!';
      this.pushKillFeed('ソーヴァ(自分)', '味方(ブチギレ)', true, false);
    }
  }

  private calcBlastDamage(ax: number, ay: number, tx: number, ty: number): number {
    const dist = Math.hypot(ax - tx, (ay - ty) * 0.52);
    if (dist > SHOCK_BLAST_RADIUS) return 0;
    if (dist <= 90) return SHOCK_MAX_DAMAGE;
    const t = (dist - 90) / (SHOCK_BLAST_RADIUS - 90);
    return Math.round(SHOCK_MAX_DAMAGE * (1 - t * 0.55));
  }

  private explodeArrow(arrow: ArrowEntity) {
    const s = this.state;

    arrow.active = false;
    arrow.exploded = true;
    arrow.explodeX = arrow.x;
    arrow.explodeY = arrow.y;
    arrow.explodeTime = s.elapsed;
    s.screenShake = Math.max(s.screenShake, 17);
    s.comicFlash = 0.28;
    this.spawnDustBurst(arrow.x, arrow.y, 12, '#7dd3fc');
    this.addFloatingText(
      Math.max(70, Math.min(WORLD_W - 70, arrow.x)),
      arrow.y - 54,
      'ドゴォォン!!',
      '#38bdf8',
      30
    );

    // 1. Brimstone hit
    if (s.brimAlive && s.brimState !== 'waiting') {
      const dmg = this.calcBlastDamage(arrow.x, arrow.y, s.brimX, GROUND_Y - 105);
      if (dmg > 0) {
        arrow.damageDealtBrim = dmg;
        s.brimHp = Math.max(0, s.brimHp - dmg);
        arrow.hitTarget = 'brim';
        this.addFloatingText(s.brimX, GROUND_Y - 245, `アッツ!! -${dmg}`, '#ff4655', 28);
        if (s.brimHp <= 0) {
          s.brimAlive = false;
          s.brimState = 'dead';
          s.spikeExploded = true;
          s.brimSpeech = 'ぐわぁぁ!! ワシのヒゲがァァ!!';
          this.triggerRagdoll(s.brimRagdoll, 1);
          this.spawnDustBurst(s.brimX, GROUND_Y - 80, 14, '#334155');
          this.pushKillFeed('ソーヴァ(自分)', 'ブリムストーン', false, false);
        } else {
          s.brimSpeech = '痛ぇな小僧!! だがまだ耐えるわい!!';
        }
      }
    }

    // 2. Sova self-shock!
    if (s.sovaAlive) {
      const dmg = this.calcBlastDamage(arrow.x, arrow.y, s.sovaX, GROUND_Y - 105);
      if (dmg > 0) {
        arrow.damageDealtSelf = dmg;
        s.sovaHp = Math.max(0, s.sovaHp - dmg);
        if (arrow.hitTarget === 'none') arrow.hitTarget = 'self';
        this.addFloatingText(
          Math.max(80, s.sovaX),
          GROUND_Y - 255,
          `自爆 -${dmg}!!`,
          '#fb923c',
          28
        );
        if (s.sovaHp <= 0) {
          s.sovaAlive = false;
          s.sovaSpeech = 'あっ…1発目が降ってきたァァ!!';
          this.triggerRagdoll(s.sovaRagdoll, -1);
          this.spawnDustBurst(s.sovaX, GROUND_Y - 80, 14, '#334155');
          this.pushKillFeed('ソーヴァ(自分)', 'ソーヴァ(自爆)', false, true);
        } else {
          s.sovaSpeech = 'あちっ!! 自分の矢かすった!!';
        }
      }
    }

    // 3. Left-edge explosion hits Ally waiting just offscreen left!
    if (s.allyAlive && arrow.x < 42) {
      arrow.damageDealtAlly = 90;
      if (arrow.hitTarget === 'none') arrow.hitTarget = 'ally';
      s.allyHp = 0;
      s.allyAlive = false;
      s.allySpeech = 'ギャアアア!! 俺は敵じゃねえぞ!!';
      this.pushKillFeed('ソーヴァ(自分)', '味方(ブチギレ)', true, false);
    }

    if (arrow.hitTarget === 'none') {
      const distSpike = Math.hypot(arrow.x - SPIKE_X, arrow.y - GROUND_Y);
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
      if (!s.spikeDefused) {
        outcome = 'too_early_empty';
      } else if (spikeArrow.explodeTime < s.watchStartElapsed + 1.5) {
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
