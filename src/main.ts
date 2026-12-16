import './style.css';
import { GameAssets, loadGameAssets } from './game/assets';
import { TacticalRenderer } from './game/renderer';
import { ShockDartSimulation } from './game/simulation';
import { ALL_OUTCOME_IDS, GROUND_Y, OUTCOMES, STAGES, WORLD_H, WORLD_W } from './game/stages';
import { BounceCount, ChargeLevel } from './game/types';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const stageTipEl = document.getElementById('stage-tip')!;
const outcomeCountEl = document.getElementById('outcome-count')!;

const tabShot1 = document.getElementById('tab-shot-1')!;
const tabShot2 = document.getElementById('tab-shot-2')!;
const sumShot1 = document.getElementById('sum-shot-1')!;
const sumShot2 = document.getElementById('sum-shot-2')!;

const angleSlider = document.getElementById('angle-slider') as HTMLInputElement;
const angleValEl = document.getElementById('angle-val')!;
const btnGhost = document.getElementById('btn-ghost')!;
const btnFire = document.getElementById('btn-fire')!;
const fireBtnLabel = document.getElementById('fire-btn-label')!;
const fireBtnSub = document.getElementById('fire-btn-sub')!;

// Result modal
const resultModal = document.getElementById('result-modal')!;
const resultCard = document.getElementById('result-card')!;
const resultBadge = document.getElementById('result-badge')!;
const resultTitle = document.getElementById('result-title')!;
const resultSub = document.getElementById('result-sub')!;
const shotReportGrid = document.getElementById('shot-report-grid')!;
const resultChat = document.getElementById('result-chat')!;
const btnRetry = document.getElementById('btn-retry')!;
const btnRetryQuick = document.getElementById('btn-retry-quick')!;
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
  enemy: null,
  ally: null,
  spike: null,
  shockIconUrl: './assets/fx_shock_bolt.jpg',
  loaded: false,
};

loadGameAssets().then((loaded) => {
  assets = loaded;
});

function getActiveShot() {
  return sim.state.selectedShot === 1 ? sim.state.shot1 : sim.state.shot2;
}

