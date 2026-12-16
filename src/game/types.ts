export type BounceCount = 0 | 1 | 2;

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
  brimSpawnX: number;
  brimApproachTime: number; // seconds from game start until Brimstone reaches spike
  defuseDuration: number;
  obstacles: RectObstacle[];
  skyTint: string;
}

export interface ArrowEntity {
  index: 1 | 2;
  active: boolean;
  launched: boolean;
  exploded: boolean;
  launchTime: number;
  angleDeg: number;
  chargeRatio: number; // 0..1 continuous!
  bouncesInitial: BounceCount;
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
  hitTarget: 'none' | 'brim' | 'ally' | 'self' | 'spike_empty' | 'out_of_bounds';
  damageDealtBrim: number;
  damageDealtAlly: number;
  damageDealtSelf: number;
}

export type OutcomeId =
  | 'double_shock_kill'
  | 'single_hit_defused'
  | 'ally_teamkill'
  | 'self_shock'
  | 'killed_by_brim'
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

export type SimPhase =
  | 'planting'
  | 'ready'
  | 'aim1'
  | 'charge1'
  | 'aim2'
  | 'charge2'
  | 'watch'
  | 'result';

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

  // Player's live timing controls
  selectedBounce: BounceCount;
  oscAngleDeg: number;    // oscillating aim angle (22..158)
  oscAngleDir: 1 | -1;
  lockedAngle1: number;
  lockedAngle2: number;
  oscCharge: number;      // oscillating charge gauge (0..1)
  oscChargeDir: 1 | -1;
  showLastGhost: boolean;

  // Camera framing (zooms in on Sova at start so ONLY Sova is visible!)
  camX: number;
  camY: number;
  camZoom: number;

  // Planting & comic dialogue
  plantProgress: number;
  sovaSpeech: string;
  allySpeech: string;
  brimSpeech: string;

  // Live simulation time (starts ticking on Game Start!)
  elapsed: number;
  brimCountdown: number; // seconds until Brimstone reaches spike

  // Characters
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

  brimX: number;
  brimY: number;
  brimHp: number;
  brimMaxHp: number;
  brimAlive: boolean;
  brimState: 'waiting' | 'running' | 'shooting_sova' | 'defusing' | 'dead' | 'celebrating';
  brimRagdoll: RagdollState;
  brimMuzzleFlash: number;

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
