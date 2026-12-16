import { ChargeTier, OutcomeId, OutcomeRecord, StageConfig } from './types';

export const WORLD_W = 1280;
export const WORLD_H = 720;
export const GROUND_Y = 605;
export const GRAVITY = 360;

// 3 clear charge tiers:
// Tier 1: ~3.0s hang time (self-shock danger if waiting!)
// Tier 2: ~5.5s hang time (2nd shot sync!)
// Tier 3: ~7.5s hang time (1st shot high arc!)
export const CHARGE_TIER_SPEEDS: Record<ChargeTier, number> = {
  1: 540,
  2: 990,
  3: 1350,
};

export const SHOCK_BLAST_RADIUS = 136;
export const SHOCK_MAX_DAMAGE = 90;

export const PLANT_QUOTES = [
  'ピピピ…動画で見た最強定点やるかw',
  'ピピピ…これ決めたら絶対MVPだろ俺！',
  'ピピピ…ブリムストーン来る前に仕込むぞ！',
  'ピピピ…バウンス何回だっけ…まあヨシ！',
];

export const STAGES: StageConfig[] = [
  {
    id: 'ascent_a',
    name: 'アセント Aサイト',
    subtitle: '王道の青空＆壁反射',
    difficulty: 'ふつう',
    windAccelX: 0,
    spikeX: 650,
    allyX: 165,
    retreatX: 195,
    brimSpawnX: 1230,
    brimApproachTime: 9.2,
    defuseDuration: 5.0,
    skyTint: 'rgba(255, 245, 220, 0.05)',
    obstacles: [
      {
        id: 'gen_box',
        label: 'ジェネレーター',
        x: 410,
        y: 470,
        w: 92,
        h: 135,
        color: '#2b3b4b',
        borderColor: '#38bdf8',
        kind: 'box',
      },
      {
        id: 'right_wall',
        label: 'ヘヴン壁',
        x: 985,
        y: 195,
        w: 44,
        h: 255,
        color: '#3a4654',
        borderColor: '#ff4655',
        kind: 'wall',
      },
    ],
  },
  {
    id: 'bind_a',
    name: 'バインド Aサイト',
    subtitle: '低い屋根！バウンス必須',
    difficulty: 'ムズい',
    windAccelX: 0,
    spikeX: 665,
    allyX: 160,
    retreatX: 195,
    brimSpawnX: 1230,
    brimApproachTime: 8.8,
    defuseDuration: 5.0,
    skyTint: 'rgba(255, 190, 100, 0.13)',
    obstacles: [
      {
        id: 'roof_slab',
        label: '低い屋根 (バウンス!)',
        x: 510,
        y: 115,
        w: 315,
        h: 34,
        color: '#5a3e28',
        borderColor: '#fbbf24',
        kind: 'ceiling',
      },
      {
        id: 'truck_box',
        label: 'トラック',
        x: 400,
        y: 470,
        w: 110,
        h: 135,
        color: '#3c4a3e',
        borderColor: '#a3e635',
        kind: 'box',
      },
      {
        id: 'lamps_wall',
        label: 'ランプ壁',
        x: 985,
        y: 165,
        w: 42,
        h: 270,
        color: '#4a3d33',
        borderColor: '#ff4655',
        kind: 'wall',
      },
    ],
  },
  {
    id: 'haven_c',
    name: 'ヘイヴン Cサイト',
    subtitle: '強風＆ブリム接近',
    difficulty: '鬼畜',
    windAccelX: -48,
    spikeX: 665,
    allyX: 205,
    retreatX: 215,
    brimSpawnX: 1230,
    brimApproachTime: 8.2,
    defuseDuration: 4.8,
    skyTint: 'rgba(100, 170, 240, 0.12)',
    obstacles: [
      {
        id: 'c_box',
        label: 'デフォルト箱',
        x: 425,
        y: 470,
        w: 90,
        h: 135,
        color: '#2e3846',
        borderColor: '#38bdf8',
        kind: 'box',
      },
      {
        id: 'back_wall',
        label: 'Cバック壁',
        x: 985,
        y: 170,
        w: 44,
        h: 280,
        color: '#374151',
        borderColor: '#ff4655',
        kind: 'wall',
      },
    ],
  },
];

