import { CutInType, WeaponIconType } from './artwork';

export type BounceCount = 0 | 1 | 2;
export type ChargeTier = 1 | 2 | 3;

export interface ArrowEntity {
  index: 1 | 2;
  active: boolean;
  launched: boolean;
  exploded: boolean;
  launchTime: number;
  angleDeg: number;
  chargeTier: ChargeTier;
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
  killerTeam: 'ally' | 'enemy';
  victim: string;
  victimTeam: 'ally' | 'enemy';
  weapon: WeaponIconType;
  isHeadshot: boolean;
  isTeamKill: boolean;
  isSelf: boolean;
  time: number;
}

export interface CutInState {
  type: CutInType;
  text: string;
  timer: number;
  duration: number;
}

export interface ShoutEntry {
  id: number;
  text: string;
  team: 'ally' | 'enemy'; // ally = blue text from left, enemy = red text from right
  y: number;
  life: number;
  maxLife: number;
}

export interface BulletTracer {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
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
  | 'bounce1'
  | 'aim1'
  | 'charge1'
  | 'bounce2'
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

export interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  gravity: number;
  spin?: number;
  rot?: number;
  kind: 'spark' | 'shell' | 'star' | 'sweat';
}

export interface EdgeFlash {
  side: 'left' | 'right';
  y: number;
  color: string;
  life: number;
  maxLife: number;
  radius: number;
}

export interface ScorchMark {
  x: number;
  radius: number;
  alpha: number;
}

export interface FlyingProp {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  hangTimer: number;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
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

  // 5v5 -> 3v1 Offscreen Brawl State!
  allyAliveCount: number;
  enemyAliveCount: number;
  shouts: ShoutEntry[];
  tracers: BulletTracer[];

  // Brimstone translucent smoke dome on spike
  smokeActive: boolean;
  smokeRadius: number;
  smokeMaxRadius: number;
  smokeShockTimer: number; // >0 when zapped & dispersing by Shock Dart!
  smokeAlpha: number;

  // Meter-driven timing states
  oscBounce: number;
  oscBounceDir: 1 | -1;
  lockedBounce1: BounceCount;
  lockedBounce2: BounceCount;

  oscAngleDeg: number;
  oscAngleDir: 1 | -1;
  lockedAngle1: number;
  lockedAngle2: number;

  oscCharge: number;
  oscChargeDir: 1 | -1;

  plantProgress: number;
  sovaSpeech: string;
  allySpeech: string;
  brimSpeech: string;

  elapsed: number;
  brimLimitTime: number;
  brimCountdown: number;
  watchStartElapsed: number;

  // Characters
  sovaX: number;
  sovaY: number;
  sovaHp: number;
  sovaAlive: boolean;
  sovaFacing: 1 | -1;
  sovaRunning: boolean;
  sovaRagdoll: RagdollState;

  allyHp: number;
  allyAlive: boolean;

  brimX: number;
  brimY: number;
  brimHp: number;
  brimMaxHp: number;
  brimAlive: boolean;
  brimState: 'waiting' | 'running' | 'smoking' | 'shooting_sova' | 'defusing' | 'dead' | 'celebrating';
  brimRagdoll: RagdollState;
  brimMuzzleFlash: number;

  // Surviving enemy cover agent (Reyna) who rushes in after smoke drops and gets sprayed down!
  coverX: number;
  coverY: number;
  coverAlive: boolean;
  coverState: 'waiting' | 'rushing' | 'dead';
  coverRagdoll: RagdollState;
  coverSpeech: string;

  // Funny-face comic cut-in banner!
  cutIn: CutInState | null;

  // 100x Juice & Comedy FX State!
  hitstopTimer: number;
  impactFrameTimer: number; // Brief manga B&W lightning frame on kill!
  slowMoTimer: number;
  perfectSyncTimer: number; // "神シンクロ DOUBLE SHOCK!!" golden stamp
  sparks: SparkParticle[];
  edgeFlashes: EdgeFlash[];
  scorchMarks: ScorchMark[];
  shockwaves: ShockwaveRing[];
  beretProp: FlyingProp;      // Brimstone's orange beret pops off & hangs in mid-air!
  flyingAlly: FlyingProp;     // Offscreen ally flies across the screen on TK!
  brimCharred: boolean;       // 1st hit leaves Brim sooty & sweating!
  brimSprayActive: boolean;   // "EZ!!" taunt graffiti when Brim defuses!
  brimSprayAlpha: number;
  flashbangAlpha: number;     // Subtle offscreen flashbang glare during 5v5 brawl!

  defuseProgress: number;
  spikePlanted: boolean;
  spikeDefused: boolean;
  spikeExploded: boolean;

  arrows: [ArrowEntity, ArrowEntity];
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
