import './style.css';
import { GameAssets, loadGameAssets } from './game/assets';
import { TacticalRenderer } from './game/renderer';
import { ShockDartSimulation } from './game/simulation';
import { ALL_OUTCOME_IDS, OUTCOMES } from './game/stages';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const outcomeCountEl = document.getElementById('outcome-count')!;

const btnMain = document.getElementById('btn-main')!;
const mainBtnLabel = document.getElementById('main-btn-label')!;
const mainBtnSub = document.getElementById('main-btn-sub')!;

// Result modal
const resultModal = document.getElementById('result-modal')!;
const resultCard = document.getElementById('result-card')!;
const resultBadge = document.getElementById('result-badge')!;
const resultTitle = document.getElementById('result-title')!;
const resultSub = document.getElementById('result-sub')!;
const shotReportGrid = document.getElementById('shot-report-grid')!;
const resultChat = document.getElementById('result-chat')!;
const btnRetry = document.getElementById('btn-retry')!;
const btnOpenOutcomesFromResult = document.getElementById('btn-open-outcomes-from-result')!;

// Outcomes modal
const outcomesModal = document.getElementById('outcomes-modal')!;
const outcomesMeta = document.getElementById('outcomes-meta')!;
const outcomesGrid = document.getElementById('outcomes-grid')!;
const btnOutcomes = document.getElementById('btn-outcomes')!;
const btnCloseOutcomes = document.getElementById('btn-close-outcomes')!;

const sim = new ShockDartSimulation();
const renderer = new TacticalRenderer(canvas);
let assets: GameAssets = {
  bgSite: null,
  sova: null,
  sovaPlant: null,
  brimstone: null,
  ally: null,
  spike: null,
  shockIconUrl: './assets/fx_shock_bolt.jpg',
  loaded: false,
};

loadGameAssets().then((loaded) => {
  assets = loaded;
});

function syncUI() {
  const s = sim.state;

  outcomeCountEl.textContent = `${s.discoveredOutcomes.length}/${ALL_OUTCOME_IDS.length}`;

  document.querySelectorAll<HTMLButtonElement>('.stage-btn').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.stage) === s.stageIndex);
  });

  btnMain.className = `main-action-btn state-${s.phase}`;
  switch (s.phase) {
    case 'planting':
      mainBtnLabel.textContent = 'スパイク設置中…';
      mainBtnSub.textContent = 'タップで即設置完了';
      break;
    case 'ready':
      mainBtnLabel.textContent = 'ゲームスタート!!';
      mainBtnSub.textContent = 'まずは1発目のバウンス数を決めろ！';
      break;
    case 'bounce1':
      mainBtnLabel.textContent = 'ストップ!! (バウンス数)';
      mainBtnSub.textContent = '1発目のバウンス 0 / 1 / 2 を止めろ！';
      break;
    case 'aim1':
      mainBtnLabel.textContent = 'ストップ!! (向き)';
      mainBtnSub.textContent = '1発目の角度を止めろ！';
      break;
    case 'charge1':
      mainBtnLabel.textContent = 'ストップ!! (チャージ発射!!)';
      mainBtnSub.textContent = '3段階ゲージの狙った所で押せ！';
      break;
    case 'bounce2':
      mainBtnLabel.textContent = 'ストップ!! (2発目バウンス・速!!)';
      mainBtnSub.textContent = '急げ!! 1発目が空を飛んでるぞ！';
      break;
    case 'aim2':
      mainBtnLabel.textContent = 'ストップ!! (2発目の向き・速!!)';
      mainBtnSub.textContent = 'モタモタすると自爆orブリムに撃たれる！';
      break;
    case 'charge2':
      mainBtnLabel.textContent = 'ストップ!! (2発目発射＆逃走!!)';
      mainBtnSub.textContent = '撃った瞬間にｽﾀｺﾗ退避！';
      break;
    case 'watch':
    case 'result':
      mainBtnLabel.textContent = 'やり直す';
      mainBtnSub.textContent = '設置からリトライ';
      break;
  }
}

let shownResultForRun = false;