function syncUI() {
  const s = sim.state;
  const active = getActiveShot();

  stageTipEl.textContent = sim.stage.tip;
  outcomeCountEl.textContent = `${s.discoveredOutcomes.length}/${ALL_OUTCOME_IDS.length}`;

  // Stage tabs
  document.querySelectorAll<HTMLButtonElement>('.stage-btn').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.stage) === s.stageIndex);
  });

  // Shot summaries & active tab
  sumShot1.textContent = `${s.shot1.angleDeg}° / C${s.shot1.charge} / B${s.shot1.bounces}`;
  sumShot2.textContent = `${s.shot2.angleDeg}° / C${s.shot2.charge} / B${s.shot2.bounces}`;
  tabShot1.classList.toggle('active', s.selectedShot === 1);
  tabShot2.classList.toggle('active', s.selectedShot === 2);

  // Angle
  angleSlider.value = String(active.angleDeg);
  angleValEl.textContent = `${active.angleDeg}°`;

  // Charge buttons
  document.querySelectorAll<HTMLButtonElement>('.charge-btn').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.charge) === active.charge);
  });

  // Bounce buttons
  document.querySelectorAll<HTMLButtonElement>('.bounce-btn').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.bounce) === active.bounces);
  });

  // Delay buttons
  document.querySelectorAll<HTMLButtonElement>('#delay-btns .mini-chip').forEach((btn) => {
    btn.classList.toggle('active', Math.abs(Number(btn.dataset.delay) - s.shot2Delay) < 0.05);
  });

  // Ghost toggle
  btnGhost.classList.toggle('active', s.showLastGhost);
  btnGhost.textContent = s.showLastGhost ? '前回軌跡: ON' : '前回軌跡: OFF';

  // Fire button state
  if (s.phase === 'planting') {
    btnFire.classList.add('running');
    fireBtnLabel.textContent = '設置中…!!';
    fireBtnSub.textContent = 'タップで即設置完了';
  } else if (s.phase === 'playing') {
    btnFire.classList.add('running');
    fireBtnLabel.textContent = 'やり直す';
    fireBtnSub.textContent = '設置からリトライ';
  } else {
    btnFire.classList.remove('running');
    fireBtnLabel.textContent = '撃って逃げる!!';
    fireBtnSub.textContent = '2連射＆ｽﾀｺﾗ退避';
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

  // Per-arrow report
  shotReportGrid.innerHTML = '';
  for (const a of s.arrows) {
    const box = document.createElement('div');
    box.className = 'shot-report-box';
    const hitLabel =
      a.damageDealtEnemy > 0
        ? `敵に ${a.damageDealtEnemy} DMG命中！`
        : a.damageDealtAlly > 0
        ? `味方に ${a.damageDealtAlly} DMG（誤爆）`
        : a.damageDealtSelf > 0
        ? `自分に ${a.damageDealtSelf} DMG（自爆）`
        : a.hitTarget === 'spike_empty'
        ? `スパイク上着弾（敵不在・${a.explodeTime.toFixed(1)}s）`
        : a.hitTarget === 'out_of_bounds'
        ? '場外へ飛翔'
        : !a.launched
        ? '発射前にダウン'
        : `外れ（反射 ${a.bouncesUsed}回）`;
    const color = a.index === 1 ? '#38bdf8' : '#facc15';
    box.innerHTML = `<strong style="color:${color}">ショックダーツ #${a.index}</strong><span>${hitLabel}</span>`;
    shotReportGrid.appendChild(box);
  }

  // VALORANT-style chat log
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
      <div class="outcome-item-title">${unlocked ? rec.title : '??? (未発見の結末)'}</div>
      <div class="outcome-item-desc">${unlocked ? rec.subtitle : '角度・チャージ・バウンドを変えて試してみよう'}</div>
    `;
    outcomesGrid.appendChild(card);
  }
}

// --- Direct Canvas Drag-to-Aim (Touch & Mouse!) ---
let draggingAim = false;

function updateAngleFromPointer(clientX: number, clientY: number) {
  if (sim.state.phase !== 'setup') return;
  const rect = canvas.getBoundingClientRect();
  // Account for object-fit: contain letterboxing
  const scale = Math.min(rect.width / WORLD_W, rect.height / WORLD_H);
  const drawW = WORLD_W * scale;
  const drawH = WORLD_H * scale;
  const offsetX = rect.left + (rect.width - drawW) / 2;
  const offsetY = rect.top + (rect.height - drawH) / 2;

  const wx = (clientX - offsetX) / scale;
  const wy = (clientY - offsetY) / scale;
  const ox = sim.state.sovaX + 10;
  const oy = GROUND_Y - 68;

  const dx = wx - ox;
  const dy = oy - wy; // upward positive
  if (Math.hypot(dx, dy) < 12) return;
  let deg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
  deg = Math.max(10, Math.min(170, deg));
  getActiveShot().angleDeg = deg;
  syncUI();
}

canvas.addEventListener('pointerdown', (e) => {
  if (sim.state.phase === 'planting') {
    sim.skipPlanting();
    syncUI();
    return;
  }
  if (sim.state.phase !== 'setup') return;
  draggingAim = true;
  canvas.setPointerCapture(e.pointerId);
  updateAngleFromPointer(e.clientX, e.clientY);
});
canvas.addEventListener('pointermove', (e) => {
  if (!draggingAim) return;
  updateAngleFromPointer(e.clientX, e.clientY);
});
canvas.addEventListener('pointerup', () => {
  draggingAim = false;
});
canvas.addEventListener('pointercancel', () => {
  draggingAim = false;
});

// --- UI Event Bindings ---
document.querySelectorAll<HTMLButtonElement>('.stage-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    resultModal.classList.add('hidden');
    shownResultForRun = false;
    sim.selectStage(Number(btn.dataset.stage));
    syncUI();
  });
});

[tabShot1, tabShot2].forEach((tab) => {
  tab.addEventListener('click', () => {
    sim.state.selectedShot = Number(tab.dataset.shot) as 1 | 2;
    syncUI();
  });
});

angleSlider.addEventListener('input', () => {
  if (sim.state.phase !== 'setup') return;
  getActiveShot().angleDeg = Number(angleSlider.value);
  syncUI();
});

document.querySelectorAll<HTMLButtonElement>('.nudge-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (sim.state.phase !== 'setup') return;
    const delta = Number(btn.dataset.nudge);
    const shot = getActiveShot();
    shot.angleDeg = Math.max(10, Math.min(170, shot.angleDeg + delta));
    syncUI();
  });
});

document.querySelectorAll<HTMLButtonElement>('.charge-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (sim.state.phase !== 'setup') return;
    getActiveShot().charge = Number(btn.dataset.charge) as ChargeLevel;
    syncUI();
  });
});

document.querySelectorAll<HTMLButtonElement>('.bounce-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (sim.state.phase !== 'setup') return;
    getActiveShot().bounces = Number(btn.dataset.bounce) as BounceCount;
    syncUI();
  });
});

document.querySelectorAll<HTMLButtonElement>('#delay-btns .mini-chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (sim.state.phase !== 'setup') return;
    sim.state.shot2Delay = Number(btn.dataset.delay);
    syncUI();
  });
});

btnGhost.addEventListener('click', () => {
  sim.state.showLastGhost = !sim.state.showLastGhost;
  syncUI();
});

btnFire.addEventListener('click', () => {
  if (sim.state.phase === 'planting') {
    sim.skipPlanting();
    syncUI();
  } else if (sim.state.phase === 'playing') {
    sim.resetToSetup(true);
    shownResultForRun = false;
    syncUI();
  } else if (sim.state.phase === 'setup') {
    shownResultForRun = false;
    sim.fireLineup();
    syncUI();
  }
});

btnRetry.addEventListener('click', () => {
  resultModal.classList.add('hidden');
  sim.resetToSetup(true);
  shownResultForRun = false;
  syncUI();
});

btnRetryQuick.addEventListener('click', () => {
  resultModal.classList.add('hidden');
  sim.resetToSetup(false);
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
