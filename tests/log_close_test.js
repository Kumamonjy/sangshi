/* V272 战斗记录弹窗右上角新增小关闭按钮（保留底部关闭按钮） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

(async () => {
  // 构造一场战斗并写入日志
  const a = Battle.mkAlly(g.chars[0], 5, 5);
  const z = Battle.mkZombie('walker', 5, 6, 1);
  Battle.b = { units:[a,z], selected:a, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:2, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null, loot:{}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false };
  Battle.log('测试日志条目', 'good');

  // ===== T1 打开战斗记录弹窗 =====
  Battle.showLog();
  const body = elems['modal-body'].innerHTML;
  assert(body.includes('📜 战斗记录'), 'T1a 弹窗打开且含标题');
  assert(body.includes('测试日志条目'), 'T1b 日志内容渲染');

  // ===== T2 右上角小关闭按钮（V501 由 UI.modal 统一注入 .modal-x） =====
  assert(body.includes('<span class="modal-x" onclick="UI.closeModal()">✕</span>'), 'T2a 右上角 ✕ 关闭按钮存在');
  assert(body.indexOf('modal-x') < body.indexOf('log-entry'), 'T2b 关闭按钮位于标题行（内容之前）');

  // ===== T3 底部关闭按钮保留 =====
  assert(body.includes('onclick="UI.closeModal()">关闭</button>'), 'T3 底部关闭按钮仍在');

  // ===== T4 点击关闭生效 =====
  UI.closeModal();
  assert(!elems['modal-mask'].classList.contains('show'), 'T4 closeModal 后弹窗关闭');

  // ===== T5 close-x 样式存在（右上角定位） =====
  assert(html.includes('.modal .close-x { float:right'), 'T5 close-x 浮动右上样式存在');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
