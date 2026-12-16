import './style.css';
import { GameAssets, loadGameAssets } from './game/assets';
import { TacticalRenderer } from './game/renderer';
import { ShockDartSimulation } from './game/simulation';
import { OUTCOMES } from './game/stages';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;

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

  btnMain.className = `stop-btn state-${s.phase}`;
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
      mainBtnLabel.textContent = 'ストップ!!';
      mainBtnSub.textContent = '1発目 バウンス数 (0 / 1 / 2)';
      break;
    case 'aim1':
      mainBtnLabel.textContent = 'ストップ!!';
      mainBtnSub.textContent = '1発目 向き（角度）を決めろ！';
      break;
    case 'charge1':
      mainBtnLabel.textContent = 'ストップ!!';
      mainBtnSub.textContent = '1発目 チャージ（3段階）で発射!!';
      break;
    case 'bounce2':
      mainBtnLabel.textContent = 'ストップ!!';
      mainBtnSub.textContent = '2発目 バウンス数（速い!!）';
      break;
    case 'aim2':
      mainBtnLabel.textContent = 'ストップ!!';
      mainBtnSub.textContent = '2発目 向き（めっちゃ速い!!）';
      break;
    case 'charge2':
      mainBtnLabel.textContent = 'ストップ!!';
      mainBtnSub.textContent = '2発目 チャージで発射＆逃走!!';
      break;
    case 'watch':
    case 'result':
      mainBtnLabel.textContent = 'やり直す';
      mainBtnSub.textContent = '設置からもう1回';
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
      ? `ブリムに ${a.damageDealtBrim} DMG!!`
      : a.damageDealtAlly > 0
      ? `味方に ${a.damageDealtAlly} DMG誤爆!!`
      : a.damageDealtSelf > 0
      ? `自分に ${a.damageDealtSelf} DMG自爆!!`
      : a.hitTarget === 'spike_empty'
      ? `スパイク着弾（敵不在）`
      : a.hitTarget === 'out_of_bounds'
      ? '宇宙へ飛翔'
      : `外れ (${a.angleDeg}° / CHG${a.chargeTier} / B${a.bouncesInitial})`;
    const color = a.index === 1 ? '#38bdf8' : '#facc15';
    box.innerHTML = `<strong style="color:${color}">${a.index}発目</strong><span>${hitLabel}</span>`;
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

function handleMainTrigger() {
  if (!resultModal.classList.contains('hidden')) {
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

btnRetry.addEventListener('click', () => {
  resultModal.classList.add('hidden');
  sim.resetToPlant();
  shownResultForRun = false;
  syncUI();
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
  renderer.render(sim.state, assets, dt);

  if (sim.state.phase === 'result' && !shownResultForRun) {
    shownResultForRun = true;
    showResultModal();
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