export const OUTCOMES: Record<OutcomeId, OutcomeRecord> = {
  double_shock_kill: {
    id: 'double_shock_kill',
    title: '神ダブルショック!! ブリムストーン丸焦げ昇天!!',
    badge: '大勝利 // MVP確定',
    isVictory: true,
    subtitle: '解除中のブリムストーンの頭上に2発ともド直撃！ヒゲごと吹っ飛んでラウンド完全勝利！',
    chatLines: [
      { sender: 'ソーヴァ(自分)', team: 'ally', text: 'はっはっは！すべて計算通り（目押し魂）' },
      { sender: '味方(セージ)', team: 'ally', text: 'うおおおマジで2発当てた!! 神ソーヴァすぎ!!' },
      { sender: 'ブリムストーン', team: 'enemy', text: 'ぐわぁぁ!! ワシの立派なヒゲがァァ!!' },
    ],
  },
  single_hit_defused: {
    id: 'single_hit_defused',
    title: '1発だけ命中…ブリムがヒゲ焦がしつつ解除完了!!',
    badge: '惜しすぎる // 屈伸された',
    isVictory: false,
    subtitle: '1発は当てたが2発目が外れ、HP残りで耐えたブリムストーンが高速屈伸しながら解除！',
    chatLines: [
      { sender: 'ブリムストーン', team: 'enemy', text: 'アッツ!! 痛ぇな小僧！だがまだ戦えるわい！屈伸シュッシュッ！' },
      { sender: '味方(セージ)', team: 'ally', text: '惜しいぃぃ!! あと1発当たってれば勝ってたのに!!' },
    ],
  },
  killed_by_brim: {
    id: 'killed_by_brim',
    title: 'モタモタしすぎ!! ブリムストーンに普通に撃ち殺された!!',
    badge: '待ちすぎ // 蜂の巣',
    isVictory: false,
    subtitle: 'タイミングを待ちすぎて弓を構えたまま現場に突入したブリムストーンに即射殺された！',
    chatLines: [
      { sender: 'ブリムストーン', team: 'enemy', text: 'お前スパイクの上で何ボサッと空見上げとるんじゃ!! ズドン!!' },
      { sender: '味方(セージ)', team: 'ally', text: '弓しまって銃撃てやwwww' },
      { sender: 'ソーヴァ(自分)', team: 'ally', text: 'いや2発目のメーター速すぎてさぁ…' },
    ],
  },
  self_shock: {
    id: 'self_shock',
    title: '痛恨の自爆!! 自分のショックダーツで黒焦げ!!',
    badge: '自爆 // クリップ行き',
    isVictory: false,
    subtitle: '待ちすぎて1発目が頭上に降ってきた、あるいは逃走先に自分の矢が落ちて感電死！',
    chatLines: [
      { sender: 'ソーヴァ(自分)', team: 'ally', text: 'あっ…なんか頭上から1発目が……ギャアアアア!!' },
      { sender: 'ブリムストーン', team: 'enemy', text: '勝手に自滅してて草。ワシの出番なかったわいw' },
      { sender: '味方(セージ)', team: 'ally', text: 'ショックダーツ（自分用）で腹筋崩壊したwww' },
    ],
  },
  ally_teamkill: {
    id: 'ally_teamkill',
    title: '味方にド直撃!! フレンドリーファイアで即通報!!',
    badge: '味方キル // REPORT x4',
    isVictory: false,
    subtitle: '左メインで援護していた味方に直撃して味方が黒焦げ昇天！チームチャット大炎上！',
    chatLines: [
      { sender: '味方(セージ)', team: 'ally', text: 'ギャアアア!! おいソーヴァ俺はブリムじゃねえぞ!!' },
      { sender: 'ブリムストーン', team: 'enemy', text: '味方減らしてくれて助かるわい！ガハハハ！' },
      { sender: 'SYSTEM', team: 'system', text: '味方全員から「利敵行為」で通報されました' },
    ],
  },
  chaos_both_dead: {
    id: 'chaos_both_dead',
    title: 'カオス!! ブリムも味方もまとめて感電パーティー!!',
    badge: '大惨事 // 誰が得した？',
    isVictory: false,
    subtitle: 'ブリムストーンに当てたのは偉いが味方（または自分）も巻き込んで全員黒焦げに！',
    chatLines: [
      { sender: '味方(セージ)', team: 'ally', text: 'おじさん焼くついでに俺まで焼くなや!!' },
      { sender: 'ブリムストーン', team: 'enemy', text: 'なんじゃこの地獄絵図は…ビリビリするわい…' },
    ],
  },
  too_early_empty: {
    id: 'too_early_empty',
    title: '着弾早すぎ!! ブリムが来る前に花火終了!!',
    badge: '早すぎ // 空振り花火',
    isVictory: false,
    subtitle: 'ブリムストーンが到着する前にスパイクの上で爆発完了。おじさんは余裕で解除した！',
    chatLines: [
      { sender: 'ブリムストーン', team: 'enemy', text: 'おっ派手な花火じゃな！終わったか？じゃあ解除するわいw' },
      { sender: '味方(セージ)', team: 'ally', text: 'もっと高チャージ（3段階目）で高く撃って滞空時間かせごう！' },
    ],
  },
  too_late_defused: {
    id: 'too_late_defused',
    title: '着弾おっっそ!! 解除し終わった後に降ってきた!!',
    badge: '遅すぎ // タイムオーバー',
    isVictory: false,
    subtitle: 'ブリムストーンがスパイクを解除し終わって勝利の屈伸中に空から虚しく落下…。',
    chatLines: [
      { sender: 'ブリムストーン', team: 'enemy', text: '解除終わったぞ〜w 今ごろ矢が降ってきて草じゃわい！' },
      { sender: '味方(セージ)', team: 'ally', text: 'タイミングあとちょっと早ければ…！' },
    ],
  },
  whiff_missed: {
    id: 'whiff_missed',
    title: 'どこ撃ってんの!? 宇宙へ旅立つショックダーツ!!',
    badge: '大外し // 恥ずかしい',
    isVictory: false,
    subtitle: 'スパイクとは全く違う方向へ矢が飛んでいき、ブリムストーンが爆笑しながら余裕解除！',
    chatLines: [
      { sender: 'ブリムストーン', team: 'enemy', text: 'おい小僧、鳥でも撃ったのか？w ガハハ ez defuse!' },
      { sender: '味方(セージ)', team: 'ally', text: '目押しミスってて草。もう一回集中して止めろ！' },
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
