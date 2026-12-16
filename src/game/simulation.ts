import { CutInType, WeaponIconType } from './artwork';
import {
  ALLY_BRAWL_SHOUTS,
  ALLY_SPRAY_SHOUTS,
  BRAWL_KILL_TIMELINE,
  BRIM_DEFUSE_SHOUTS,
  BRIM_ENTER_TIME,
  BRIM_MAX_WAIT_TIME,
  CHARGE_TIER_SPEEDS,
  DEFUSE_DURATION,
  ENEMY_BRAWL_SHOUTS,
  GRAVITY,
  GROUND_BOUNCE_RESTITUTION,
  GROUND_Y,
  LEFT_WALL_X,
  PLANT_QUOTES,
  RIGHT_WALL_X,
  SHOCK_BLAST_RADIUS,
  SHOCK_MAX_DAMAGE,
  SPIKE_X,
  WALL_TOP_Y,
  WORLD_W,
} from './stages';
import {
  ArrowEntity,
  BounceCount,
  ChargeTier,
  FlyingProp,
  KillFeedEntry,
  OutcomeId,
  RagdollState,
  SimState,
  SparkParticle,
} from './types';

const SAVE_KEY = 'sova_shock_dart_save_v6';

interface SavedProgress {
  discoveredOutcomes: OutcomeId[];
  wins: number;
  attempts: number;
}

function createRagdoll(): RagdollState {
  return { active: false, vx: 0, vy: 0, rot: 0, vrot: 0, offsetY: 0 };
}

