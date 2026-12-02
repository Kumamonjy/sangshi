/* V273 医院面板快捷操作：新增「👤 指派」「💊 生产」按钮 + 医院快捷弹窗（指派医务人员 / 生产消耗品，仿工坊打造弹窗） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

(async () => {
  // 准备：医院 Lv1 + 一名医生 + 一名护士 + 一名士兵（职业过滤对照）
  g.hospitalLv = 1;
  const doc0 = Game.createChar('doctor','华大夫'); doc0.stamina = 100; doc0.injured = false;
  const nur0 = Game.createChar('nurse','南护士'); nur0.stamina = 100; nur0.injured = false;
  const sol0 = Game.createChar('soldier','兵哥哥'); sol0.stamina = 100;
  g.chars.push(doc0, nur0, sol0);
  g.res.gold = 500; g.res.med = 50; g.res.fabric = 50; g.res.food = 50;

  // ===== T1 医院面板含「指派」「生产」快捷按钮 =====
  UI.campSel = 'hospital';   // 选中医院建筑
  UI.renderBuild();
  const panel = document.getElementById('build-page').innerHTML;
  assert(panel.includes("UI.openBuildingModal('hospital', true)") && panel.includes('👤 指派'), 'T1a 面板含「👤 指派」按钮');
  assert(panel.includes("UI.openBuildingModal('hospital')") && panel.includes('💊 生产'), 'T1b 面板含「💊 生产」按钮');

  // ===== T2 生产弹窗（默认收起指派列表） =====
  UI.openHospitalModal();
  let body = elems['modal-body'].innerHTML;
  assert(body.includes('🏥 医院 Lv.1'), 'T2a 弹窗标题含医院等级');
  assert(body.includes('未指派医务员'), 'T2b 未指派时弹窗显示警告引导');
  ['bandage','painkiller','firstaid'].forEach(id=>assert(body.includes(DATA.EQUIPS[id].name), `T2c 产物清单含 ${DATA.EQUIPS[id].name}`));
  assert(!body.includes('pick-row'), 'T2d 默认不展开指派候选列表');

  // ===== T3 指派弹窗（展开候选） =====
  UI.openHospitalModal(true);
  body = elems['modal-body'].innerHTML;
  assert(body.includes('pick-row'), 'T3a 指派入口展开候选列表');
  assert(body.includes('华大夫') && body.includes('南护士'), 'T3b 候选含医生/护士');
  assert(!body.includes('兵哥哥'), 'T3c 职业过滤：士兵不在医务人员候选');
  assert((body.match(/可指派|pick-row/g)||[]).length>=2, 'T3d 两名候选均在列');

  // ===== T4 快捷指派生效 =====
  UI.quickAssignHospital(doc0.id);
  assert(g.hospitalDoc===doc0.id, 'T4a 医院当值 = 医生');
  body = elems['modal-body'].innerHTML;
  assert(body.includes('华大夫') && body.includes('医务员'), 'T4b 弹窗刷新显示当值医务员');
  assert(!body.includes('pick-row'), 'T4c 指派后候选列表收起');
  assert(body.includes('🔄 更换'), 'T4d 已有当值时按钮变「更换」');

  // ===== T5 生产执行：扣材料/体力 → 入背包 → 弹窗刷新 =====
  const fab0 = g.res.fabric, med0 = g.res.med, hp0 = doc0.stamina;
  const bag0 = (g.bagInst||[]).filter(e=>e.id==='bandage').length;
  Game.produce('bandage');
  assert((g.bagInst||[]).filter(e=>e.id==='bandage').length===bag0+1, 'T5a 绷带入背包');
  assert(g.res.fabric<fab0, 'T5b 扣布料');
  assert(doc0.stamina<hp0, 'T5c 扣当值者体力');
  body = elems['modal-body'].innerHTML;
  assert(body.includes('华大夫'), 'T5d 生产后弹窗保持打开并刷新');

  // ===== T6 不可产状态：体力不足 → 按钮禁用 + 原因提示 =====
  doc0.stamina = 0;
  UI.renderHospitalModal();
  body = elems['modal-body'].innerHTML;
  assert(body.includes('disabled') && (body.includes('体力不足')||body.includes('无法')), 'T6 体力不足行禁用并提示原因');

  // ===== T7 医院未建造时弹窗引导 =====
  g.hospitalLv = 0; g.hospitalDoc = null;
  UI.openHospitalModal();
  body = elems['modal-body'].innerHTML;
  assert(body.includes('尚未建造'), 'T7 医院未建造时弹窗提示');
  g.hospitalLv = 1; g.hospitalDoc = doc0.id;

  // ===== T8 旧三生产按钮已删除（统一走「💊 生产」弹窗），生产链路走 Game.produce =====
  UI.campSel = 'hospital'; UI.renderBuild();
  const panel2 = document.getElementById('build-page').innerHTML;
  assert(!panel2.includes('Game.makeBandage()'), 'T8a 面板不再有旧「生产绷带」按钮');
  assert(!panel2.includes('Game.makePainkiller()') && !panel2.includes('Game.makeFirstaid()'), 'T8b 面板不再有旧「止痛药/急救丸」按钮');
  assert(panel2.includes("UI.openBuildingModal('hospital')"), 'T8c 面板保留「指派/生产」快捷入口');
  assert(html.includes("Game.produce('${id}')"), 'T8d 弹窗生产链路统一走 Game.produce');
  UI.openHospitalModal();
  body = elems['modal-body'].innerHTML;
  assert(body.includes('绷带') && body.includes('止痛药') && body.includes('急救丸'), 'T8e 弹窗产物清单完整');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
