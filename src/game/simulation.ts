import {
  CHARGE_SPEEDS,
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
  KillFeedEntry,
  OutcomeId,
  RagdollState,
  RectObstacle,
  ShotConfig,
  SimState,
  StageConfig,
} from './types';

const SAVE_KEY = 'sova_shock_dart_save_v2';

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
      const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem('sova_shock_dart_save_v1');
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

  private pickPlantQuote(): string {
    return PLANT_QUOTES[Math.floor(Math.random() * PLANT_QUOTES.length)];
  }

  private createInitialState(stageIndex: number, saved: SavedProgress): SimState {
    const st = STAGES[stageIndex];
    return {
      phase: 'planting',
      stageIndex,
      selectedShot: 1,
      shot1: { angleDeg: 82, charge: 2, bounces: 0 },
      shot2: { angleDeg: 95, charge: 1, bounces: 0 },
      shot2Delay: 1.0,
      showLastGhost: true,

      plantProgress: 0,
      plantBannerTimer: 0,
      sovaSpeech: this.pickPlantQuote(),
      allySpeech: 'おっ、ソーヴァ設置ナイス〜！',
      enemySpeech: '',

      elapsed: 0,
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

      enemyX: st.enemySpawnX,
      enemyY: GROUND_Y,
      enemyHp: 150,
      enemyMaxHp: 150,
      enemyAlive: true,
      enemyState: 'waiting',
      enemyRagdoll: createRagdoll(),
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
    if (clamped === 1) {
      this.state.shot1 = { angleDeg: 74, charge: 3, bounces: 1 };
      this.state.shot2 = { angleDeg: 86, charge: 2, bounces: 1 };
    } else if (clamped === 2) {
      this.state.shot1 = { angleDeg: 86, charge: 3, bounces: 0 };
      this.state.shot2 = { angleDeg: 84, charge: 2, bounces: 0 };
    }
  }

  public skipPlanting() {
    const s = this.state;
    if (s.phase !== 'planting') return;
    s.plantProgress = 1;
    this.completePlanting();
  }

  private completePlanting() {
    const s = this.state;
    s.spikePlanted = true;
    s.phase = 'setup';
    s.plantBannerTimer = 1.35;
    s.screenShake = 8;
    s.comicFlash = 0.35;
    s.sovaSpeech = 'よし設置完了！2発ブチ込んで逃げるぞ！';
    s.allySpeech = 'おい変なとこ撃つなよ？（フラグ）';
    this.spawnDustBurst(this.stage.spikeX, GROUND_Y, 8, '#e0f2fe');
    this.addFloatingText(this.stage.spikeX, GROUND_Y - 120, 'ガシャン!! 設置完了!!', '#38bdf8', 26);
  }

  public resetToSetup(withPlanting = true) {
    const s = this.state;
    const st = this.stage;
    const trails: Array<Array<{ x: number; y: number }>> = [];
    for (const a of s.arrows) {
      if (a.trail.length > 2) trails.push([...a.trail]);
    }
    if (trails.length > 0) {
      s.lastGhostTrails = trails;
    }

    s.phase = withPlanting ? 'planting' : 'setup';
    s.plantProgress = withPlanting ? 0 : 1;
    s.spikePlanted = !withPlanting;
    s.plantBannerTimer = 0;
    s.sovaSpeech = withPlanting ? this.pickPlantQuote() : '次こそ神ラインアップ決めるわw';
    s.allySpeech = withPlanting ? 'また設置して空撃ちすんの？w' : '頼むからこっち撃つなよ！';
    s.enemySpeech = '';

    s.elapsed = 0;
    s.sovaX = st.spikeX - 28;
    s.sovaY = GROUND_Y;
    s.sovaHp = 85;
    s.sovaAlive = true;
    s.sovaFacing = 1;
    s.sovaRunning = false;
    s.sovaRagdoll = createRagdoll();

    s.allyX = st.allyX;
    s.allyY = GROUND_Y;
    s.allyHp = 85;
    s.allyAlive = true;
    s.allyRagdoll = createRagdoll();

    s.enemyX = st.enemySpawnX;
    s.enemyY = GROUND_Y;
    s.enemyHp = 150;
    s.enemyAlive = true;
    s.enemyState = 'waiting';
    s.enemyRagdoll = createRagdoll();
    s.defuseProgress = 0;
    s.spikeDefused = false;
    s.spikeExploded = false;

    s.arrows = [this.createEmptyArrow(1), this.createEmptyArrow(2)];
    s.killFeed = [];
    s.dustPuffs = [];
    s.floatingTexts = [];
    s.screenShake = 0;
    s.comicFlash = 0;
    s.outcome = null;
    this.resultDelayTimer = 0;
  }

  public fireLineup() {
    if (this.state.phase === 'planting') {
      this.skipPlanting();
    }
    if (this.state.phase !== 'setup') return;
    const s = this.state;
    s.phase = 'playing';
    s.elapsed = 0;
    s.attempts += 1;
    s.plantBannerTimer = 0;
    this.resultDelayTimer = 0;

    this.launchArrow(s.arrows[0], s.shot1, 0);
    s.arrows[1].launchTime = s.shot2Delay;
    s.sovaSpeech = 'ショックダーツ!! (1発目)';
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
    s.comicFlash = 0.2;

    this.addFloatingText(
      arrow.x,
      arrow.y - 26,
      arrow.index === 1 ? 'バシュッ!! (#1)' : 'バシュバシュッ!! (#2)',
      arrow.index === 1 ? '#38bdf8' : '#facc15',
      22
    );
  }

  private addFloatingText(x: number, y: number, text: string, color: string, size = 20) {
    this.state.floatingTexts.push({ x, y, text, color, size, life: 0, maxLife: 1.55 });
  }

  private spawnDustBurst(x: number, y: number, count: number, color = '#f1f5f9') {
    for (let i = 0; i < count; i++) {
      this.state.dustPuffs.push({
        x: x + (Math.random() - 0.5) * 28,
        y: y - Math.random() * 14,
        vx: (Math.random() - 0.5) * 90,
        vy: -30 - Math.random() * 65,
        size: 10 + Math.random() * 14,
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
    r.vx = dirX * (160 + Math.random() * 90);
    r.vy = -390 - Math.random() * 110;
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

    if (s.screenShake > 0) s.screenShake = Math.max(0, s.screenShake - clampedDt * 28);
    if (s.comicFlash > 0) s.comicFlash = Math.max(0, s.comicFlash - clampedDt * 1.4);
    if (s.plantBannerTimer > 0) s.plantBannerTimer = Math.max(0, s.plantBannerTimer - clampedDt);

    for (let i = s.floatingTexts.length - 1; i >= 0; i--) {
      const ft = s.floatingTexts[i];
      ft.life += clampedDt;
      ft.y -= 30 * clampedDt;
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

    // Update comedic flying ragdolls even in result phase
    this.updateRagdoll(s.sovaRagdoll, (dx) => { s.sovaX = Math.max(40, Math.min(WORLD_W - 40, s.sovaX + dx)); }, clampedDt);
    this.updateRagdoll(s.allyRagdoll, (dx) => { s.allyX = Math.max(40, Math.min(WORLD_W - 40, s.allyX + dx)); }, clampedDt);
    this.updateRagdoll(s.enemyRagdoll, (dx) => { s.enemyX = Math.max(40, Math.min(WORLD_W - 40, s.enemyX + dx)); }, clampedDt);

    // Phase 0: Planting animation (Sova crouching & planting the spike!)
    if (s.phase === 'planting') {
      s.plantProgress = Math.min(1, s.plantProgress + clampedDt / 1.65);
      if (s.plantProgress >= 1) {
        this.completePlanting();
      }
      return;
    }

    if (s.phase !== 'playing') return;

    s.elapsed += clampedDt;
    const st = this.stage;

    // 1. Launch Arrow #2
    if (!s.arrows[1].launched && s.elapsed >= s.shot2Delay && s.sovaAlive) {
      this.launchArrow(s.arrows[1], s.shot2, s.elapsed);
      s.sovaSpeech = 'もういっちょ!! じゃあの!!';
    }

    // 2. Sova retreats comically to Main with cartoon dust puffs!
    const retreatStart = s.shot2Delay + 0.16;
    if (s.sovaAlive && s.elapsed >= retreatStart) {
      if (s.sovaX > st.retreatX) {
        s.sovaFacing = -1;
        s.sovaRunning = true;
        s.sovaX = Math.max(st.retreatX, s.sovaX - 315 * clampedDt);
        s.sovaSpeech = 'ｽﾀｺﾗｻｯｻ〜!! 逃げろ〜!!';
        this.dustTimer -= clampedDt;
        if (this.dustTimer <= 0) {
          this.dustTimer = 0.08;
          this.spawnDustBurst(s.sovaX + 22, GROUND_Y, 2, '#f8fafc');
        }
      } else {
        s.sovaFacing = 1;
        s.sovaRunning = false;
        s.sovaSpeech = 'ふぅ…あとは当たるのを待つだけw';
      }
    }

    // 3. Enemy sprints in and defuses with cocky lines!
    if (s.enemyAlive) {
      const defuseSpotX = st.spikeX + 46;
      if (s.enemyState === 'waiting' && s.elapsed >= st.enemyArriveDelay) {
        s.enemyState = 'running';
        s.enemySpeech = 'おい解除すんぞコラァ!!';
        this.addFloatingText(st.enemySpawnX - 60, GROUND_Y - 125, '敵がダッシュで来た!!', '#ff4655', 22);
      }
      if (s.enemyState === 'running') {
        s.enemyX -= 320 * clampedDt;
        if (s.enemyX <= defuseSpotX) {
          s.enemyX = defuseSpotX;
          s.enemyState = 'defusing';
          s.enemySpeech = 'ピーーッ…どうせ空撃ち外すっしょw';
        }
      } else if (s.enemyState === 'defusing') {
        s.defuseProgress = Math.min(1, s.defuseProgress + clampedDt / st.defuseDuration);
        if (s.defuseProgress >= 1) {
          s.spikeDefused = true;
          s.enemyState = 'celebrating';
          s.enemySpeech = '解除完了〜♪ 屈伸シュッシュッw';
          this.addFloatingText(st.spikeX, GROUND_Y - 135, '解除されたァァ!!', '#ff4655', 28);
        }
      }
    }

    // 4. Arrow sub-stepped physics
    const subSteps = 6;
    const subDt = clampedDt / subSteps;
    for (const arrow of s.arrows) {
      if (!arrow.active) continue;
      for (let step = 0; step < subSteps; step++) {
        if (!arrow.active) break;
        this.stepArrow(arrow, subDt, st);
      }
    }

    // 5. Round completion check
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
      const waitGoal = enemyKilled && !bothFinished ? 1.55 : 1.15;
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

    if (arrow.x < -120 || arrow.x > WORLD_W + 120 || arrow.y < -1400) {
      arrow.active = false;
      arrow.exploded = true;
      arrow.explodeX = Math.max(0, Math.min(WORLD_W, arrow.x));
      arrow.explodeY = Math.max(0, Math.min(GROUND_Y, arrow.y));
      arrow.explodeTime = this.state.elapsed;
      arrow.hitTarget = 'out_of_bounds';
      this.addFloatingText(
        Math.max(120, Math.min(WORLD_W - 120, arrow.x)),
        90,
        '宇宙の彼方へ…！',
        '#facc15',
        20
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
        this.addFloatingText(arrow.x, GROUND_Y - 26, 'ビヨォン!!', '#67e8f9', 22);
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
          this.addFloatingText(arrow.x, arrow.y - 18, 'カキィン!!', '#fde047', 22);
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
    const dist = Math.hypot(ax - tx, (ay - ty) * 0.65);
    if (dist > SHOCK_BLAST_RADIUS) return 0;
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
    s.screenShake = Math.max(s.screenShake, 16);
    s.comicFlash = 0.25;
    this.spawnDustBurst(arrow.x, arrow.y, 10, '#7dd3fc');
    this.addFloatingText(arrow.x, arrow.y - 44, 'ドゴォォン!!', '#38bdf8', 26);

    // 1. Enemy hit
    if (s.enemyAlive && s.enemyState !== 'waiting') {
      const dmg = this.calcBlastDamage(arrow.x, arrow.y, s.enemyX, GROUND_Y - 46);
      if (dmg > 0) {
        arrow.damageDealtEnemy = dmg;
        s.enemyHp = Math.max(0, s.enemyHp - dmg);
        arrow.hitTarget = 'enemy';
        this.addFloatingText(s.enemyX, GROUND_Y - 130, `アッツ!! -${dmg}`, '#ff4655', 24);
        if (s.enemyHp <= 0) {
          s.enemyAlive = false;
          s.enemyState = 'dead';
          s.spikeExploded = true;
          s.enemySpeech = 'ギャアアアア!! 焦げたァァ!!';
          s.sovaSpeech = '計算通り!!（適当）';
          this.triggerRagdoll(s.enemyRagdoll, 1);
          this.spawnDustBurst(s.enemyX, GROUND_Y - 40, 12, '#334155');
          this.pushKillFeed('ソーヴァ(自分)', '敵(黒焦げ)', false, false);
        } else {
          s.enemySpeech = '痛っ!! でもまだ生きてるぞw';
        }
      }
    }

    // 2. Ally friendly fire!
    if (s.allyAlive) {
      const dmg = this.calcBlastDamage(arrow.x, arrow.y, s.allyX, GROUND_Y - 52);
      if (dmg > 0) {
        arrow.damageDealtAlly = dmg;
        s.allyHp = Math.max(0, s.allyHp - dmg);
        if (arrow.hitTarget === 'none') arrow.hitTarget = 'ally';
        this.addFloatingText(s.allyX, GROUND_Y - 135, `味方誤爆 -${dmg}!!`, '#facc15', 25);
        if (s.allyHp <= 0) {
          s.allyAlive = false;
          s.allySpeech = 'いやなんで俺やねん!! 通報したわ!!';
          this.triggerRagdoll(s.allyRagdoll, -1);
          this.spawnDustBurst(s.allyX, GROUND_Y - 40, 12, '#334155');
          this.pushKillFeed('ソーヴァ(自分)', '味方(ブチギレ)', true, false);
        } else {
          s.allySpeech = '熱っ!! おい俺に当てんな!!';
        }
      }
    }

    // 3. Sova self-shock!
    if (s.sovaAlive) {
      const dmg = this.calcBlastDamage(arrow.x, arrow.y, s.sovaX, GROUND_Y - 52);
      if (dmg > 0) {
        arrow.damageDealtSelf = dmg;
        s.sovaHp = Math.max(0, s.sovaHp - dmg);
        if (arrow.hitTarget === 'none') arrow.hitTarget = 'self';
        this.addFloatingText(s.sovaX, GROUND_Y - 135, `自爆 -${dmg}!!`, '#fb923c', 25);
        if (s.sovaHp <= 0) {
          s.sovaAlive = false;
          s.sovaSpeech = 'あっ…これ俺の矢じゃね？ギャー!!';
          this.triggerRagdoll(s.sovaRagdoll, -1);
          this.spawnDustBurst(s.sovaX, GROUND_Y - 40, 12, '#334155');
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
