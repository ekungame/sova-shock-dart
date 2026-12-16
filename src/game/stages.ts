import { WeaponIconType } from './artwork';
import { ChargeTier, OutcomeId, OutcomeRecord } from './types';

// Vertical 9:16 Smartphone Fullscreen World
export const WORLD_W = 540;
export const WORLD_H = 960;
export const GROUND_Y = 748;
export const SPIKE_X = 270;
// High offscreen bounce walls on BOTH edges so arrows bounce back instead of flying into space!
export const LEFT_WALL_X = -95;
export const RIGHT_WALL_X = WORLD_W + 95;
export const WALL_TOP_Y = -2600;
export const GRAVITY = 500;
export const GROUND_BOUNCE_RESTITUTION = 0.72;

// 3 clear charge tiers tuned so:
// - Tier 3 (FULL) + 2 bounces = ~10.7s hang time! (Fire 1st around t=3..6s -> lands t=13.7..16.7s!)
// - Tier 3 (FULL) + 1 bounce  = ~8.25s hang time! (Fire 2nd ~2.5s later -> lands simultaneously with 1st!)
// - Tier 1 (LOW)  + 0 bounce  = ~1.9s hang time!  (Wait too long -> self shock!)
export const CHARGE_TIER_SPEEDS: Record<ChargeTier, number> = {
  1: 475,
  2: 800,
  3: 1200,
};

export const BRIM_ENTER_TIME = 9.8;     // After 5v5 brawl reaches 3v2! Arrives ~11.15s, defuses ~11.55s..18.05s!
export const BRIM_MAX_WAIT_TIME = 24.0; // Very generous wait limit while aiming!
export const DEFUSE_DURATION = 6.5;     // Brim defuses from ~t=11.55s to ~18.05s!

export const SHOCK_BLAST_RADIUS = 132;
export const SHOCK_MAX_DAMAGE = 90;

export const PLANT_QUOTES = [
  'ピピピ…みんな戦ってる間に最強空爆仕込むわw',
  'ピピピ…これ決めたらMVP確定だろ俺！',
  'ピピピ…2バウンスと1バウンスのフルチャだな！',
  'ピピピ…横めっちゃうるせえけど設置するぞ！',
];

export const ALLY_BRAWL_SHOUTS = [
  'ゴラァ!!',
  'シバくぞゴルァ!!',
  'やったるでぇ!!',
  'オラァ出てこいや!!',
  'ぶっ飛ばすぞコラ!!',
];

export const ENEMY_BRAWL_SHOUTS = [
  'やんのかコラァ!!',
  'シバいたるわゴルァ!!',
  'なめんなよオラァ!!',
  'やったるわボケェ!!',
  '返り討ちじゃゴルァ!!',
];

export const ALLY_SPRAY_SHOUTS = [
  'ゴルァ当たれゴルァ!!',
  'モクの中にぶち込めオラァ!!',
  '当たれぇぇゴルァ!!',
  'ソーヴァ頼んだぞゴルァ!!',
];

export const BRIM_DEFUSE_SHOUTS = [
  '当たるかゴルァ!!',
  'モクの中は見えねえだろオラァ!!',
  '当たるかボケェ!! 解除したるわ!!',
  'ハハハ!! 当たるかゴルァ!!',
];

export interface BrawlKillScript {
  time: number;
  killer: string;
  killerTeam: 'ally' | 'enemy';
  victim: string;
  victimTeam: 'ally' | 'enemy';
  weapon: WeaponIconType;
  isHeadshot: boolean;
}