function showResultModal() {
  const s = sim.state;
  if (!s.outcome) return;
  const rec = OUTCOMES[s.outcome];

  resultCard.classList.toggle('victory', rec.isVictory);
  resultBadge.textContent = rec.badge;
  resultTitle.textContent = rec.title;
  resultSub.textContent = rec.subtitle;

  shotReportGrid.innerHTML = '';
  for (const a of s.arrows) {
    const box = document.createElement('div');
    box.className = 'shot-report-box';
    const hitLabel = !a.launched
      ? '撃つ前にやられた…'
      : a.damageDealtBrim > 0
      ? `ブリムに ${a.damageDealtBrim} DMG!! (${a.angleDeg}° / CHG${a.chargeTier} / B${a.bouncesInitial})`
      : a.damageDealtAlly > 0
      ? `味方に ${a.damageDealtAlly} DMG誤爆!!`
      : a.damageDealtSelf > 0
      ? `自分に ${a.damageDealtSelf} DMG自爆!!`
      : a.hitTarget === 'spike_empty'
      ? `スパイク上着弾（敵不在 ${a.explodeTime.toFixed(1)}s）`
      : a.hitTarget === 'out_of_bounds'
      ? '宇宙へ飛翔'
      : `外れ (${a.angleDeg}° / CHG${a.chargeTier} / 反射${a.bouncesUsed}回)`;
    const color = a.index === 1 ? '#38bdf8' : '#facc15';
    box.innerHTML = `<strong style="color:${color}">ショックダーツ ${a.index}発目</strong><span>${hitLabel}</span>`;
    shotReportGrid.appendChild(box);
  }

  resultChat.innerHTML = '';
  for (const line of rec.chatLines) {
    const div = document.createElement('div');
    div.className = 'chat-line';
    const cls =
      line.team === 'ally'
        ? 'sender-ally'
        : line.team === 'enemy'
        ? 'sender-enemy'
        : 'sender-system';
    div.innerHTML = `<span class="${cls}">[${line.sender}]</span> ${line.text}`;
    resultChat.appendChild(div);
  }

  resultModal.classList.remove('hidden');
  syncUI();
}

function renderOutcomesModal() {
  const s = sim.state;
  const discovered = new Set(s.discoveredOutcomes);
  outcomesMeta.textContent = `発見: ${discovered.size} / ${ALL_OUTCOME_IDS.length} ・ 勝利数: ${s.wins} ・ 挑戦回数: ${s.attempts}`;
  outcomesGrid.innerHTML = '';

  for (const id of ALL_OUTCOME_IDS) {
    const rec = OUTCOMES[id];
    const unlocked = discovered.has(id);
    const card = document.createElement('div');
    card.className = `outcome-item ${unlocked ? '' : 'locked'} ${rec.isVictory ? 'victory' : ''}`;
    card.innerHTML = `
      <div class="outcome-item-title">${unlocked ? rec.title : '??? (未発見のオチ)'}</div>
      <div class="outcome-item-desc">${unlocked ? rec.subtitle : 'いろんなタイミングやバウンスを試してみよう'}</div>
    `;
    outcomesGrid.appendChild(card);
  }
}

function handleMainTrigger() {
  if (!resultModal.classList.contains('hidden') || !outcomesModal.classList.contains('hidden')) {
    return;
  }
  if (sim.state.phase === 'watch') {
    sim.resetToPlant();
    shownResultForRun = false;
  } else {
    sim.pressMainButton();
  }
  syncUI();
}

btnMain.addEventListener('click', handleMainTrigger);
canvas.addEventListener('click', handleMainTrigger);

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    handleMainTrigger();
  }
});

document.querySelectorAll<HTMLButtonElement>('.stage-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    resultModal.classList.add('hidden');
    shownResultForRun = false;
    sim.selectStage(Number(btn.dataset.stage));
    syncUI();
  });
});

btnRetry.addEventListener('click', () => {
  resultModal.classList.add('hidden');
  sim.resetToPlant();
  shownResultForRun = false;
  syncUI();
});

btnOutcomes.addEventListener('click', () => {
  renderOutcomesModal();
  outcomesModal.classList.remove('hidden');
});

btnOpenOutcomesFromResult.addEventListener('click', () => {
  renderOutcomesModal();
  outcomesModal.classList.remove('hidden');
});

btnCloseOutcomes.addEventListener('click', () => {
  outcomesModal.classList.add('hidden');
});

// --- Main Loop ---
syncUI();
let lastPhase = sim.state.phase;
let lastTs = performance.now();
function frame(now: number) {
  const dt = (now - lastTs) / 1000;
  lastTs = now;

  sim.update(dt);
  if (sim.state.phase !== lastPhase) {
    lastPhase = sim.state.phase;
    syncUI();
  }
  renderer.render(sim.state, sim.stage, assets, dt);

  if (sim.state.phase === 'result' && !shownResultForRun) {
    shownResultForRun = true;
    showResultModal();
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