function createFlyingProp(): FlyingProp {
  return { active: false, x: 0, y: 0, vx: 0, vy: 0, rot: 0, vrot: 0, hangTimer: 0 };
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
  private nextShoutId = 1;
  private resultDelayTimer = 0;
  private dustTimer = 0;
  private brawlKillIndex = 0;
  private shoutTimer = 0;
  private nextShoutTeam: 'ally' | 'enemy' = 'ally';
  private sprayTimer = 0;
  private brimTauntTimer = 0;
  private smokeWaitTimer = 0;
  private brimTauntCutInShown = false;
  private charredSmokeTimer = 0;

  constructor() {
    const saved = this.loadSave();
    this.state = this.createInitialState(saved);
  }

  private loadSave(): SavedProgress {
    try {
      const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem('sova_shock_dart_save_v5');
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

      allyAliveCount: 5,
      enemyAliveCount: 5,
      shouts: [],
      tracers: [],

      smokeActive: false,
      smokeRadius: 0,
      smokeMaxRadius: 175,
      smokeShockTimer: 0,
      smokeAlpha: 1,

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

      coverX: WORLD_W + 90,
      coverY: GROUND_Y,
      coverAlive: true,
      coverState: 'waiting',
      coverRagdoll: createRagdoll(),
      coverSpeech: '',

      cutIn: null,

      hitstopTimer: 0,
      impactFrameTimer: 0,
      slowMoTimer: 0,
      perfectSyncTimer: 0,
      sparks: [],
      edgeFlashes: [],
      scorchMarks: [],
      shockwaves: [],
      beretProp: createFlyingProp(),
      flyingAlly: createFlyingProp(),
      brimCharred: false,
      brimSprayActive: false,
      brimSprayAlpha: 0,
      flashbangAlpha: 0,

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
    this.brawlKillIndex = 0;
    this.shoutTimer = 0.25;
    this.nextShoutTeam = 'ally';
    this.sprayTimer = 0;
    this.brimTauntTimer = 0;
    this.smokeWaitTimer = 0;
    this.brimTauntCutInShown = false;
    this.charredSmokeTimer = 0;
  }

  private triggerCutIn(type: CutInType, text: string, duration = 1.45) {
    this.state.cutIn = { type, text, timer: 0, duration };
  }

  private spawnSparks(
    x: number,
    y: number,
    count: number,
    color: string,
    speed = 240,
    kind: SparkParticle['kind'] = 'spark'
  ) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.85);
      this.state.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - (kind === 'star' ? 120 : 60),
        size: kind === 'star' ? 8 + Math.random() * 7 : 3 + Math.random() * 4,
        life: 0,
        maxLife: kind === 'star' ? 0.9 + Math.random() * 0.45 : 0.35 + Math.random() * 0.35,
        color,
        gravity: kind === 'star' ? 280 : 620,
        rot: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 14,
        kind,
      });
    }
  }

  private spawnShell(side: 'left' | 'right', y: number) {
    const isLeft = side === 'left';
    this.state.sparks.push({
      x: isLeft ? 8 : WORLD_W - 8,
      y,
      vx: (isLeft ? 1 : -1) * (80 + Math.random() * 140),
      vy: -140 - Math.random() * 140,
      size: 6,
      life: 0,
      maxLife: 1.15,
      color: '#facc15',
      gravity: 740,
      rot: Math.random() * Math.PI * 2,
      spin: (isLeft ? 1 : -1) * (14 + Math.random() * 10),
      kind: 'shell',
    });
  }

  private spawnEdgeFlash(side: 'left' | 'right', y: number, color: string, radius = 78) {
    this.state.edgeFlashes.push({
      side,
      y,
      color,
      life: 0,
      maxLife: 0.18,
      radius,
    });
  }

  private spawnShockwave(x: number, y: number, maxRadius: number, color: string) {
    this.state.shockwaves.push({
      x,
      y,
      radius: 10,
      maxRadius,
      color,
      life: 0,
      maxLife: 0.48,
    });
  }

  private triggerKillImpact(isPerfectSync = false) {
    const s = this.state;
    s.hitstopTimer = isPerfectSync ? 0.16 : 0.12;
    s.impactFrameTimer = isPerfectSync ? 0.11 : 0.08;
    s.slowMoTimer = isPerfectSync ? 1.1 : 0.85;
    s.screenShake = Math.max(s.screenShake, isPerfectSync ? 30 : 24);
    s.comicFlash = 0.55;
    if (isPerfectSync) {
      s.perfectSyncTimer = 2.6;
    }
  }

  private updateFlyingProp(p: FlyingProp, dt: number) {
    if (!p.active) return;
    if (p.hangTimer > 0) {
      p.hangTimer -= dt;
      p.rot += p.vrot * 0.25 * dt;
      return;
    }
    p.vy += 860 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vrot * dt;
    if (p.y >= GROUND_Y - 10) {
      p.y = GROUND_Y - 10;
      if (Math.abs(p.vy) > 120) {
        p.vy = -p.vy * 0.42;
        p.vx *= 0.72;
        p.vrot *= 0.6;
      } else {
        p.vy = 0;
        p.vx *= 0.84;
        p.vrot *= 0.7;
      }
    }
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
      s.comicFlash = 0.24;
      this.brawlKillIndex = 0;
      this.shoutTimer = 0.2;
      this.nextShoutTeam = 'ally';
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
      // Immediately start faster Shot #2!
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
      this.triggerCutIn('sova_smug', '計算通り!! (ニチャァ)', 1.35);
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
    // Scale horizontal drift cleanly for a 540px vertical screen while preserving angled wall-bounce fun!
    const deltaFromUp = angleDeg - 90;
    const horizScale = Math.abs(deltaFromUp) <= 4 ? 0.14 : 0.45;
    arrow.vx = Math.cos(rad) * speed * horizScale;
    arrow.vy = -Math.sin(rad) * speed;
    arrow.bouncesLeft = bounces;
    arrow.bouncesUsed = 0;
    arrow.trail = [{ x: arrow.x, y: arrow.y }];
    s.comicFlash = chargeTier === 3 ? 0.36 : 0.22;
    s.screenShake = Math.max(s.screenShake, chargeTier === 3 ? 10 : 5);
    const sparkColor = arrow.index === 1 ? '#38bdf8' : '#facc15';
    this.spawnSparks(arrow.x, arrow.y, chargeTier === 3 ? 14 : 7, sparkColor, 260);
    this.spawnShockwave(arrow.x, arrow.y, chargeTier === 3 ? 88 : 54, sparkColor);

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

  private spawnShout(text: string, team: 'ally' | 'enemy', y?: number) {
    this.state.shouts.push({
      id: this.nextShoutId++,
      text,
      team,
      y: y ?? 410 + Math.random() * 195,
      life: 0,
      maxLife: 1.55,
    });
    if (this.state.shouts.length > 7) this.state.shouts.shift();
  }

  private spawnTracer(x1: number, y1: number, x2: number, y2: number, color = '#fde047') {
    this.state.tracers.push({ x1, y1, x2, y2, color, life: 0, maxLife: 0.16 });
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

  private pushKillFeed(
    killer: string,
    killerTeam: 'ally' | 'enemy',
    victim: string,
    victimTeam: 'ally' | 'enemy',
    weapon: WeaponIconType = 'vandal',
    isHeadshot = false,
    isTeamKill = false,
    isSelf = false
  ) {
    const entry: KillFeedEntry = {
      id: this.nextKillId++,
      killer,
      killerTeam,
      victim,
      victimTeam,
      weapon,
      isHeadshot,
      isTeamKill,
      isSelf,
      time: this.state.elapsed,
    };
    this.state.killFeed.unshift(entry);
    if (this.state.killFeed.length > 5) this.state.killFeed.pop();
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
    const rawDt = Math.min(dt, 0.05);
    const s = this.state;

    // Real-time impact / hitstop / flash / banner timers (run at real wall speed!)
    if (s.impactFrameTimer > 0) {
      s.impactFrameTimer = Math.max(0, s.impactFrameTimer - rawDt);
    }
    if (s.hitstopTimer > 0) {
      s.hitstopTimer = Math.max(0, s.hitstopTimer - rawDt);
      if (s.screenShake > 0) s.screenShake = Math.max(0, s.screenShake - rawDt * 18);
      return; // Freeze world physics on exact impact frame for anime punch!
    }

    let timeScale = 1.0;
    if (s.slowMoTimer > 0) {
      s.slowMoTimer = Math.max(0, s.slowMoTimer - rawDt);
      timeScale = 0.3;
    }
    const clampedDt = rawDt * timeScale;

    if (s.screenShake > 0) s.screenShake = Math.max(0, s.screenShake - rawDt * 28);
    if (s.comicFlash > 0) s.comicFlash = Math.max(0, s.comicFlash - rawDt * 1.4);
    if (s.brimMuzzleFlash > 0) s.brimMuzzleFlash = Math.max(0, s.brimMuzzleFlash - rawDt * 3.5);
    if (s.flashbangAlpha > 0) s.flashbangAlpha = Math.max(0, s.flashbangAlpha - rawDt * 1.8);
    if (s.perfectSyncTimer > 0) s.perfectSyncTimer = Math.max(0, s.perfectSyncTimer - rawDt);
    if (s.brimSprayActive && s.brimSprayAlpha < 1) {
      s.brimSprayAlpha = Math.min(1, s.brimSprayAlpha + rawDt * 3.2);
    }

    if (s.cutIn) {
      s.cutIn.timer += rawDt;
      if (s.cutIn.timer >= s.cutIn.duration) {
        s.cutIn = null;
      }
    }

    // Update smoke bloom expansion & Shock Dart electric dispersion!
    if (s.smokeActive) {
      if (s.smokeShockTimer > 0) {
        s.smokeShockTimer = Math.max(0, s.smokeShockTimer - rawDt);
        s.smokeRadius += 120 * rawDt;
        s.smokeAlpha = Math.max(0, s.smokeShockTimer / 0.75);
        if (s.smokeShockTimer <= 0) {
          s.smokeActive = false;
        }
      } else if (s.smokeRadius < s.smokeMaxRadius) {
        s.smokeRadius = Math.min(s.smokeMaxRadius, s.smokeRadius + 420 * clampedDt);
      }
    }

    // Brimstone charred soot & sweating panic particles when he survives 1 Shock Dart!
    if (s.brimCharred && s.brimAlive && s.phase !== 'result') {
      this.charredSmokeTimer -= rawDt;
      if (this.charredSmokeTimer <= 0) {
        this.charredSmokeTimer = 0.16;
        this.state.dustPuffs.push({
          x: s.brimX + (Math.random() - 0.5) * 44,
          y: GROUND_Y - 150 - Math.random() * 40,
          vx: (Math.random() - 0.5) * 28,
          vy: -55 - Math.random() * 40,
          size: 8 + Math.random() * 10,
          life: 0,
          maxLife: 0.7,
          color: '#334155',
        });
        // Comical anime sweat drop flying off his forehead!
        this.state.sparks.push({
          x: s.brimX - 24,
          y: GROUND_Y - 170,
          vx: -55 - Math.random() * 45,
          vy: -130 - Math.random() * 55,
          size: 5.5,
          life: 0,
          maxLife: 0.55,
          color: '#38bdf8',
          gravity: 540,
          kind: 'sweat',
        });
      }
    }

    // Update shouts, tracers, floating texts, dust, sparks, edge flashes, shockwaves, flying props
    for (let i = s.shouts.length - 1; i >= 0; i--) {
      s.shouts[i].life += rawDt;
      s.shouts[i].y -= 14 * rawDt;
      if (s.shouts[i].life >= s.shouts[i].maxLife) s.shouts.splice(i, 1);
    }
    for (let i = s.tracers.length - 1; i >= 0; i--) {
      s.tracers[i].life += rawDt;
      if (s.tracers[i].life >= s.tracers[i].maxLife) s.tracers.splice(i, 1);
    }
    for (let i = s.floatingTexts.length - 1; i >= 0; i--) {
      const ft = s.floatingTexts[i];
      ft.life += rawDt;
      ft.y -= 32 * rawDt;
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
    for (let i = s.sparks.length - 1; i >= 0; i--) {
      const sp = s.sparks[i];
      sp.life += clampedDt;
      sp.vy += sp.gravity * clampedDt;
      sp.x += sp.vx * clampedDt;
      sp.y += sp.vy * clampedDt;
      if (sp.spin) sp.rot = (sp.rot || 0) + sp.spin * clampedDt;
      if (sp.kind === 'shell' && sp.y >= GROUND_Y - 2) {
        sp.y = GROUND_Y - 2;
        sp.vy = -Math.abs(sp.vy) * 0.45;
        sp.vx *= 0.72;
      }
      if (sp.life >= sp.maxLife) s.sparks.splice(i, 1);
    }
    for (let i = s.edgeFlashes.length - 1; i >= 0; i--) {
      s.edgeFlashes[i].life += rawDt;
      if (s.edgeFlashes[i].life >= s.edgeFlashes[i].maxLife) s.edgeFlashes.splice(i, 1);
    }
    for (let i = s.shockwaves.length - 1; i >= 0; i--) {
      const sw = s.shockwaves[i];
      sw.life += rawDt;
      sw.radius = sw.maxRadius * Math.min(1, sw.life / sw.maxLife);
      if (sw.life >= sw.maxLife) s.shockwaves.splice(i, 1);
    }

    this.updateFlyingProp(s.beretProp, clampedDt);
    this.updateFlyingProp(s.flyingAlly, clampedDt);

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
    this.updateRagdoll(
      s.coverRagdoll,
      (dx) => {
        s.coverX = Math.max(-120, Math.min(WORLD_W + 200, s.coverX + dx));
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

    // 2a. Offscreen 5v5 -> 3v1 Brawl! (Blue & Red alternating yells + Kill Feed!)
    while (
      this.brawlKillIndex < BRAWL_KILL_TIMELINE.length &&
      s.elapsed >= BRAWL_KILL_TIMELINE[this.brawlKillIndex].time
    ) {
      const k = BRAWL_KILL_TIMELINE[this.brawlKillIndex++];
      this.pushKillFeed(k.killer, k.killerTeam, k.victim, k.victimTeam, k.weapon, k.isHeadshot);
      if (k.victimTeam === 'ally') {
        s.allyAliveCount = Math.max(1, s.allyAliveCount - 1);
      } else {
        s.enemyAliveCount = Math.max(1, s.enemyAliveCount - 1);
      }
      // Gunfire tracer + edge muzzle flash + brass shell casings + occasional flashbang glare!
      const y = 520 + Math.random() * 140;
      if (k.killerTeam === 'ally') {
        this.spawnTracer(0, y, 220 + Math.random() * 180, y + (Math.random() - 0.5) * 40, '#60a5fa');
        this.spawnEdgeFlash('left', y, '#38bdf8', 92);
        this.spawnShell('left', y);
        this.spawnShell('left', y + 12);
      } else {
        this.spawnTracer(WORLD_W, y, 160 + Math.random() * 180, y + (Math.random() - 0.5) * 40, '#f87171');
        this.spawnEdgeFlash('right', y, '#ff4655', 92);
        this.spawnShell('right', y);
        this.spawnShell('right', y + 12);
      }
      if (Math.random() < 0.45) {
        s.flashbangAlpha = 0.26;
      }
    }

    // Alternating offscreen voices while the 5v5 brawl is happening (until 3v1 at ~11s)
    if (s.elapsed < BRIM_ENTER_TIME && s.brimState === 'waiting') {
      this.shoutTimer -= clampedDt;
      if (this.shoutTimer <= 0) {
        this.shoutTimer = 0.95 + Math.random() * 0.45;
        if (this.nextShoutTeam === 'ally') {
          const line = ALLY_BRAWL_SHOUTS[Math.floor(Math.random() * ALLY_BRAWL_SHOUTS.length)];
          this.spawnShout(line, 'ally');
          this.spawnEdgeFlash('left', 540 + Math.random() * 110, '#60a5fa', 55);
          this.spawnShell('left', 560 + Math.random() * 90);
          this.nextShoutTeam = 'enemy';
        } else {
          const line = ENEMY_BRAWL_SHOUTS[Math.floor(Math.random() * ENEMY_BRAWL_SHOUTS.length)];
          this.spawnShout(line, 'enemy');
          this.spawnEdgeFlash('right', 540 + Math.random() * 110, '#fb7185', 55);
          this.spawnShell('right', 560 + Math.random() * 90);
          this.nextShoutTeam = 'ally';
        }
      }
    }

    // 2b. Meter oscillations (tuned so 1st=2bounce FULL & 2nd=1bounce FULL feel super good!)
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
      s.oscAngleDeg += s.oscAngleDir * 100 * clampedDt;
      if (s.oscAngleDeg >= 152) {
        s.oscAngleDeg = 152;
        s.oscAngleDir = -1;
      } else if (s.oscAngleDeg <= 28) {
        s.oscAngleDeg = 28;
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
      s.oscBounce += s.oscBounceDir * 1.65 * clampedDt;
      if (s.oscBounce >= 1) {
        s.oscBounce = 1;
        s.oscBounceDir = -1;
      } else if (s.oscBounce <= 0) {
        s.oscBounce = 0;
        s.oscBounceDir = 1;
      }
    } else if (s.phase === 'aim2') {
      s.oscAngleDeg += s.oscAngleDir * 165 * clampedDt;
      if (s.oscAngleDeg >= 152) {
        s.oscAngleDeg = 152;
        s.oscAngleDir = -1;
      } else if (s.oscAngleDeg <= 28) {
        s.oscAngleDeg = 28;
        s.oscAngleDir = 1;
      }
    } else if (s.phase === 'charge2') {
      s.oscCharge += s.oscChargeDir * 1.65 * clampedDt;
      if (s.oscCharge >= 1) {
        s.oscCharge = 1;
        s.oscChargeDir = -1;
      } else if (s.oscCharge <= 0) {
        s.oscCharge = 0;
        s.oscChargeDir = 1;
      }
    }

    // 3. Sova dashes offscreen left after Shot #2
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

    // 4. Brimstone entry -> Smoke on Spike -> Defuse + Ally Offscreen Spray!
    // - Once 5v5 settles into 3v1 (t >= BRIM_ENTER_TIME = 11.2s) AND Sova already retreated -> Brim enters!
    // - If Sova waits WAY too long (t >= BRIM_MAX_WAIT_TIME - 1.5s = 22.5s) -> Brim barges in & shoots Sova!
    const defuseSpotX = SPIKE_X + 56;
    const readyForBrim =
      (s.phase === 'watch' && s.elapsed >= BRIM_ENTER_TIME) ||
      s.elapsed >= s.brimLimitTime - 1.5;

    if (s.brimAlive) {
      if (s.brimState === 'waiting' && readyForBrim) {
        s.brimState = 'running';
        s.brimSpeech = 'モク炊いて解除するぞ!! カバー頼む!!';
      }

      if (s.brimState === 'running') {
        s.brimX -= 255 * clampedDt;

        const sovaStillOnSite = s.sovaAlive && s.phase !== 'watch' && s.sovaX > 80;
        if (sovaStillOnSite && s.brimX <= SPIKE_X + 175) {
          s.brimState = 'shooting_sova';
          s.brimMuzzleFlash = 1.0;
          s.brimSpeech = 'いつまで空見上げとるんじゃゴルァ!! ズドン!!';
          s.sovaAlive = false;
          s.sovaHp = 0;
          s.allyAliveCount = Math.max(0, s.allyAliveCount - 1);
          s.sovaSpeech = 'ギャアアア!! まだ狙ってたのに!!';
          s.screenShake = 18;
          s.comicFlash = 0.35;
          this.triggerRagdoll(s.sovaRagdoll, -1);
          this.spawnDustBurst(s.sovaX, GROUND_Y - 100, 12, '#ff4655');
          this.addFloatingText(s.sovaX, GROUND_Y - 250, 'ズドォォン!! 蜂の巣!!', '#ff4655', 28);
          this.pushKillFeed('ブリムストーン', 'enemy', 'ソーヴァ', 'ally', 'phantom', true);
          this.triggerCutIn('sova_shock', 'まだ狙ってたのにィィ!!', 1.6);
          s.phase = 'watch';
        } else if (s.brimX <= defuseSpotX) {
          s.brimX = defuseSpotX;
          s.brimState = 'smoking';
          this.smokeWaitTimer = 0.45;
          s.smokeActive = true;
          s.smokeRadius = 15;
          s.brimSpeech = 'スモーク投下!! (モワァァ)';
          this.addFloatingText(SPIKE_X, GROUND_Y - 220, 'モク投下!!', '#fb923c', 26);

          // Surviving enemy teammate (Reyna) rushes in right after smoke drops to cover Brimstone!
          if (s.coverState === 'waiting' && s.coverAlive) {
            s.coverState = 'rushing';
            s.coverX = WORLD_W + 65;
            s.coverSpeech = 'ブリム任せろ!! カバーするわ!!';
          }
        }
      } else if (s.brimState === 'smoking') {
        this.smokeWaitTimer -= clampedDt;
        if (this.smokeWaitTimer <= 0) {
          s.brimState = 'defusing';
          s.brimSpeech = '当たるかゴルァ!!';
          this.sprayTimer = 0.25;
          this.brimTauntTimer = 1.65;
        }
      } else if (s.brimState === 'defusing') {
        s.defuseProgress = Math.min(1, s.defuseProgress + clampedDt / DEFUSE_DURATION);

        // Allies offscreen left wildly spraying bullets — deliberately MISSING Brimstone inside the smoke!
        // (Half fly high above Brimstone's crouching head, half stop short before the smoke!)
        if (s.allyAlive && s.coverState !== 'rushing') {
          this.sprayTimer -= clampedDt;
          if (this.sprayTimer <= 0) {
            this.sprayTimer = 0.34 + Math.random() * 0.24;
            if (Math.random() < 0.52) {
              // Whiffed HIGH over Brimstone's head!
              const sy = 500 + Math.random() * 45;
              this.spawnTracer(0, sy, 380 + Math.random() * 145, 445 + Math.random() * 65, '#fde047');
              this.spawnEdgeFlash('left', sy, '#fde047', 60);
              this.spawnShell('left', sy);
            } else {
              // Whiffed SHORT onto the ground in front of the smoke!
              const sy = 615 + Math.random() * 65;
              const tx = 110 + Math.random() * 88;
              const ty = 675 + Math.random() * 65;
              this.spawnTracer(0, sy, tx, ty, '#fde047');
              this.spawnEdgeFlash('left', sy, '#fde047', 60);
              this.spawnShell('left', sy);
              this.spawnSparks(tx, ty, 3, '#fde047', 130);
            }
            if (Math.random() < 0.45) {
              const shout = ALLY_SPRAY_SHOUTS[Math.floor(Math.random() * ALLY_SPRAY_SHOUTS.length)];
              this.spawnShout(shout, 'ally', 450 + Math.random() * 140);
            }
          }
        }

        // Brimstone taunting from inside the semicircular smoke dome while defusing!
        this.brimTauntTimer -= clampedDt;
        if (this.brimTauntTimer <= 0) {
          this.brimTauntTimer = 1.55;
          const line = BRIM_DEFUSE_SHOUTS[Math.floor(Math.random() * BRIM_DEFUSE_SHOUTS.length)];
          s.brimSpeech = line;
          this.spawnShout(line, 'enemy', 430 + Math.random() * 110);
          if (!this.brimTauntCutInShown) {
            this.brimTauntCutInShown = true;
            this.triggerCutIn('brim_taunt', '当たるかゴルァ!! (ニヤッ)', 1.45);
          }
        }

        if (s.defuseProgress >= 1) {
          s.spikeDefused = true;
          s.brimState = 'celebrating';
          s.brimSprayActive = true;
          s.brimSprayAlpha = 0.1;
          s.brimSpeech = '解除完了じゃゴルァ!! 屈伸シュッシュッ!!';
          this.spawnDustBurst(SPIKE_X + 20, GROUND_Y - 120, 10, '#38bdf8');
          this.addFloatingText(SPIKE_X, GROUND_Y - 260, '解除されたァァ!!', '#ff4655', 30);
        }
      }
    }

    // 4b. Surviving Enemy Cover (Reyna) rushes in after smoke -> gets sprayed down by Allies -> 3v1!
    if (s.coverState === 'rushing' && s.coverAlive) {
      s.coverX -= 275 * clampedDt;
      if (s.coverX <= SPIKE_X + 185) {
        s.coverAlive = false;
        s.coverState = 'dead';
        s.enemyAliveCount = Math.max(s.brimAlive ? 1 : 0, s.enemyAliveCount - 1);
        s.coverSpeech = 'ギャァァ!! カバー失敗!!';
        s.screenShake = Math.max(s.screenShake, 10);
        this.triggerRagdoll(s.coverRagdoll, 1);
        this.spawnDustBurst(s.coverX, GROUND_Y - 110, 10, '#d946ef');
        // High burst of ally bullets hitting Reyna (NOT Brimstone!)
        this.spawnTracer(0, 560, s.coverX, GROUND_Y - 145, '#fde047');
        this.spawnTracer(0, 585, s.coverX + 8, GROUND_Y - 120, '#fde047');
        this.spawnTracer(0, 540, s.coverX - 6, GROUND_Y - 165, '#38bdf8');
        this.addFloatingText(s.coverX, GROUND_Y - 245, 'カバー即死!!', '#e879f9', 26);
        this.pushKillFeed('セージ', 'ally', 'レイナ', 'enemy', 'vandal', true);
        this.spawnShout('ゴルァ当たれゴルァ!! カバー潰したぞ!!', 'ally', 480);
        this.triggerCutIn('ally_rage', 'ゴルァ当たれゴルァ!!', 1.4);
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

    // 6. Round completion check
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
      (!s.sovaAlive && bothArrowsSettled);

    if (roundOver) {
      this.resultDelayTimer += rawDt;
      const waitGoal = brimKilled && !bothArrowsSettled ? 2.1 : brimKilled ? 1.85 : 1.35;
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
      if (arrow.trail.length > 320) arrow.trail.shift();
    }

    if (arrow.x < -1600 || arrow.x > WORLD_W + 1600 || arrow.y < -5500) {
      arrow.active = false;
      arrow.exploded = true;
      arrow.explodeX = Math.max(0, Math.min(WORLD_W, arrow.x));
      arrow.explodeY = Math.max(0, Math.min(GROUND_Y, arrow.y));
      arrow.explodeTime = this.state.elapsed;
      arrow.hitTarget = 'out_of_bounds';
      return;
    }

    // High offscreen RIGHT bounce wall (prevents arrows from flying off into space!)
    if (arrow.x >= RIGHT_WALL_X && arrow.y >= WALL_TOP_Y && arrow.y < GROUND_Y) {
      arrow.x = RIGHT_WALL_X - 2;
      if (arrow.bouncesLeft > 0) {
        arrow.bouncesLeft -= 1;
        arrow.bouncesUsed += 1;
        arrow.vx = -Math.abs(arrow.vx) * 0.86;
        arrow.vy *= 0.94;
        const clampedY = Math.max(130, Math.min(GROUND_Y - 40, arrow.y));
        this.spawnSparks(WORLD_W - 6, clampedY, 9, '#fde047', 210);
        this.spawnShockwave(WORLD_W - 6, clampedY, 56, '#fde047');
        this.addFloatingText(WORLD_W - 64, clampedY, 'カキィン!! (右壁)', '#fde047', 22);
      } else {
        this.explodeArrow(arrow);
      }
      return;
    }

    // High offscreen LEFT bounce wall (prevents arrows from flying off into space!)
    if (arrow.x <= LEFT_WALL_X && arrow.y >= WALL_TOP_Y && arrow.y < GROUND_Y) {
      arrow.x = LEFT_WALL_X + 2;
      if (arrow.bouncesLeft > 0) {
        arrow.bouncesLeft -= 1;
        arrow.bouncesUsed += 1;
        arrow.vx = Math.abs(arrow.vx) * 0.86;
        arrow.vy *= 0.94;
        const clampedY = Math.max(130, Math.min(GROUND_Y - 40, arrow.y));
        this.spawnSparks(6, clampedY, 9, '#fde047', 210);
        this.spawnShockwave(6, clampedY, 56, '#fde047');
        this.addFloatingText(64, clampedY, 'カキィン!! (左壁)', '#fde047', 22);
      } else if (arrow.y >= 380) {
        this.explodeOnOffscreenAlly(arrow);
      } else {
        this.explodeArrow(arrow);
      }
      return;
    }

    // Ground bounce (0.72 restitution tuned for 2-bounce FULL + 1-bounce FULL sync!)
    if (arrow.y >= GROUND_Y) {
      arrow.y = GROUND_Y - 1;
      if (arrow.bouncesLeft > 0) {
        arrow.bouncesLeft -= 1;
        arrow.bouncesUsed += 1;
        arrow.vy = -Math.abs(arrow.vy) * GROUND_BOUNCE_RESTITUTION;
        arrow.vx *= 0.86;
        const bx = Math.max(60, Math.min(WORLD_W - 60, arrow.x));
        this.spawnSparks(arrow.x, GROUND_Y - 4, 10, '#38bdf8', 210);
        this.spawnShockwave(arrow.x, GROUND_Y - 2, 58, '#38bdf8');
        this.addFloatingText(bx, GROUND_Y - 36, `ビヨォン!! (残${arrow.bouncesLeft})`, '#67e8f9', 22);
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
      s.allyAliveCount = Math.max(0, s.allyAliveCount - 1);
      s.allySpeech = 'ギャアアア!! 俺は敵じゃねえぞゴルァ!!';
      // Offscreen ally gets blasted flying across the screen from the left!
      s.flyingAlly = {
        active: true,
        x: -36,
        y: GROUND_Y - 120,
        vx: 380,
        vy: -560,
        rot: 0,
        vrot: 11,
        hangTimer: 0,
      };
      this.spawnSparks(18, GROUND_Y - 80, 18, '#38bdf8', 320);
      this.spawnShockwave(18, GROUND_Y - 80, 140, '#facc15');
      this.triggerKillImpact(false);
      this.pushKillFeed('ソーヴァ', 'ally', 'セージ', 'ally', 'shock', false, true, false);
      this.triggerCutIn('ally_tk', 'なんで俺やねんゴルァ!!', 1.6);
    }
  }

  private calcBlastDamage(ax: number, ay: number, tx: number, ty: number): number {
    const dist = Math.hypot(ax - tx, (ay - ty) * 0.52);
    if (dist > SHOCK_BLAST_RADIUS) return 0;
    if (dist <= 92) return SHOCK_MAX_DAMAGE;
    const t = (dist - 92) / (SHOCK_BLAST_RADIUS - 92);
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
    this.spawnSparks(arrow.x, arrow.y, 20, '#38bdf8', 320);
    this.spawnSparks(arrow.x, arrow.y, 10, '#facc15', 260);
    this.spawnShockwave(arrow.x, arrow.y, SHOCK_BLAST_RADIUS * 1.25, '#38bdf8');
    if (arrow.y >= GROUND_Y - 40) {
      s.scorchMarks.push({ x: arrow.x, radius: 58, alpha: 0.78 });
    }
    // Electrify & blow away Brimstone's smoke dome when hit by Shock Dart!
    if (s.smokeActive && s.smokeShockTimer <= 0 && Math.abs(arrow.x - (SPIKE_X + 26)) <= 220) {
      s.smokeShockTimer = 0.75;
      this.spawnShockwave(SPIKE_X + 26, GROUND_Y - 60, 230, '#38bdf8');
    }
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
          s.brimCharred = true;
          s.enemyAliveCount = 0;
          s.spikeExploded = true;
          s.brimSpeech = 'ぐわぁぁ!! モク焚いたのにィィ!!';
          this.triggerRagdoll(s.brimRagdoll, 1);
          // Brimstone's orange beret pops straight UP and hangs cartoon-style in mid-air!
          s.beretProp = {
            active: true,
            x: s.brimX - 8,
            y: GROUND_Y - 215,
            vx: 26,
            vy: -380,
            rot: -0.1,
            vrot: 10.5,
            hangTimer: 0.24,
          };
          this.spawnDustBurst(s.brimX, GROUND_Y - 80, 16, '#334155');
          // Check if BOTH arrows hit Brimstone in rapid sync -> PERFECT DOUBLE SHOCK!
          const other = s.arrows[arrow.index === 1 ? 1 : 0];
          const isPerfectSync =
            other.damageDealtBrim > 0 && Math.abs(arrow.explodeTime - other.explodeTime) <= 1.8;
          if (isPerfectSync) {
            this.spawnSparks(s.brimX, GROUND_Y - 120, 22, '#fde047', 380, 'star');
            this.spawnShockwave(s.brimX, GROUND_Y - 100, 290, '#fde047');
          }
          this.triggerKillImpact(isPerfectSync);
          this.pushKillFeed('ソーヴァ', 'ally', 'ブリムストーン', 'enemy', 'shock', false);
          this.triggerCutIn('brim_fried', 'ワシのヒゲがァァ!!', 1.65);
        } else {
          // 1st hit leaves Brim charred & sweating bullets while stubbornly defusing!
          s.brimCharred = true;
          s.brimSpeech = 'アッツ!! けど解除やめねぇぞゴルァ!!';
          this.spawnDustBurst(s.brimX, GROUND_Y - 130, 8, '#334155');
          this.spawnSparks(s.brimX, GROUND_Y - 130, 12, '#fde047', 240);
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
          s.allyAliveCount = Math.max(0, s.allyAliveCount - 1);
          s.sovaSpeech = 'あっ…自分の矢が降ってきたァァ!!';
          this.triggerRagdoll(s.sovaRagdoll, -1);
          this.spawnDustBurst(s.sovaX, GROUND_Y - 80, 14, '#334155');
          this.triggerKillImpact(false);
          this.pushKillFeed('ソーヴァ', 'ally', 'ソーヴァ', 'ally', 'shock', false, false, true);
          this.triggerCutIn('sova_shock', '自分の矢ァァ!! ギャアア!!', 1.6);
        } else {
          s.sovaSpeech = 'あちっ!! 自分の矢かすった!!';
        }
      }
    }

    // 3. Left edge hits Ally
    if (s.allyAlive && arrow.x < 42) {
      arrow.damageDealtAlly = 90;
      if (arrow.hitTarget === 'none') arrow.hitTarget = 'ally';
      s.allyHp = 0;
      s.allyAlive = false;
      s.allyAliveCount = Math.max(0, s.allyAliveCount - 1);
      s.allySpeech = 'ギャアアア!! 俺は敵じゃねえぞゴルァ!!';
      s.flyingAlly = {
        active: true,
        x: -36,
        y: GROUND_Y - 120,
        vx: 380,
        vy: -560,
        rot: 0,
        vrot: 11,
        hangTimer: 0,
      };
      this.triggerKillImpact(false);
      this.pushKillFeed('ソーヴァ', 'ally', 'セージ', 'ally', 'shock', false, true, false);
      this.triggerCutIn('ally_tk', 'なんで俺やねんゴルァ!!', 1.6);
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
      if (spikeArrow.explodeTime < BRIM_ENTER_TIME + 1.0) {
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