// Authentic 5v5 rosters:
// Allies (Blue): ソーヴァ, ジェット, セージ, フェニックス, キルジョイ
// Enemies (Red): ブリムストーン, レイナ, オーメン, サイファー, ヴァイパー
// Offscreen brawl brings it to 3v2 (Brimstone + Reyna left); Reyna then rushes in to cover smoke & dies live on screen -> 3v1!
export const BRAWL_KILL_TIMELINE: BrawlKillScript[] = [
  { time: 1.6, killer: 'ジェット', killerTeam: 'ally', victim: 'ヴァイパー', victimTeam: 'enemy', weapon: 'vandal', isHeadshot: true },
  { time: 3.2, killer: 'ブリムストーン', killerTeam: 'enemy', victim: 'フェニックス', victimTeam: 'ally', weapon: 'phantom', isHeadshot: false },
  { time: 4.9, killer: 'セージ', killerTeam: 'ally', victim: 'オーメン', victimTeam: 'enemy', weapon: 'phantom', isHeadshot: true },
  { time: 6.6, killer: 'レイナ', killerTeam: 'enemy', victim: 'キルジョイ', victimTeam: 'ally', weapon: 'operator', isHeadshot: false },
  { time: 8.4, killer: 'ジェット', killerTeam: 'ally', victim: 'サイファー', victimTeam: 'enemy', weapon: 'vandal', isHeadshot: true },
];

