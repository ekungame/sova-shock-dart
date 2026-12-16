export type ChargeLevel = 0 | 1 | 2 | 3;
export type BounceCount = 0 | 1 | 2;

export interface ShotConfig {
  angleDeg: number; // 10..170 (90 = straight up, <90 = right, >90 = left)
  charge: ChargeLevel;
  bounces: BounceCount;
}

export interface RectObstacle {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  borderColor: string;
  kind: 'wall' | 'box' | 'ceiling';
}

export interface StageConfig {
  id: string;
  name: string;
  subtitle: string;
  difficulty: string;
  windAccelX: number;
  spikeX: number;
  allyX: number;
  retreatX: number;
  enemySpawnX: number;
  enemyArriveDelay: number;
  defuseDuration: number;
  obstacles: RectObstacle[];
  skyTint: string;
  tip: string;
}

export interface ArrowEntity {
  index: 1 | 2;
  active: boolean;
  launched: boolean;
  exploded: boolean;
  launchTime: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  bouncesLeft: number;
  bouncesUsed: number;
  trail: Array<{ x: number; y: number }>;
  explodeX: number;
  explodeY: number;
  explodeTime: number;
  explodeRadius: number;
  hitTarget: 'none' | 'enemy' | 'ally' | 'self' | 'spike_empty' | 'out_of_bounds';
  damageDealtEnemy: number;
  damageDealtAlly: number;
  damageDealtSelf: number;
}

export type OutcomeId =
  | 'double_shock_kill'
  | 'single_hit_defused'
  | 'ally_teamkill'
  | 'self_shock'
  | 'chaos_both_dead'
  | 'too_early_empty'
  | 'too_late_defused'
  | 'whiff_missed';

export interface KillFeedEntry {
  id: number;
  killer: string;
  victim: string;
  isTeamKill: boolean;
  isSelf: boolean;
  time: number;
}

export interface OutcomeRecord {
  id: OutcomeId;
  title: string;
  badge: string;
  isVictory: boolean;
  subtitle: string;
  chatLines: Array<{ sender: string; team: 'ally' | 'enemy' | 'system'; text: string }>;
}

export type SimPhase = 'planting' | 'setup' | 'playing' | 'result';

export interface DustPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface RagdollState {
  active: boolean;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  offsetY: number;
}

export interface SimState {
  phase: SimPhase;
  stageIndex: number;
  selectedShot: 1 | 2;
  shot1: ShotConfig;
  shot2: ShotConfig;
  shot2Delay: number;
  showLastGhost: boolean;

  // Planting phase
  plantProgress: number; // 0..1
  plantBannerTimer: number; // brief "設置完了!!" comic cut-in
  sovaSpeech: string;
  allySpeech: string;
  enemySpeech: string;

  // Live playback state
  elapsed: number;
  sovaX: number;
  sovaY: number;
  sovaHp: number;
  sovaAlive: boolean;
  sovaFacing: 1 | -1;
  sovaRunning: boolean;
  sovaRagdoll: RagdollState;

  allyX: number;
  allyY: number;
  allyHp: number;
  allyAlive: boolean;
  allyRagdoll: RagdollState;

  enemyX: number;
  enemyY: number;
  enemyHp: number;
  enemyMaxHp: number;
  enemyAlive: boolean;
  enemyState: 'waiting' | 'running' | 'defusing' | 'dead' | 'celebrating';
  enemyRagdoll: RagdollState;
  defuseProgress: number;
  spikePlanted: boolean;
  spikeDefused: boolean;
  spikeExploded: boolean;

  arrows: [ArrowEntity, ArrowEntity];
  lastGhostTrails: Array<Array<{ x: number; y: number }>>;
  killFeed: KillFeedEntry[];
  dustPuffs: DustPuff[];
  floatingTexts: Array<{
    x: number;
    y: number;
    text: string;
    color: string;
    size: number;
    life: number;
    maxLife: number;
  }>;
  screenShake: number;
  comicFlash: number;

  outcome: OutcomeId | null;
  discoveredOutcomes: OutcomeId[];
  wins: number;
  attempts: number;
}
