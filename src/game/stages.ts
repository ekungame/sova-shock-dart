import { OutcomeId, OutcomeRecord, StageConfig } from './types';

export const WORLD_W = 1280;
export const WORLD_H = 720;
export const GROUND_Y = 590;
export const GRAVITY = 520;

export const CHARGE_SPEEDS: Record<0 | 1 | 2 | 3, number> = {
  0: 460,
  1: 720,
  2: 980,
  3: 1240,
};

export const SHOCK_BLAST_RADIUS = 112;
export const SHOCK_MAX_DAMAGE = 90;

export const PLANT_QUOTES = [
  'ピピピ…よし、動画で見た最強定点やるかw',
  'ピピピ…これ決めたら絶対MVPだろ俺！',
  'ピピピ…えーっとバウンド何回だっけ…まあヨシ！',
  'ピピピ…おい味方、神プレイ見とけよ〜！',
  'ピピピ…スパイク設置！空爆の時間だぜ！',
];

export const STAGES: StageConfig[] = [
  {
    id: 'ascent_a',
    name: 'アセント Aサイト',
    subtitle: '王道の青空＆壁反射コース',
    difficulty: 'ふつう',
    windAccelX: 0,
    spikeX: 650,
    allyX: 165,
    retreatX: 285,
    enemySpawnX: 1170,
    enemyArriveDelay: 1.55,
    defuseDuration: 4.5,
    skyTint: 'rgba(255, 245, 220, 0.06)',
    tip: '真上MAXチャージ＋2発目ずらし撃ち、または右の壁バウンドで解除中の敵を焼き払え！',
    obstacles: [
      {
        id: 'gen_box',
        label: 'ジェネレーター',
        x: 445,
        y: 455,
        w: 95,
        h: 135,
        color: '#2b3b4b',
        borderColor: '#38bdf8',
        kind: 'box',
      },
      {
        id: 'right_wall',
        label: 'ヘヴン壁 (反射◎)',
        x: 970,
        y: 190,
        w: 44,
        h: 255,
        color: '#3a4654',
        borderColor: '#ff4655',
        kind: 'wall',
      },
      {
        id: 'left_arch',
        label: 'メインの柱',
        x: 345,
        y: 150,
        w: 36,
        h: 190,
        color: '#323f4d',
        borderColor: '#facc15',
        kind: 'wall',
      },
    ],
  },
  {
    id: 'bind_a',
    name: 'バインド Aサイト',
    subtitle: '頭上に低い屋根！バウンド芸人コース',
    difficulty: 'ムズい',
    windAccelX: 0,
    spikeX: 675,
    allyX: 155,
    retreatX: 275,
    enemySpawnX: 1170,
    enemyArriveDelay: 1.5,
    defuseDuration: 4.5,
    skyTint: 'rgba(255, 190, 100, 0.14)',
    tip: '真上に屋根あり！0バウンド真上撃ちは天井で自爆フラグ！バウンドで跳ね返せ！',
    obstacles: [
      {
        id: 'roof_slab',
        label: '邪魔すぎる屋根 (バウンド!)',
        x: 520,
        y: 95,
        w: 320,
        h: 34,
        color: '#5a3e28',
        borderColor: '#fbbf24',
        kind: 'ceiling',
      },
      {
        id: 'truck_box',
        label: 'トラック',
        x: 425,
        y: 460,
        w: 115,
        h: 130,
        color: '#3c4a3e',
        borderColor: '#a3e635',
        kind: 'box',
      },
      {
        id: 'lamps_wall',
        label: 'ランプ壁',
        x: 965,
        y: 156,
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
    subtitle: '味方直撃の爆風向かい風コース',
    difficulty: '鬼畜',
    windAccelX: -62,
    spikeX: 670,
    allyX: 215,
    retreatX: 335,
    enemySpawnX: 1170,
    enemyArriveDelay: 1.45,
    defuseDuration: 4.3,
    skyTint: 'rgba(100, 170, 240, 0.12)',
    tip: '左向きの強風(-62)！真上撃ちは風に流されて味方や自分に直撃するので右へズラせ！',
    obstacles: [
      {
        id: 'c_box',
        label: 'デフォルト箱',
        x: 470,
        y: 455,
        w: 92,
        h: 135,
        color: '#2e3846',
        borderColor: '#38bdf8',
        kind: 'box',
      },
      {
        id: 'back_wall',
        label: 'Cバック壁',
        x: 960,
        y: 165,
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
    title: '神ダブルショック炸裂!! 敵が黒焦げ昇天!!',
    badge: '大勝利 // MVP確定',
    isVictory: true,
    subtitle: '解除中の敵の頭上に2発ともド直撃！敵は宇宙の星となりスパイク爆発で完全勝利！',
    chatLines: [
      { sender: 'ソーヴァ(自分)', team: 'ally', text: 'はっはっは！すべて計算通り（超適当）' },
      { sender: '味方(セージ)', team: 'ally', text: 'うおおおマジで当てた！！今日から兄貴って呼びます！！' },
      { sender: '敵(解除係)', team: 'enemy', text: 'は？？？どこから降ってきたんだよふざけんな！！アンインスコするわ！！' },
    ],
  },
  single_hit_defused: {
    id: 'single_hit_defused',
    title: '1発だけ命中…敵ミリ残りで煽り解除!!',
    badge: '惜しすぎる // 屈伸された',
    isVictory: false,
    subtitle: '1発目はドンピシャで敵を黒焦げにしたのに2発目がスカ！敵がニコニコ高速屈伸しながら解除完了！',
    chatLines: [
      { sender: '敵(解除係)', team: 'enemy', text: 'アッツ!! 痛っ!! …あ、HP残ったわw 屈伸シュッシュッ♪' },
      { sender: '味方(セージ)', team: 'ally', text: '惜しいぃぃ！あと1発当たってれば神だったのに！' },
      { sender: 'ソーヴァ(自分)', team: 'ally', text: 'いやラグだわ今の絶対2発目当たってたわ（言い訳）' },
    ],
  },
  ally_teamkill: {
    id: 'ally_teamkill',
    title: '味方にド直撃!! フレンドリーファイアで即通報!!',
    badge: '味方キル // REPORT x4',
    isVictory: false,
    subtitle: '左メインで一生懸命カバーしてた味方をピンポイントで感電死させてしまった！チーム崩壊！',
    chatLines: [
      { sender: '味方(セージ)', team: 'ally', text: 'ギャアアア!! おいソーヴァ俺は敵じゃねえぞ！！' },
      { sender: '敵(解除係)', team: 'enemy', text: 'えっ味方殺してくれたの？ありがとうございまーすwww' },
      { sender: 'SYSTEM', team: 'system', text: '味方全員から「利敵行為」で通報されました' },
    ],
  },
  self_shock: {
    id: 'self_shock',
    title: '自分の矢で自爆!! 「ショックダーツ（自分用）」',
    badge: '痛恨の自爆 // クリップ行き',
    isVictory: false,
    subtitle: '「じゃあの！」とカッコよく逃げた先に自分のショックダーツが降ってきて黒焦げ昇天！',
    chatLines: [
      { sender: 'ソーヴァ(自分)', team: 'ally', text: 'あっ…なんか頭上から青い光が……ギャアアアア!!' },
      { sender: '味方(セージ)', team: 'ally', text: '自分で撃って自分で死んでて腹痛いwww' },
      { sender: '敵(解除係)', team: 'enemy', text: '神クリップ撮れたわSNS載せとくねwww' },
    ],
  },
  chaos_both_dead: {
    id: 'chaos_both_dead',
    title: '敵も味方も全員感電!! 地獄のビリビリパーティー!!',
    badge: '大惨事 // 誰が得した？',
    isVictory: false,
    subtitle: '敵に当てたのは偉いが味方（または自分）も道連れにする圧倒的カオス！サイトは黒煙だらけ！',
    chatLines: [
      { sender: '味方(セージ)', team: 'ally', text: '敵焼くついでに俺まで焼くなや！！' },
      { sender: '敵(解除係)', team: 'enemy', text: '全員ビリビリで草。ここ電気風呂か？' },
    ],
  },
  too_early_empty: {
    id: 'too_early_empty',
    title: '着弾早すぎ!! 誰もいない地面で花火大会!!',
    badge: 'フライング // 早漏ダーツ',
    isVictory: false,
    subtitle: '敵が来る前にスパイクの上でド派手に爆発終了。敵は花火を見物してから安全に解除した！',
    chatLines: [
      { sender: '敵(解除係)', team: 'enemy', text: 'おっ綺麗な花火〜♪ 終わった？じゃあ解除しまーすw' },
      { sender: '味方(セージ)', team: 'ally', text: 'せっかちすぎる！もっと高く撃つか2発目を遅らせて！' },
    ],
  },
  too_late_defused: {
    id: 'too_late_defused',
    title: '着弾おっっそ!! 解除が終わってから降ってきた!!',
    badge: '遅刻 // タイムオーバー',
    isVictory: false,
    subtitle: '敵がスパイクを解除し終えて勝利の屈伸をした直後に、空から虚しく矢が落ちてきた…。',
    chatLines: [
      { sender: '敵(解除係)', team: 'enemy', text: '解除おわったよ〜んw なんか今ごろ降ってきてて草' },
      { sender: '味方(セージ)', team: 'ally', text: 'あと2秒早ければ…！もうちょい早めに落として！' },
    ],
  },
  whiff_missed: {
    id: 'whiff_missed',
    title: 'どこ撃ってんの!? 宇宙へ旅立つショックダーツ!!',
    badge: '大外し // 恥ずかしい',
    isVictory: false,
    subtitle: 'スパイクとは全く関係ない壁や大空の彼方へ矢が飛んでいき、敵はノーダメージで爆笑解除！',
    chatLines: [
      { sender: '敵(解除係)', team: 'enemy', text: 'えっ空になんか飛んでったけど鳥でも撃ったの？w ez' },
      { sender: '味方(セージ)', team: 'ally', text: 'YouTubeの定点ちゃんと覚えてこい！！' },
    ],
  },
};

export const ALL_OUTCOME_IDS: OutcomeId[] = [
  'double_shock_kill',
  'single_hit_defused',
  'ally_teamkill',
  'self_shock',
  'chaos_both_dead',
  'too_early_empty',
  'too_late_defused',
  'whiff_missed',
];