export const OUTCOMES: Record<OutcomeId, OutcomeRecord> = {
  double_shock_kill: {
    id: 'double_shock_kill',
    title: '神ダブルショック!! モクの中のブリム丸焦げ!!',
    badge: '大勝利 // 3v1 CLUTCH',
    isVictory: true,
    subtitle: '「当たるかゴルァ!!」と煽っていたブリムストーンにモク越し2発ド直撃!! ヒゲごと昇天!!',
    chatLines: [
      { sender: 'ソーヴァ(自分)', team: 'ally', text: '2バウンス＋1バウンスフルチャ完璧すぎるわw' },
      { sender: '味方(セージ)', team: 'ally', text: 'うおおおモク抜き空爆!! ゴルァ当たったぁぁ!!' },
      { sender: 'ブリムストーン', team: 'enemy', text: 'ぐわぁぁ!! モク焚いたのに何で当たんねん!!' },
    ],
  },
  single_hit_defused: {
    id: 'single_hit_defused',
    title: '1発だけ命中…ブリムがモクの中で解除完了!!',
    badge: '惜しすぎる // 屈伸された',
    isVictory: false,
    subtitle: '1発は当てたが2発目が外れ、HP残りで耐えたブリムストーンがモクの中で屈伸解除!!',
    chatLines: [
      { sender: 'ブリムストーン', team: 'enemy', text: 'アッツ!! 痛ぇな小僧!! だが1発じゃ死なんわい!! 解除完了!!' },
      { sender: '味方(セージ)', team: 'ally', text: 'うわぁぁ惜しい!! 俺らの弾も全然当たらんかったわw' },
    ],
  },
  killed_by_brim: {
    id: 'killed_by_brim',
    title: '待ちすぎ!! 生き残ったブリムに撃ち殺された!!',
    badge: '待ちすぎ // 蜂の巣',
    isVictory: false,
    subtitle: '5v5乱戦が終わってもなおスパイクの上でモタモタしてたら、突入してきたブリムに即射殺!!',
    chatLines: [
      { sender: 'ブリムストーン', team: 'enemy', text: 'お前いつまで空見上げとるんじゃゴルァ!! ズドン!!' },
      { sender: '味方(ジェット)', team: 'ally', text: '俺らがあんなにシバき合ってた間ずっと何しててんw' },
    ],
  },
  self_shock: {
    id: 'self_shock',
    title: '痛恨の自爆!! 自分のショックダーツで黒焦げ!!',
    badge: '自爆 // クリップ行き',
    isVictory: false,
    subtitle: '1発目が頭上に降ってきてソーヴァ自身が感電死！3v1なのに勝手に人数が減った！',
    chatLines: [
      { sender: 'ソーヴァ(自分)', team: 'ally', text: 'あっ…1発目が降ってきた……ギャアアアア!!' },
      { sender: 'ブリムストーン', team: 'enemy', text: '勝手に自滅してて草!! ガハハ!!' },
      { sender: '味方(セージ)', team: 'ally', text: 'ショックダーツ（自分用）で腹痛いwww' },
    ],
  },
  ally_teamkill: {
    id: 'ally_teamkill',
    title: '左の味方にド直撃!! フレンドリーファイアで即通報!!',
    badge: '味方キル // REPORT x4',
    isVictory: false,
    subtitle: '左から「ゴルァ当たれゴルァ!!」と撃ってた味方の頭に直撃!! チーム大炎上!!',
    chatLines: [
      { sender: '味方(セージ)', team: 'ally', text: 'ギャアアア!! 俺に当ててどうすんねんゴルァ!!' },
      { sender: 'ブリムストーン', team: 'enemy', text: '味方シバいてくれてサンキューな!! 解除しまーすw' },
      { sender: 'SYSTEM', team: 'system', text: '味方全員から通報されました' },
    ],
  },
  chaos_both_dead: {
    id: 'chaos_both_dead',
    title: 'カオス!! ブリムも味方もまとめて感電パーティー!!',
    badge: '大惨事 // 誰が得した？',
    isVictory: false,
    subtitle: 'ブリムストーンに当てたのは偉いが味方（または自分）も巻き込んで全員黒焦げに！',
    chatLines: [
      { sender: '味方(セージ)', team: 'ally', text: 'おじさん焼くついでに俺まで焼くなゴルァ!!' },
      { sender: 'ブリムストーン', team: 'enemy', text: 'なんじゃこの地獄絵図は…ビリビリするわい…' },
    ],
  },
  too_early_empty: {
    id: 'too_early_empty',
    title: '着弾早すぎ!! ブリムがモク炊く前に花火終了!!',
    badge: '早すぎ // バウンス不足',
    isVictory: false,
    subtitle: 'ブリムストーンが到着する前に爆発終了！1発目は2バウンス・2発目は1バウンスのフルチャで遅らせよう！',
    chatLines: [
      { sender: 'ブリムストーン', team: 'enemy', text: 'おっ派手な花火じゃな！終わったか？じゃあモク炊いて解除するわいw' },
      { sender: '味方(セージ)', team: 'ally', text: 'バウンス増やしてフルチャージで撃つとちょうどええぞ！' },
    ],
  },
  too_late_defused: {
    id: 'too_late_defused',
    title: '着弾おっっそ!! 解除し終わった後に降ってきた!!',
    badge: '遅すぎ // タイムオーバー',
    isVictory: false,
    subtitle: 'ブリムストーンがモクの中で解除し終わった後に空から虚しく矢が落下…。',
    chatLines: [
      { sender: 'ブリムストーン', team: 'enemy', text: '解除終わったぞゴルァ!! 今ごろ降ってきて草じゃわい!!' },
      { sender: '味方(セージ)', team: 'ally', text: 'もうちょいテンポよく撃てば完璧やったのに！' },
    ],
  },
  whiff_missed: {
    id: 'whiff_missed',
    title: 'どこ撃ってんの!? スパイクに全然落ちない!!',
    badge: '大外し // 恥ずかしい',
    isVictory: false,
    subtitle: 'モクとは全然違う方向へ矢が飛んでいき、ブリムストーンが爆笑しながら余裕解除！',
    chatLines: [
      { sender: 'ブリムストーン', team: 'enemy', text: '当たるかゴルァ!! ってかどこ撃ってんねんw ez!' },
      { sender: '味方(ジェット)', team: 'ally', text: '俺らの弾より外れてて草' },
    ],
  },
};

export const ALL_OUTCOME_IDS: OutcomeId[] = [
  'double_shock_kill',
  'single_hit_defused',
  'killed_by_brim',
  'self_shock',
  'ally_teamkill',
  'chaos_both_dead',
  'too_early_empty',
  'too_late_defused',
  'whiff_missed',
];
